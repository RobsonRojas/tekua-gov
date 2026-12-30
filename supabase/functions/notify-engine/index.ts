import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7'
import { deliverEach } from './notifyDelivery.ts'
import { isAuthorized } from './auth.ts'
import webpush from 'npm:web-push@3.6.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Só chamadas de servidor: funções internas (service role) e gatilhos do banco
  const allowed = [Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), Deno.env.get('NOTIFY_ENGINE_SECRET')]
  if (!isAuthorized(req.headers.get('Authorization'), allowed)) {
    return new Response('Unauthorized', { status: 401, headers: corsHeaders })
  }

  try {
    const { event, payload } = await req.json()
    console.log(`Processing event: ${event}`, payload)

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey)

    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY')
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')

    if (vapidPublicKey && vapidPrivateKey) {
      webpush.setVapidDetails(
        'mailto:contato@tekua.org',
        vapidPublicKey,
        vapidPrivateKey
      )
    }

    // 1. Identify Recipients and Template
    let recipients: string[] = []
    let template = { 
      subject: '', 
      body: '', 
      pushTitle: '', 
      pushBody: '', 
      link: '',
      title: { pt: '', en: '' },
      message: { pt: '', en: '' }
    }

    const title = typeof payload.title === 'string' ? payload.title : (payload.title?.pt || payload.title?.en || 'Tarefa')

    if (event === 'activity.created') {
      if (payload.executor_ids && payload.executor_ids.length > 0) {
        recipients = payload.executor_ids
      } else {
        const { data: members } = await supabaseClient.from('profiles').select('id')
        recipients = members?.filter((m: any) => m.id !== payload.requester_id).map((m: any) => m.id) || []
      }
      template = {
        subject: `Nova Demanda: ${title}`,
        body: `Uma nova oportunidade de trabalho foi publicada: "${title}". Acesse o portal para assumir esta tarefa.`,
        pushTitle: 'Nova Oportunidade',
        pushBody: title,
        link: '/work-wall',
        title: { pt: `Nova Demanda: ${title}`, en: `New Demand: ${title}` },
        message: { pt: `Uma nova oportunidade de trabalho foi publicada: "${title}". Acesse o portal para assumir esta tarefa.`, en: `A new work opportunity was published: "${title}". Visit the portal to take this task on.` }
      }
    } else if (event === 'activity.claimed') {
      recipients = [payload.requester_id]
      template = {
        subject: `Sua demanda foi assumida: ${title}`,
        body: `A demanda "${title}" foi assumida por um membro e já está em execução.`,
        pushTitle: 'Tarefa em Execução',
        pushBody: title,
        link: `/tasks/${payload.id}`,
        title: { pt: 'Sua demanda foi assumida', en: 'Your demand was claimed' },
        message: { pt: `A demanda "${title}" foi assumida por um membro e já está em execução.`, en: `The demand "${title}" was claimed by a member and is now in progress.` }
      }
    } else if (event === 'activity.submitted') {
      recipients = [payload.requester_id]
      template = {
        subject: `Trabalho pronto para validação: ${title}`,
        body: `O executor finalizou a tarefa "${title}" e submeteu as evidências para sua validação.`,
        pushTitle: 'Aguardando Validação',
        pushBody: title,
        link: `/tasks/${payload.id}`,
        title: { pt: 'Trabalho pronto para validação', en: 'Work ready for validation' },
        message: { pt: `O executor finalizou a tarefa "${title}" e submeteu as evidências para sua validação.`, en: `The worker finished the task "${title}" and submitted evidence for your validation.` }
      }
    } else if (event === 'activity.confirmation_requested') {
      recipients = payload.recipients || []
      const taskLink = `/tasks/${payload.activity_id || payload.id}`
      template = {
        subject: `Confirmação Solicitada: ${title}`,
        body: `Uma demanda concluída aguarda sua confirmação: "${title}". Acesse o sistema para validar e liberar a recompensa.`,
        pushTitle: 'Confirmação de Tarefa',
        pushBody: `Aguardando sua confirmação: ${title}`,
        link: taskLink,
        title: { pt: `Confirmação Solicitada: ${title}`, en: `Confirmation Requested: ${title}` },
        message: {
          pt: `Uma demanda concluída aguarda sua confirmação: "${title}". Acesse para validar.`,
          en: `A completed demand is awaiting your confirmation: "${title}". Click to validate.`
        }
      }
    } else if (event === 'activity.completed') {
      recipients = payload.executor_ids && payload.executor_ids.length > 0 ? payload.executor_ids : (payload.worker_id ? [payload.worker_id] : [])
      template = {
        subject: `Trabalho Validado: ${title}`,
        body: `Seu trabalho na tarefa "${title}" foi validado e o pagamento foi processado.`,
        pushTitle: 'Trabalho Validado',
        pushBody: title,
        link: '/wallet',
        title: { pt: 'Trabalho Validado', en: 'Work Validated' },
        message: { pt: `Seu trabalho na tarefa "${title}" foi validado e o pagamento foi processado.`, en: `Your work on the task "${title}" was validated and the payment was processed.` }
      }
    } else if (event === 'activity.interaction_mention') {
      recipients = payload.mentionedUserIds || []
      const interactionContent = payload.content || ''
      const shortContent = interactionContent.length > 100 ? interactionContent.substring(0, 100) + '...' : interactionContent
      template = {
        subject: `Você foi mencionado em uma tarefa: ${title}`,
        body: `Você foi mencionado no comentário da tarefa "${title}": "${shortContent}".`,
        pushTitle: 'Você foi mencionado',
        pushBody: `Em: ${title}`,
        link: `/tasks/${payload.activity_id}`,
        title: { pt: 'Você foi mencionado', en: 'You were mentioned' },
        message: { pt: `Você foi mencionado no comentário da tarefa "${title}": "${shortContent}".`, en: `You were mentioned in a comment on the task "${title}": "${shortContent}".` }
      }
    } else if (event === 'governance.agenda_created') {
      // Notificamos todos os usuários ativos ou membros
      const { data: members } = await supabaseClient.from('profiles').select('id')
      recipients = members?.map(m => m.id) || []
      template = {
        subject: `Nova Pauta para Votação: ${title}`,
        body: `Uma nova pauta de governança foi criada e está disponível para discussão e votação: "${title}". Acesse o portal para participar.`,
        pushTitle: 'Nova Pauta de Governança',
        pushBody: title,
        link: `/voting/${payload.topic_id}`,
        title: { pt: 'Nova Pauta para Votação', en: 'New Agenda for Voting' },
        message: { pt: `Uma nova pauta de governança foi criada e está disponível para discussão e votação: "${title}". Acesse o portal para participar.`, en: `A new governance agenda was created and is available for discussion and voting: "${title}". Visit the portal to participate.` }
      }
    } else if (event === 'governance.topic_mention' || event === 'governance.topic_reply') {
      recipients = payload.recipientIds || []
      const raw = typeof payload.content === 'string' ? payload.content : ''
      const shortContent = raw.length > 100 ? raw.substring(0, 100) + '...' : raw
      const isMention = event === 'governance.topic_mention'
      const pt = isMention
        ? `Você foi mencionado em um comentário da pauta "${title}": "${shortContent}".`
        : `Responderam ao seu comentário na pauta "${title}": "${shortContent}".`
      const en = isMention
        ? `You were mentioned in a comment on the agenda "${title}": "${shortContent}".`
        : `Someone replied to your comment on the agenda "${title}": "${shortContent}".`
      template = {
        subject: isMention ? `Você foi mencionado na pauta: ${title}` : `Nova resposta na pauta: ${title}`,
        body: pt,
        pushTitle: isMention ? 'Você foi mencionado' : 'Nova resposta ao seu comentário',
        pushBody: `Em: ${title}`,
        link: `/voting/${payload.topic_id}`,
        title: isMention
          ? { pt: 'Você foi mencionado', en: 'You were mentioned' }
          : { pt: 'Nova resposta ao seu comentário', en: 'New reply to your comment' },
        message: { pt, en }
      }
    } else if (event === 'restorative_circle.convened') {
      // Convite à vila: broadcast para todos os perfis. O corpo não inclui a descrição nem nomes das partes.
      const { data: members } = await supabaseClient.from('profiles').select('id')
      recipients = members?.map(m => m.id) || []
      const circleTitle = typeof payload.title === 'string' ? payload.title : 'Círculo restaurativo'
      const when = new Date(payload.scheduled_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
      template = {
        subject: `Convite: Círculo Restaurativo - ${circleTitle}`,
        body: `Um círculo restaurativo foi convocado para ${when}: "${circleTitle}". Acesse o link para ver os detalhes e se voluntariar.`,
        pushTitle: 'Círculo Restaurativo convocado',
        pushBody: `${circleTitle} · ${when}`,
        link: `/share/circle/${payload.share_token}`,
        title: { pt: 'Círculo Restaurativo convocado', en: 'Restorative circle convened' },
        message: { pt: `Um círculo restaurativo foi convocado para ${when}: "${circleTitle}". Acesse o link para ver os detalhes e se voluntariar.`, en: `A restorative circle was convened for ${when}: "${circleTitle}". Open the link to see the details and volunteer.` }
      }
    } else if (event === 'gift.gratitude_reminder') {
      // Lembrete semanal de agradecimento: destinatários vêm do cron, já filtrados e deduplicados por semana
      recipients = Array.isArray(payload.user_ids) ? payload.user_ids : []
      const reminderText = 'Você recebeu alguma dádiva essa semana? Gostaria de deixar um agradecimento para apoiar a alma caridosa.'
      template = {
        subject: 'Deixe um agradecimento pela dádiva recebida',
        body: reminderText,
        pushTitle: 'Deixe um agradecimento',
        pushBody: 'Você recebeu uma dádiva essa semana.',
        link: '/gifts',
        title: { pt: 'Deixe um agradecimento', en: 'Leave a thank-you' },
        message: { pt: reminderText, en: 'Did you receive a gift this week? Would you like to leave a thank-you to support the generous soul?' }
      }
    } else if (event === 'notification.surreal_receipt') {
      // Surreal receipt broadcast - notifications are already created by the DB trigger
      // This handler only sends push: one email per member for every transfer would be too much
      const notifData = payload.data || {}
      const recipientName = notifData.recipientName || 'Membro'
      const senderName = notifData.senderName || 'Membro'
      const amount = notifData.amount || 0
      const transactionId = notifData.transactionId || ''

      // Get all members except sender and recipient for broadcast
      const { data: members } = await supabaseClient.from('profiles').select('id')
      const excludeIds = [payload.from_id, payload.to_id].filter(Boolean)
      recipients = members?.filter(m => !excludeIds.includes(m.id)).map(m => m.id) || []

      template = {
        subject: '',
        body: '',
        pushTitle: `🌟 Surreais Ganhos!`,
        pushBody: `${recipientName} recebeu ${amount} $S de ${senderName}`,
        link: `/share/surreal/${transactionId}`,
        title: { pt: `🌟 ${recipientName} recebeu ${amount} $S na comunidade!`, en: `🌟 ${recipientName} received ${amount} $S in the community!` },
        message: { pt: `${recipientName} recebeu ${amount} Surreais ($S) de ${senderName}. Que tal ganhar seus próprios surreais? Acesse o work-wall e descubra oportunidades.`, en: `${recipientName} received ${amount} Surreals ($S) from ${senderName}. Why not earn your own Surreals? Visit the work wall to discover opportunities.` }
      }
    }

    // 2. Deliver Notifications
    await deliverEach(recipients, async (userId) => {
      try {
      // a. Save In-App Notification (skip for surreal_receipt - already created by DB trigger)
      if (event !== 'notification.surreal_receipt') {
        const { error: notifError } = await supabaseClient.from('notifications').insert({
          user_id: userId,
          title: template.title,
          message: template.message,
          type: 'task',
          link: template.link
        })
        if (notifError) {
          console.error(`In-app notification insert failed for user ${userId}:`, notifError)
        }
      }

      // b. Send Web Push
      const { data: subs } = await supabaseClient
        .from('push_subscriptions')
        .select('*')
        .eq('user_id', userId)

      if (subs && subs.length > 0 && vapidPublicKey) {
        for (const sub of subs) {
          try {
            await webpush.sendNotification({
              endpoint: sub.endpoint,
              keys: { auth: sub.auth_key, p256dh: sub.p256dh_key }
            }, JSON.stringify({
              title: template.pushTitle,
              body: template.pushBody,
              url: template.link || '/',
              data: { url: template.link || '/' }
            }))
          } catch (e) {
            console.error(`Push delivery failed for user ${userId}:`, e)
            if (e.statusCode === 410 || e.statusCode === 404) {
              // Clean up expired subscriptions
              await supabaseClient.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
            }
          }
        }
      }

      // c. Send Email via Resend (surreal receipts are push only)
      if (resendApiKey && event !== 'notification.surreal_receipt') {
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('email')
          .eq('id', userId)
          .single()

        if (profile?.email) {
          try {
            const emailHtml = `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color: #6366f1;">Notificação de Governança</h2>
                  <p>${template.body}</p>
                  <div style="margin-top: 30px;">
                    <a href="https://tekua-gov.vercel.app${template.link}" 
                       style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                      Ver no Portal
                    </a>
                  </div>
                  <hr style="margin-top: 40px; border: 0; border-top: 1px solid #eee;" />
                  <p style="font-size: 12px; color: #666;">Este é um email automático da Tekuá. Não responda a esta mensagem.</p>
                </div>
              `

            const emailRes = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${resendApiKey}`
              },
              body: JSON.stringify({
                from: 'Tekuá Governança <gov@tekua.com.br>',
                to: profile.email,
                subject: template.subject,
                html: emailHtml
              })
            })
            if (!emailRes.ok) {
              const errorText = await emailRes.text()
              console.error(`Email delivery failed for user ${userId}:`, errorText)
            }
          } catch (e) {
            console.error(`Resend API error for user ${userId}:`, e)
          }
        }
      }
      } catch (e) {
        console.error(`Notification delivery failed for user ${userId}:`, e)
      }
    })


    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error: any) {
    console.error('Notify Engine Error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
