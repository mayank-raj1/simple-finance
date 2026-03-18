import { describe, expect, it, vi } from "vitest";
import {
  cancelTransactionDelete,
  confirmTransactionDelete,
  failTransactionDelete,
  getTransactionDeleteDialogName,
  initialTransactionDeleteState,
  requestTransactionDelete,
  startTransactionDelete,
} from "@/lib/utils/transactionDeleteFlow";

describe("transactionDeleteFlow", () => {
  it("opens the dialog with the selected transaction details", () => {
    const state = requestTransactionDelete({
      id: "tx-1",
      name: "Blue Bottle Coffee",
    });

    expect(state).toEqual({
      pending: false,
      target: {
        id: "tx-1",
        name: "Blue Bottle Coffee",
      },
    });
  });

  it("closes the dialog when delete is cancelled", () => {
    expect(cancelTransactionDelete()).toEqual(initialTransactionDeleteState);
  });

  it("calls delete with the selected transaction id on confirmation", async () => {
    const removeTransaction = vi.fn().mockResolvedValue(undefined);
    const state = requestTransactionDelete({
      id: "tx-99",
      name: "Rent",
    });

    await confirmTransactionDelete(state.target, removeTransaction);

    expect(removeTransaction).toHaveBeenCalledWith("tx-99");
    expect(removeTransaction).toHaveBeenCalledTimes(1);
  });

  it("keeps the dialog open after a failed delete", () => {
    const requested = requestTransactionDelete({
      id: "tx-2",
      name: "Utilities",
    });

    const pending = startTransactionDelete(requested);
    const failed = failTransactionDelete(pending);

    expect(failed).toEqual({
      pending: false,
      target: {
        id: "tx-2",
        name: "Utilities",
      },
    });
  });

  it("falls back to generic copy when no transaction name is available", () => {
    expect(getTransactionDeleteDialogName(null)).toBe("this transaction");
    expect(
      getTransactionDeleteDialogName({
        id: "tx-3",
        name: "   ",
      })
    ).toBe("this transaction");
  });
});
