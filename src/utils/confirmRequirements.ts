export type ConfirmRequirementKey =
  | 'notExecutor'
  | 'notExecutorRequester'
  | 'notExecutorCommunity'
  | 'notConfirmedYet';

export interface ConfirmRequirement {
  key: ConfirmRequirementKey;
  met: boolean;
  params?: Record<string, string>;
}

interface ConfirmRequirementsInput {
  /** User executed (worker/executor of) the task. */
  isWorker: boolean;
  /** Executors may still confirm (requester or admin forcing by requester approval). */
  isSelfConfirmExempt: boolean;
  /** User already registered a confirmation. */
  userHasConfirmed: boolean;
  /** Validation method for the task. */
  validationMethod?: string;
  /** Name of the requester/beneficiary if applicable. */
  requesterName?: string;
}

/** Requirements the user must satisfy to confirm a task. The button is disabled if any is unmet. */
export const getConfirmRequirements = ({
  isWorker,
  isSelfConfirmExempt,
  userHasConfirmed,
  validationMethod,
  requesterName,
}: ConfirmRequirementsInput): ConfirmRequirement[] => {
  let notExecutorKey: ConfirmRequirementKey = 'notExecutor';
  let notExecutorParams: Record<string, string> | undefined;

  if (validationMethod === 'requester_approval') {
    notExecutorKey = 'notExecutorRequester';
    notExecutorParams = { requester: requesterName || 'Tekuá' };
  } else if (validationMethod === 'community_consensus') {
    notExecutorKey = 'notExecutorCommunity';
  }

  return [
    {
      key: notExecutorKey,
      met: !(isWorker && !isSelfConfirmExempt),
      params: notExecutorParams,
    },
    { key: 'notConfirmedYet', met: !userHasConfirmed },
  ];
};
