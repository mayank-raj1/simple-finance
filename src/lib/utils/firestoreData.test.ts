import { describe, expect, it } from "vitest";
import { stripUndefinedFields } from "@/lib/utils/firestoreData";

describe("stripUndefinedFields", () => {
  it("removes undefined values from nested Firestore payloads", () => {
    expect(
      stripUndefinedFields({
        keep: "value",
        remove: undefined,
        nested: {
          keepNull: null,
          removeNested: undefined,
        },
        items: [
          { keepItem: true, removeItem: undefined },
          undefined,
          "plain",
        ],
      })
    ).toEqual({
      keep: "value",
      nested: {
        keepNull: null,
      },
      items: [{ keepItem: true }, "plain"],
    });
  });
});
