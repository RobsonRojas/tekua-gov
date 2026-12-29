import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7"
import { checkRateLimit, getResponseHeaders } from "../_shared/security.ts"
import { NEED_STATUSES, optionalMessage, parseNewNeed, requireDoor, requireId } from "./needs.ts"

const corsHeaders = getResponseHeaders();

const NEED_SELECT = `
  *,
  author:profiles!author_id (id, full_name),
  provider:profiles!provider_id (id, full_name)
`

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status,
  })

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } }
    )

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser()
    if (authError || !user) return respond({ data: null, error: 'Unauthorized' }, 401)

    const rateLimit = await checkRateLimit(supabaseClient, {
      key: `api:needs:${user.id}`,
      limit: 60,
      windowSeconds: 60
    });
    if (!rateLimit.allowed) return respond({ data: null, error: 'Rate limit exceeded' }, 429)

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { action, params = {} } = await req.json()

    // Executa uma transição com o usuário autenticado; os erros do banco chegam com o código NEED_*.
    const rpc = async (name: string, args: Record<string, unknown>) => {
      const { data, error } = await supabaseAdmin.rpc(name, args)
      if (error) throw new Error(error.message)
      return data
    }

    // A falha de uma notificação não desfaz a transição já gravada.
    const notify = async (userId: string | null, needId: string, pt: string, en: string, title: string) => {
      if (!userId || userId === user.id) return
      const { error } = await supabaseAdmin.rpc('create_notification', {
        p_user_id: userId,
        p_title: { pt: 'Praça das Necessidades', en: 'Needs Square' },
        p_message: { pt: `${pt}: ${title}`, en: `${en}: ${title}` },
        p_type: 'task',
        p_link: `/praca/${needId}`
      })
      if (error) console.error('api-needs: notification failed', error.message)
    }

    let responseData: unknown = null

    switch (action) {
      case 'list': {
        const { door, status, mine } = params
        let query = supabaseClient.from('needs').select(NEED_SELECT)
          .order('created_at', { ascending: false }).limit(200)

        if (status && NEED_STATUSES.includes(status)) query = query.eq('status', status)
        if (door) {
          const chosen = requireDoor(door)
          if (chosen === 'gift') query = query.eq('accepts_gift', true)
          else query = query.not({ surreal: 'surreal_amount', brl: 'brl_amount', dual: 'dual_surreal_amount' }[chosen], 'is', null)
        }
        if (mine) {
          // "Meus": publicados por mim, atendidos por mim ou com oferta minha em aberto.
          const { data: offers, error: offersError } = await supabaseClient
            .from('need_offers').select('need_id').eq('provider_id', user.id).eq('status', 'pending')
          if (offersError) throw offersError
          const ids = (offers ?? []).map((o: { need_id: string }) => o.need_id)
          const clauses = [`author_id.eq.${user.id}`, `provider_id.eq.${user.id}`]
          if (ids.length) clauses.push(`id.in.(${ids.join(',')})`)
          query = query.or(clauses.join(','))
        }

        const { data, error } = await query
        if (error) throw error
        responseData = data
        break
      }

      case 'get': {
        const needId = requireId(params.needId)
        const { data: need, error } = await supabaseClient.from('needs').select(NEED_SELECT).eq('id', needId).maybeSingle()
        if (error) throw error
        if (!need) throw new Error('NEED_NOT_FOUND')
        // RLS: o autor vê todas as ofertas; os demais, somente a própria.
        const { data: offers, error: offersError } = await supabaseClient
          .from('need_offers')
          .select('*, provider:profiles!provider_id (id, full_name)')
          .eq('need_id', needId)
          .order('created_at')
        if (offersError) throw offersError
        responseData = { need, offers }
        break
      }

      case 'publish': {
        const need = parseNewNeed(params)
        responseData = await rpc('publish_need', {
          p_author_id: user.id,
          p_title: need.title,
          p_description: need.description,
          p_accepts_gift: need.acceptsGift,
          p_surreal_amount: need.surrealAmount,
          p_brl_amount: need.brlAmount,
          p_dual_brl_amount: need.dualBrlAmount,
          p_dual_surreal_amount: need.dualSurrealAmount
        })
        break
      }

      case 'offer': {
        const needId = requireId(params.needId)
        responseData = await rpc('offer_need', {
          p_need_id: needId,
          p_provider_id: user.id,
          p_door: requireDoor(params.door),
          p_message: optionalMessage(params.message)
        })
        const { data: need } = await supabaseAdmin.from('needs').select('author_id, title').eq('id', needId).single()
        if (need) await notify(need.author_id, needId, 'Nova oferta de atendimento', 'New offer to help', need.title)
        break
      }

      case 'accept': {
        const need = await rpc('accept_need_offer', { p_offer_id: requireId(params.offerId), p_caller: user.id })
        await notify(need.provider_id, need.id, 'Sua oferta foi aceita', 'Your offer was accepted', need.title)
        responseData = need
        break
      }

      case 'withdraw': {
        const need = await rpc('withdraw_need', { p_need_id: requireId(params.needId), p_caller: user.id })
        await notify(need.author_id, need.id, 'Quem ia atender desistiu', 'The helper withdrew', need.title)
        responseData = need
        break
      }

      case 'cancel': {
        const needId = requireId(params.needId)
        const { data: before } = await supabaseAdmin.from('needs').select('provider_id').eq('id', needId).maybeSingle()
        const need = await rpc('cancel_need', { p_need_id: needId, p_caller: user.id })
        await notify(need.author_id, need.id, 'Pedido cancelado', 'Request cancelled', need.title)
        await notify(before?.provider_id ?? null, need.id, 'Pedido cancelado', 'Request cancelled', need.title)
        responseData = need
        break
      }

      case 'confirm': {
        const need = await rpc('confirm_need', {
          p_need_id: requireId(params.needId),
          p_caller: user.id,
          p_brl_paid: params.brlPaid === true,
          p_message: optionalMessage(params.message)
        })
        if (need.status === 'awaiting_receipt') {
          await notify(need.provider_id, need.id, 'Confirme o recebimento em Reais', 'Confirm you received the payment in Reais', need.title)
        } else {
          await notify(need.provider_id, need.id, 'Atendimento confirmado', 'Your help was confirmed', need.title)
        }
        await notify(need.author_id, need.id, 'Atendimento confirmado', 'Help confirmed', need.title)
        responseData = need
        break
      }

      case 'confirmReceipt': {
        const need = await rpc('confirm_need_receipt', { p_need_id: requireId(params.needId), p_caller: user.id })
        await notify(need.author_id, need.id, 'Recebimento confirmado, pedido concluído', 'Payment received, request completed', need.title)
        await notify(need.provider_id, need.id, 'Pedido concluído', 'Request completed', need.title)
        responseData = need
        break
      }

      default:
        throw new Error(`Unknown action: ${action}`)
    }

    return respond({ data: responseData, error: null })
  } catch (error) {
    return respond({ data: null, error: (error as Error).message }, 400)
  }
})
