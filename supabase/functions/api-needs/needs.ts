// Praça das Necessidades: validações puras (sem I/O). As regras de estado, permissão e saldo
// são garantidas pelas funções SQL da migração 20261229000000_needs_square.sql.

export const DOORS = ['gift', 'surreal', 'brl', 'dual'] as const
export type Door = typeof DOORS[number]

export const NEED_STATUSES = ['open', 'in_progress', 'awaiting_receipt', 'completed', 'cancelled'] as const

const MAX_TITLE = 200
const MAX_DESCRIPTION = 2000
export const MAX_MESSAGE = 500

const requireText = (value: unknown, max: number, code: string): string => {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text || text.length > max) throw new Error(code)
  return text
}

/** `null` quando a porta não foi escolhida; erro quando o valor informado não é positivo. */
const optionalAmount = (value: unknown): number | null => {
  if (value === undefined || value === null || value === '') return null
  const amount = Math.round(Number(value) * 100) / 100
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('NEED_INVALID_AMOUNT')
  return amount
}

export const optionalMessage = (value: unknown): string | null => {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text.length > MAX_MESSAGE) throw new Error('NEED_MESSAGE_TOO_LONG')
  return text || null
}

export const requireDoor = (value: unknown): Door => {
  if (!DOORS.includes(value as Door)) throw new Error('NEED_DOOR_NOT_ACCEPTED')
  return value as Door
}

export const parseNewNeed = (params: Record<string, unknown>) => {
  const need = {
    title: requireText(params.title, MAX_TITLE, 'NEED_INVALID_TITLE'),
    description: requireText(params.description, MAX_DESCRIPTION, 'NEED_INVALID_DESCRIPTION'),
    acceptsGift: params.acceptsGift === true,
    surrealAmount: optionalAmount(params.surrealAmount),
    brlAmount: optionalAmount(params.brlAmount),
    dualBrlAmount: optionalAmount(params.dualBrlAmount),
    dualSurrealAmount: optionalAmount(params.dualSurrealAmount),
  }
  if ((need.dualBrlAmount === null) !== (need.dualSurrealAmount === null)) throw new Error('NEED_DUAL_INCOMPLETE')
  if (!need.acceptsGift && need.surrealAmount === null && need.brlAmount === null && need.dualBrlAmount === null) {
    throw new Error('NEED_NO_DOOR')
  }
  return need
}

export const requireId = (value: unknown): string => {
  if (typeof value !== 'string' || !/^[0-9a-f-]{36}$/i.test(value)) throw new Error('NEED_NOT_FOUND')
  return value
}
