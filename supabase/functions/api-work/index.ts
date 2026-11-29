import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7"
import { completeTask, addEvidence } from "./taskCompletion.ts"
import { normalizeEvidenceAttachments } from "./evidenceLinks.ts"
import { resolveProtocolId } from "./protocolLink.ts"
import { resolveConfirmationRecipients } from "./confirmationRecipients.ts"

// Reservation failures come from Postgres as `INSUFFICIENT_AVAILABLE_BALANCE: available=X, required=Y`.
// The message is kept as is so the client can translate it and show the available balance.
// Only admins and council members may name ANOTHER member as beneficiary (payer).
const assertCanNameBeneficiary = async (client: any, userId: string, beneficiaryId: string | null | undefined) => {
  if (!beneficiaryId || beneficiaryId === 'village' || beneficiaryId === userId) return
  const { data: profile } = await client.from('profiles').select('role, roles').eq('id', userId).single()
  const allowed = ['admin', 'transversal_council']
  const ok = allowed.includes(profile?.role) || (profile?.roles || []).some((r: string) => allowed.includes(r))
  if (!ok) throw new Error('Forbidden: only admins or council members can name another member as beneficiary')
}

const formatReservationError = (message: string): string => message

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    )

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser()
    if (authError || !user) throw new Error('Unauthorized')

    const { action, params } = await req.json()

    let responseData: any = null

    switch (action) {
      case 'fetchActivities': {
        const { 
          limit = 50, 
          type, 
          status, 
          excludeStatus,
          minAmount,
          maxAmount,
          startDate,
          endDate,
          requesterId,
          workerId,
          projectId,
          categoryId
        } = params
        
        // Fetch user profile to check roles
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role, roles')
          .eq('id', user.id)
          .single()
          
        const canSeeAll = profile?.role === 'admin' || 
                          profile?.roles?.includes('admin') || 
                          profile?.role === 'transversal_council' ||
                          profile?.roles?.includes('transversal_council')

        // 1. Build query
        let query = supabaseClient
          .from('activities')
          .select(`
            *,
            requester:profiles!requester_id (id, full_name),
            worker:profiles!worker_id (id, full_name),
            confirmations:activity_confirmations (count),
            evidence:activity_evidence (evidence_url),
            attachments:activity_attachments (count),
            category:work_categories (id, name),
            protocol:governance_protocols (id, title)
          `)
        
        if (type && type !== 'all') query = query.eq('type', type)
        if (status && status !== 'all') query = query.eq('status', status)
        if (excludeStatus) query = query.neq('status', excludeStatus)
        if (minAmount !== undefined) query = query.gte('reward_amount', minAmount)
        if (maxAmount !== undefined) query = query.lte('reward_amount', maxAmount)
        if (startDate) query = query.gte('created_at', startDate)
        if (endDate) query = query.lte('created_at', endDate)
        if (requesterId) query = query.eq('requester_id', requesterId)
        if (workerId) query = query.or(`worker_id.eq.${workerId},executor_ids.cs.{${workerId}}`)
        if (projectId) query = query.eq('project_id', projectId)
        if (categoryId) query = query.eq('category_id', categoryId)

        if (!canSeeAll) {
          query = query.or(`status.neq.rejected,requester_id.eq.${user.id}`)
        }

        const { data: activities, error: activitiesError } = await query
          .order('created_at', { ascending: false })
          .limit(limit)

        if (activitiesError) throw activitiesError

        // Fetch executor profiles
        const allExecutorIds = new Set<string>();
        activities?.forEach(a => {
          if (a.executor_ids && Array.isArray(a.executor_ids)) {
            a.executor_ids.forEach((id: string) => allExecutorIds.add(id));
          }
        });

        let executorsMap: Record<string, any> = {};
        if (allExecutorIds.size > 0) {
          const { data: profiles } = await supabaseClient
            .from('profiles')
            .select('id, full_name, avatar_url')
            .in('id', Array.from(allExecutorIds));
          
          if (profiles) {
            profiles.forEach(p => executorsMap[p.id] = p);
          }
        }

        // 2. Fetch user's confirmations to mark "user_has_confirmed"
        const { data: userConfirms } = await supabaseClient
          .from('activity_confirmations')
          .select('activity_id')
          .eq('user_id', user.id)
        
        const confirmedIds = new Set(userConfirms?.map(c => c.activity_id) || [])

        responseData = activities?.map(item => ({
          ...item,
          user_has_confirmed: confirmedIds.has(item.id),
          executors: item.executor_ids ? item.executor_ids.map((id: string) => executorsMap[id]).filter(Boolean) : (item.worker ? [item.worker] : [])
        })) || []
        break
      }

      case 'fetchActivityDetail': {
        const { id } = params
        if (!id) throw new Error('Missing activity ID')

        const { data: activity, error } = await supabaseClient
          .from('activities')
          .select(`
            *,
            requester:profiles!requester_id (id, full_name, avatar_url),
            worker:profiles!worker_id (id, full_name, avatar_url),
            confirmations:activity_confirmations (*, profile:profiles(full_name, avatar_url)),
            evidence:activity_evidence (*),
            attachments:activity_attachments (*),
            category:work_categories (id, name),
            protocol:governance_protocols (id, title)
          `)
          .eq('id', id)
          .single()

        if (error) throw error
        
        // Check if user has confirmed this specific activity
        const { data: userConfirm } = await supabaseClient
          .from('activity_confirmations')
          .select('id')
          .eq('activity_id', id)
          .eq('user_id', user.id)
          .maybeSingle()

        let executors = [];
        if (activity.executor_ids && activity.executor_ids.length > 0) {
          const { data: profiles } = await supabaseClient
            .from('profiles')
            .select('id, full_name, avatar_url')
            .in('id', activity.executor_ids);
          executors = profiles || [];
        } else if (activity.worker) {
          executors = [activity.worker];
        }

        responseData = {
          ...activity,
          executors,
          user_has_confirmed: !!userConfirm
        }
        break
      }

      case 'createActivity': {
        const { 
          title, 
          description, 
          rewardAmount, 
          type = 'task', 
          geoRequired = false,
          urgency = false,
          importance = false,
          attachments = [],
          executorIds = [],
          projectId = null,
          categoryId = null,
          protocolId = undefined,
          beneficiaryId = undefined
        } = params
        if (!title || !description) throw new Error('Missing activity title or description')
        
        const amount = Number(rewardAmount)
        if (isNaN(amount) || amount <= 0) throw new Error('Reward amount must be a positive number')

        // Fetch min_confirmations from governance_settings
        const { data: govSettings } = await supabaseClient
          .from('governance_settings')
          .select('min_contribution_confirmations')
          .eq('id', 'current')
          .maybeSingle()
          
        const minConfirmations = govSettings?.min_contribution_confirmations || 3;
        const resolvedProtocolId = await resolveProtocolId(supabaseClient, protocolId)

        // Beneficiary: omitted/`null`/'village' = the community (Treasury pays, no reservation);
        // a member id = that member, who is the payer (requester) and must hold the reward as
        // available balance, reserved atomically with the demand. Naming ANOTHER member is
        // restricted to admins and council members.
        await assertCanNameBeneficiary(supabaseClient, user.id, beneficiaryId)
        const beneficiaryIsVillage = !beneficiaryId || beneficiaryId === 'village'
        const requesterId = beneficiaryIsVillage ? user.id : beneficiaryId
        const shouldReserve = !beneficiaryIsVillage

        const { data: activityData, error } = await supabaseAdmin.rpc('create_activity_with_reservation', {
          p_title: typeof title === 'string' ? { pt: title, en: title } : title,
          p_description: typeof description === 'string' ? { pt: description, en: description } : description,
          p_reward_amount: amount,
          p_type: type,
          p_requester_id: requesterId,
          p_reserve: shouldReserve,
          p_geo_required: geoRequired,
          p_min_confirmations: minConfirmations,
          p_urgency: urgency,
          p_importance: importance,
          p_executor_ids: executorIds,
          p_project_id: projectId,
          p_category_id: categoryId || null,
          p_protocol_id: resolvedProtocolId ?? null
        })

        if (error) throw new Error(formatReservationError(error.message))

        // Insert attachments if any
        if (attachments && attachments.length > 0) {
          const attachmentsToInsert = attachments.map((att: any) => ({
            activity_id: activityData.id,
            user_id: user.id,
            file_url: att.file_url,
            file_name: att.file_name,
            file_type: att.file_type,
            file_size: att.file_size,
            is_evidence: false
          }))

          const { error: attError } = await supabaseClient
            .from('activity_attachments')
            .insert(attachmentsToInsert)

          if (attError) throw attError
        }

        responseData = activityData
        break
      }

      // Completion of a task. The evidence is OPTIONAL: a task is completed even
      // when the member attaches nothing (mutual-trust principle).
      // `submitProof` is kept as a retro-compatible alias of `completeTask`.
      case 'completeTask':
      case 'submitProof': {
        const { activityId, evidenceUrl, location, attachments = [] } = params
        if (!activityId) throw new Error('Missing activityId')

        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role, roles')
          .eq('id', user.id)
          .single()

        const isAdmin = profile?.role === 'admin' || profile?.roles?.includes('admin')

        responseData = await completeTask(
          supabaseClient,
          { userId: user.id, isAdmin },
          { activityId, evidenceUrl, location, attachments }
        )
        break
      }

      // Attaches evidence to an activity WITHOUT changing its status.
      // Released to the executor, to the requester and to the admins.
      case 'addEvidence': {
        const { activityId, evidenceUrl, location, attachments = [] } = params
        if (!activityId) throw new Error('Missing activityId')

        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role, roles')
          .eq('id', user.id)
          .single()

        const isAdmin = profile?.role === 'admin' || profile?.roles?.includes('admin')

        responseData = await addEvidence(
          supabaseClient,
          { userId: user.id, isAdmin },
          { activityId, evidenceUrl, location, attachments }
        )
        break
      }

      case 'confirmActivity': {
        const { activityId } = params
        const { data, error } = await supabaseClient.rpc('confirm_activity', {
          p_activity_id: activityId
        })

        if (error) throw error
        if (data && data.success === false) {
          throw new Error(data.error || 'Failed to confirm activity')
        }
        responseData = data
        break
      }

      case 'requestConfirmation': {
        const { activityId } = params
        if (!activityId) throw new Error('Missing activityId')

        const { data: activity, error: fetchError } = await supabaseAdmin
          .from('activities')
          .select('id, title, status, requester_id, worker_id, executor_ids, validation_method')
          .eq('id', activityId)
          .single()
        if (fetchError || !activity) throw new Error('Activity not found')

        const isWorker = activity.worker_id === user.id || (activity.executor_ids || []).includes(user.id)
        const isRequester = activity.requester_id === user.id
        if (!isWorker && !isRequester) {
          throw new Error('Forbidden: only the worker or requester can request confirmation')
        }
        if (activity.status !== 'pending_validation') {
          throw new Error('Activity is not pending validation')
        }

        const recipients = await resolveConfirmationRecipients(supabaseAdmin, activity)
        if (recipients.length === 0) throw new Error('No eligible validators found')

        const notifyRes = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/notify-engine`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            event: 'activity.confirmation_requested',
            payload: { activity_id: activity.id, title: activity.title, recipients }
          })
        })
        if (!notifyRes.ok) throw new Error('Failed to send confirmation request notifications')

        responseData = { success: true, recipients: recipients.length }
        break
      }

      case 'claimTask': {
        const { activityId } = params
        if (!activityId) throw new Error('Missing activityId')

        // 1. Check if already claimed or not open
        const { data: activity, error: fetchError } = await supabaseClient
          .from('activities')
          .select('status, requester_id')
          .eq('id', activityId)
          .single()
        
        if (fetchError || !activity) throw new Error('Activity not found')
        if (activity.status !== 'open') throw new Error('Task is no longer open')

        // 2. Claim it
        const { data, error } = await supabaseClient
          .from('activities')
          .update({ 
            worker_id: user.id, 
            status: 'in_progress',
            updated_at: new Date().toISOString()
          })
          .eq('id', activityId)
          .eq('status', 'open')
          .select()

        if (error) throw error
        if (!data || data.length === 0) throw new Error('Task was already claimed or is no longer open')
        responseData = data
        break
      }

      case 'submitActivity': {
        const { title, description, rewardAmount, evidenceUrl, requesterId, urgency = false, importance = false, attachments = [], executorIds = [], categoryId = null } = params
        
        // Links inválidos são recusados antes de criar a atividade.
        const validAttachments = normalizeEvidenceAttachments<any>(attachments)

        await assertCanNameBeneficiary(supabaseClient, user.id, requesterId)

        const validationMethod = (requesterId && requesterId.trim() !== '') ? 'requester_approval' : 'community_consensus';

        // The evidence is optional. `undefined` would be dropped from the RPC payload
        // (and break the call, since the parameter has no default), so it is sent as
        // an explicit NULL — the RPC then skips the evidence row entirely.
        const normalizedEvidenceUrl = typeof evidenceUrl === 'string' ? evidenceUrl.trim() : '';

        // Use the RPC for complex transaction logic (creating activity + notifications)
        const { data, error } = await supabaseClient.rpc('submit_activity', {
          p_title: title,
          p_description: description,
          p_reward_amount: rewardAmount,
          p_evidence_url: normalizedEvidenceUrl === '' ? null : normalizedEvidenceUrl,
          p_requester_id: requesterId,
          p_validation_method: validationMethod,
          p_urgency: urgency,
          p_importance: importance,
          p_executor_ids: executorIds,
          p_category_id: categoryId || null
        })

        if (error) throw new Error(formatReservationError(error.message))

        // Insert attachments if any

        if (validAttachments.length > 0) {
          const attachmentsToInsert = validAttachments.map((att: any) => ({
            activity_id: data, // RPC returns the new ID
            user_id: user.id,
            file_url: att.file_url,
            file_name: att.file_name,
            file_type: att.file_type,
            file_size: att.file_size,
            is_evidence: true // Since it's submitActivity, it's evidence
          }))

          const { error: attError } = await supabaseClient
            .from('activity_attachments')
            .insert(attachmentsToInsert)

          if (attError) throw attError
        }

        responseData = data
        break
      }

      case 'fetchPendingPayouts': {
        // 1. Verify admin
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role, roles')
          .eq('id', user.id)
          .single()
        
        const isAdmin = profile?.role === 'admin' || profile?.roles?.includes('admin')
        if (!isAdmin) throw new Error('Forbidden')

        // 2. Fetch pending audits
        const { data, error } = await supabaseAdmin
          .from('activities')
          .select('*, profiles:worker_id(full_name, email)')
          .eq('requires_audit', true)
          .eq('audit_status', 'pending')
          .order('created_at', { ascending: true })

        if (error) throw error
        responseData = data
        break
      }

      case 'auditPayout': {
        // 1. Verify admin
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role, roles')
          .eq('id', user.id)
          .single()
        
        const isAdmin = profile?.role === 'admin' || profile?.roles?.includes('admin')
        if (!isAdmin) throw new Error('Forbidden')

        const { activityId, status } = params
        if (!activityId || !status) throw new Error('Missing audit details')

        // 2. Call the approve_payout RPC using admin client
        const { data, error } = await supabaseAdmin.rpc('approve_payout', {
          p_activity_id: activityId,
          p_status: status
        })

        if (error) throw error
        responseData = data
        break
      }

      case 'fetchInteractions': {
        const { activityId } = params
        if (!activityId) throw new Error('Missing activityId')

        const { data, error } = await supabaseClient
          .from('activity_interactions')
          .select(`
            *,
            user:profiles(id, full_name, avatar_url)
          `)
          .eq('activity_id', activityId)
          .order('created_at', { ascending: true })

        if (error) throw error
        responseData = data
        break
      }

      case 'postInteraction': {
        const { activityId, content, metadata = {}, mentionedUserIds = [] } = params
        if (!activityId || !content) throw new Error('Missing activityId or content')

        const { data, error } = await supabaseClient
          .from('activity_interactions')
          .insert({
            activity_id: activityId,
            user_id: user.id,
            content: content,
            metadata: metadata
          })
          .select(`
            *,
            user:profiles(id, full_name, avatar_url)
          `)
          .single()

        if (error) throw error

        if (Array.isArray(mentionedUserIds) && mentionedUserIds.length > 0) {
           const { data: activity } = await supabaseClient.from('activities').select('title').eq('id', activityId).single()
           try {
             await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/notify-engine`, {
               method: 'POST',
               headers: {
                 'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
                 'Content-Type': 'application/json'
               },
               body: JSON.stringify({
                 event: 'activity.interaction_mention',
                 payload: {
                   activity_id: activityId,
                   title: activity?.title,
                   content: content,
                   mentionedUserIds: mentionedUserIds
                 }
               })
             })
           } catch (err) {
             console.error('Failed to invoke notify-engine for mentions:', err)
           }
        }

        responseData = data
        break
      }

      case 'deleteActivity': {
        const { activityId, justification } = params
        if (!activityId || !justification) throw new Error('Missing activityId or justification')
        
        // 1. Verify role
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role, roles')
          .eq('id', user.id)
          .single()
        
        const isAdmin = profile?.role === 'admin' || profile?.roles?.includes('admin')
        
        if (!isAdmin) throw new Error('Forbidden')

        // 2. Soft delete using admin client
        const { error: updateError } = await supabaseAdmin
          .from('activities')
          .update({ status: 'rejected', updated_at: new Date().toISOString() })
          .eq('id', activityId)

        if (updateError) throw updateError

        // 3. Log the action
        const { error: logError } = await supabaseAdmin
          .from('audit_logs')
          .insert({
            actor_id: user.id,
            action: 'ADMIN_DELETE_ACTIVITY',
            resource_type: 'activities',
            resource_id: activityId,
            description: {
              pt: `Atividade removida pelo administrador. Justificativa: ${justification}`,
              en: `Activity removed by administrator. Justification: ${justification}`
            },
            metadata: { justification }
          })

        if (logError) throw logError

        responseData = { success: true }
        break
      }

      case 'updateActivity': {
        const { 
          activityId,
          title, 
          description, 
          rewardAmount, 
          workerId,
          projectId,
          minConfirmations,
          attachments = [],
          executorIds,
          protocolId
        } = params
        
        if (!activityId) throw new Error('Missing activityId')
        
        // 1. Fetch existing activity to verify requester
        const { data: activity, error: fetchError } = await supabaseClient
          .from('activities')
          .select('requester_id, status, protocol_id, reward_amount, executor_ids')
          .eq('id', activityId)
          .single()
          
        if (fetchError || !activity) throw new Error('Activity not found')
        
        // 2. Fetch user profile to check if admin
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role, roles')
          .eq('id', user.id)
          .single()
          
        const isAdmin = profile?.role === 'admin' || profile?.roles?.includes('admin')
        const isOwner = activity.requester_id === user.id
        
        if (!isAdmin && !isOwner) throw new Error('Forbidden: Only the author or an admin can edit this task')
        
        // Prepare updates
        const updates: any = {
          updated_at: new Date().toISOString()
        }
        
        if (title !== undefined) {
          updates.title = typeof title === 'string' ? { pt: title, en: title } : title
        }
        if (description !== undefined) {
          updates.description = typeof description === 'string' ? { pt: description, en: description } : description
        }
        if (rewardAmount !== undefined) {
          const amount = Number(rewardAmount)
          if (isNaN(amount) || amount <= 0) throw new Error('Reward amount must be a positive number')
          updates.reward_amount = amount
        }
        if (workerId !== undefined) {
          updates.worker_id = workerId || null
        }
        if (projectId !== undefined) {
          updates.project_id = projectId || null
        }
        if (executorIds !== undefined) {
          updates.executor_ids = executorIds
        }
        const resolvedProtocol = await resolveProtocolId(supabaseClient, protocolId, activity.protocol_id)
        if (resolvedProtocol !== undefined) updates.protocol_id = resolvedProtocol
        if (minConfirmations !== undefined) {
          const mConf = Number(minConfirmations)
          if (isNaN(mConf) || mConf < 1) throw new Error('Min confirmations must be at least 1')
          updates.min_confirmations = mConf
        }
        
        const { data: updatedData, error: updateError } = await supabaseAdmin
          .from('activities')
          .update(updates)
          .eq('id', activityId)
          .select()
          .single()
          
        if (updateError) throw updateError

        // A held reservation follows reward x executors. If the beneficiary cannot cover the
        // increase, the edit is reverted and the error is propagated.
        if (rewardAmount !== undefined || executorIds !== undefined) {
          const { error: syncError } = await supabaseAdmin.rpc('sync_activity_reservation', { p_activity_id: activityId })
          if (syncError) {
            await supabaseAdmin
              .from('activities')
              .update({ reward_amount: activity.reward_amount, executor_ids: activity.executor_ids })
              .eq('id', activityId)
            throw new Error(formatReservationError(syncError.message))
          }
        }
        
        // Manage reference attachments (is_evidence = false)
        if (attachments !== undefined) {
          // Delete existing non-evidence attachments
          const { error: deleteAttError } = await supabaseAdmin
            .from('activity_attachments')
            .delete()
            .eq('activity_id', activityId)
            .eq('is_evidence', false)
            
          if (deleteAttError) throw deleteAttError
          
          if (attachments.length > 0) {
            const attachmentsToInsert = attachments.map((att: any) => ({
              activity_id: activityId,
              user_id: user.id,
              file_url: att.file_url,
              file_name: att.file_name,
              file_type: att.file_type,
              file_size: att.file_size,
              is_evidence: false
            }))

            const { error: attError } = await supabaseAdmin
              .from('activity_attachments')
              .insert(attachmentsToInsert)

            if (attError) throw attError
          }
        }
        
        // 3. Log the action
        const { error: logError } = await supabaseAdmin
          .from('audit_logs')
          .insert({
            actor_id: user.id,
            action: 'UPDATE_ACTIVITY',
            resource_type: 'activities',
            resource_id: activityId,
            description: {
              pt: `Tarefa editada por ${isAdmin ? 'administrador' : 'autor'}.`,
              en: `Task edited by ${isAdmin ? 'administrator' : 'author'}.`
            },
            metadata: { updates }
          })
          
        if (logError) console.error("Error logging activity update to audit:", logError)
        
        responseData = updatedData
        break
      }

      case 'updateThreshold': {
        const { activityId, threshold } = params
        if (!activityId || threshold === undefined) throw new Error('Missing activityId or threshold')
        
        // 1. Verify role
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role, roles')
          .eq('id', user.id)
          .single()
        
        const isAdmin = profile?.role === 'admin' || profile?.roles?.includes('admin')
        if (!isAdmin) throw new Error('Forbidden')

        // 2. Update threshold
        const { error: updateError } = await supabaseAdmin
          .from('activities')
          .update({ min_confirmations: threshold, updated_at: new Date().toISOString() })
          .eq('id', activityId)

        if (updateError) throw updateError

        responseData = { success: true }
        break
      }

      case 'fetchProjects': {
        const { data, error } = await supabaseClient
          .from('projects')
          .select('*')
          .order('name', { ascending: true })

        if (error) throw error
        responseData = data
        break
      }

      case 'fetchWorkCategories': {
        const { data, error } = await supabaseClient
          .from('work_categories')
          .select('id, slug, name, sort_order')
          .order('sort_order', { ascending: true })

        if (error) throw error
        responseData = data
        break
      }

      case 'createProject': {
        const { name, description } = params
        if (!name) throw new Error('Missing project name')

        const { data, error } = await supabaseClient
          .from('projects')
          .insert({
            name,
            description,
            created_by: user.id
          })
          .select()
          .single()

        if (error) throw error
        responseData = data
        break
      }

      default:
        throw new Error(`Unknown action: ${action}`)
    }

    return new Response(JSON.stringify({ data: responseData, error: null }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error: any) {
    return new Response(JSON.stringify({ data: null, error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
