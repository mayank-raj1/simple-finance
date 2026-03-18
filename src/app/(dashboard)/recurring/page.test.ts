import { describe, expect, it, vi } from "vitest";

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect,
}));

import RecurringPage from "./page";

describe("RecurringPage", () => {
  it("redirects legacy recurring URLs to the transactions recurring tab", () => {
    RecurringPage();

    expect(redirect).toHaveBeenCalledWith("/transactions?tab=recurring");
  });
});
