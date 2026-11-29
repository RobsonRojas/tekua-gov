// Resolves who should be notified when a worker/requester asks for confirmation.
// - requester_approval: the requester and system admins.
// - community_consensus: every member except the executors and those who already confirmed.
export const resolveConfirmationRecipients = async (client: any, activity: any): Promise<string[]> => {
  const executors = new Set<string>([
    ...(activity.executor_ids || []),
    ...(activity.worker_id ? [activity.worker_id] : []),
  ])

  let ids: string[] = []
  if (activity.validation_method === 'requester_approval') {
    const { data: admins } = await client.from('profiles').select('id').or('role.eq.admin,roles.cs.{admin}')
    ids = [
      ...(activity.requester_id ? [activity.requester_id] : []),
      ...((admins || []).map((a: any) => a.id)),
    ]
  } else {
    const { data: members } = await client.from('profiles').select('id')
    const { data: confirmed } = await client
      .from('activity_confirmations')
      .select('user_id')
      .eq('activity_id', activity.id)
    const alreadyConfirmed = new Set((confirmed || []).map((c: any) => c.user_id))
    ids = (members || []).map((m: any) => m.id).filter((id: string) => !alreadyConfirmed.has(id))
  }

  return Array.from(new Set(ids)).filter((id) => !executors.has(id))
}
