export interface TransactionDeleteTarget {
  id: string;
  name: string;
}

export interface TransactionDeleteState {
  pending: boolean;
  target: TransactionDeleteTarget | null;
}

export const initialTransactionDeleteState: TransactionDeleteState = {
  pending: false,
  target: null,
};

export function requestTransactionDelete(
  target: TransactionDeleteTarget
): TransactionDeleteState {
  return {
    pending: false,
    target,
  };
}

export function cancelTransactionDelete(): TransactionDeleteState {
  return initialTransactionDeleteState;
}

export function startTransactionDelete(
  state: TransactionDeleteState
): TransactionDeleteState {
  if (!state.target) {
    return state;
  }

  return {
    ...state,
    pending: true,
  };
}

export function failTransactionDelete(
  state: TransactionDeleteState
): TransactionDeleteState {
  if (!state.target) {
    return cancelTransactionDelete();
  }

  return {
    ...state,
    pending: false,
  };
}

export async function confirmTransactionDelete(
  target: TransactionDeleteTarget | null,
  removeTransaction: (transactionId: string) => Promise<void>
): Promise<void> {
  if (!target) {
    return;
  }

  await removeTransaction(target.id);
}

export function getTransactionDeleteDialogName(
  target: TransactionDeleteTarget | null
): string {
  const transactionName = target?.name.trim();
  return transactionName ? transactionName : "this transaction";
}
