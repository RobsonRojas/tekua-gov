export type Door = 'gift' | 'surreal' | 'brl' | 'dual';
export type NeedStatus = 'open' | 'in_progress' | 'awaiting_receipt' | 'completed' | 'cancelled';

export interface Person {
  id: string;
  full_name: string | null;
}

export interface Need {
  id: string;
  author_id: string;
  provider_id: string | null;
  title: string;
  description: string;
  accepts_gift: boolean;
  surreal_amount: number | null;
  brl_amount: number | null;
  dual_brl_amount: number | null;
  dual_surreal_amount: number | null;
  chosen_door: Door | null;
  status: NeedStatus;
  created_at: string;
  author: Person | null;
  provider: Person | null;
}

export interface NeedOffer {
  id: string;
  provider_id: string;
  door: Door;
  message: string | null;
  status: 'pending' | 'accepted' | 'withdrawn';
  provider: Person | null;
}

export type Translate = (key: string, fallback: string) => string;

export const acceptedDoors = (need: Need): Door[] => {
  const doors: Door[] = [];
  if (need.accepts_gift) doors.push('gift');
  if (need.surreal_amount) doors.push('surreal');
  if (need.brl_amount) doors.push('brl');
  if (need.dual_surreal_amount) doors.push('dual');
  return doors;
};

export const doorName = (door: Door, t: Translate): string => ({
  gift: t('needs.door.gift', 'Dádiva'),
  surreal: t('needs.door.surreal', 'Surreal'),
  brl: t('needs.door.brl', 'Real'),
  dual: t('needs.door.dual', 'Preço Duplo'),
})[door];

export const statusName = (status: NeedStatus, t: Translate): string => ({
  open: t('needs.status.open', 'Aberto'),
  in_progress: t('needs.status.in_progress', 'Em atendimento'),
  awaiting_receipt: t('needs.status.awaiting_receipt', 'Aguardando recebimento'),
  completed: t('needs.status.completed', 'Concluído'),
  cancelled: t('needs.status.cancelled', 'Cancelado'),
})[status];

export const formatBrl = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value));

export const formatSurreal = (value: number) => `${Number(value).toLocaleString('pt-BR')} SRL`;

/** Rótulo da porta com os valores; no Preço Duplo, as duas partes aparecem separadas. */
export const doorLabel = (need: Need, door: Door, t: Translate): string => {
  const name = doorName(door, t);
  if (door === 'surreal') return `${name}: ${formatSurreal(need.surreal_amount!)}`;
  if (door === 'brl') return `${name}: ${formatBrl(need.brl_amount!)}`;
  if (door === 'dual') {
    return `${name}: ${formatBrl(need.dual_brl_amount!)} (${t('needs.supplies', 'insumos')}) + ${formatSurreal(need.dual_surreal_amount!)} (${t('needs.labour', 'mão de obra')})`;
  }
  return name;
};

export const needErrorText = (error: string, t: Translate): string => {
  const balance = error.match(/INSUFFICIENT_AVAILABLE_BALANCE:.*available=([\d.]+)/);
  if (balance) {
    return `${t('needs.errors.balance', 'Saldo disponível insuficiente. Disponível:')} ${formatSurreal(Number(balance[1]))}`;
  }
  const known: Record<string, string> = {
    INSUFFICIENT_AVAILABLE_BALANCE: t('needs.errors.balanceShort', 'Saldo disponível insuficiente.'),
    NEED_NO_DOOR: t('needs.errors.noDoor', 'Escolha ao menos uma porta de liquidação.'),
    NEED_INVALID_AMOUNT: t('needs.errors.amount', 'Informe um valor positivo para cada porta escolhida.'),
    NEED_DUAL_INCOMPLETE: t('needs.errors.dual', 'No Preço Duplo, informe os dois valores.'),
    NEED_INVALID_TITLE: t('needs.errors.title', 'Informe um título de até 200 caracteres.'),
    NEED_INVALID_DESCRIPTION: t('needs.errors.description', 'Informe uma descrição de até 2000 caracteres.'),
    NEED_MESSAGE_TOO_LONG: t('needs.errors.message', 'A mensagem pode ter até 500 caracteres.'),
    NEED_NOT_FOUND: t('needs.errors.notFound', 'Pedido não encontrado.'),
    NEED_FORBIDDEN: t('needs.errors.forbidden', 'Você não pode fazer esta ação.'),
    NEED_INVALID_STATUS: t('needs.errors.status', 'O pedido mudou de situação. Atualize a página.'),
    NEED_OWN_OFFER: t('needs.errors.own', 'Você não pode atender o próprio pedido.'),
    NEED_DOOR_NOT_ACCEPTED: t('needs.errors.door', 'Este pedido não aceita essa porta.'),
    NEED_PAYMENT_NOT_DECLARED: t('needs.errors.payment', 'Declare o pagamento em Reais para confirmar.'),
  };
  const code = Object.keys(known).find((key) => error.includes(key));
  return code ? known[code] : error;
};
