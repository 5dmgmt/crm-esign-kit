import { describe, expect, it } from "vitest";
import { esignStatusLabel } from "@/lib/esign/status";

const now = Date.parse("2026-06-01T00:00:00.000Z");
const past = "2026-05-01T00:00:00.000Z";
const future = "2026-07-01T00:00:00.000Z";

describe("契約書の状態の文言", () => {
  it.each([
    ["sent", future, "署名待ち"],
    ["sent", past, "署名待ち（期限切れ）"],
    ["signed", past, "締結済み"],
    ["void", past, "無効"],
  ] as const)("%s %s は %s", (status, token_expires_at, label) => {
    expect(esignStatusLabel({ status, token_expires_at }, now)).toBe(label);
  });
});
