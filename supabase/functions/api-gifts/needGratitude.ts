// Une as gratidões de dádivas e as da Praça das Necessidades no formato do dashboard público.

interface Row { created_at: string }
interface NeedRow extends Row {
  id: string
  need_id: string | null
  title: string
  message: string | null
  requester: unknown
  provider: unknown
}

export function mergeGratitude(giftRows: Row[], needRows: NeedRow[], limit = 100) {
  const needs = needRows.map((row) => ({
    id: row.id,
    source: 'need',
    created_at: row.created_at,
    thanks_message: row.message,
    thanks_emojis: null,
    consumer: row.requester,
    gift: { id: row.need_id, title: row.title, provider: row.provider },
  }))
  return [...giftRows.map((row) => ({ ...row, source: 'gift' })), ...needs]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, limit)
}
