// @vitest-environment node
import { promises as fs } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EsignDocument } from "@/lib/esign/core";

const mocks = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/lib/esign/transport", () => ({ sendMailMessage: mocks.send }));

import { sendSignRequestMail } from "@/lib/esign/mail";
import { sendWithNone } from "@/lib/esign/transport/none";

const doc = {
  doc_number: 1,
  title: "見本契約書",
  client_company: "株式会社サンプル商事",
  client_representative: "山田 花子",
  client_email: "sample@example.com",
  client_signed_at: null,
} as EsignDocument;
const url = "https://crm.example.com/contract/sign/x";

describe("署名依頼メールの結果", () => {
  beforeEach(() => mocks.send.mockReset());

  it("送れたら sent", async () => {
    mocks.send.mockResolvedValue({ ok: true });
    expect(await sendSignRequestMail(doc, url)).toBe("sent");
  });

  it("送らない設定（none）は skipped", async () => {
    mocks.send.mockImplementation(sendWithNone);
    expect(await sendSignRequestMail(doc, url)).toBe("skipped");
  });

  it("送信に失敗したら failed", async () => {
    mocks.send.mockResolvedValue({ ok: false });
    expect(await sendSignRequestMail(doc, url)).toBe("failed");
  });

  it("文面を読めないときは例外を投げず failed", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(fs, "readFile").mockRejectedValueOnce(new Error("missing"));
    expect(await sendSignRequestMail(doc, url)).toBe("failed");
    expect(logged).toHaveBeenCalledWith("[esign] notify failed: mail");
  });
});
