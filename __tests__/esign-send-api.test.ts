import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ create: vi.fn(), reissue: vi.fn(), mail: vi.fn() }));

vi.mock("@/lib/auth/admin-api", () => ({ guardAdminWrite: async () => null }));
vi.mock("@/lib/esign/core", async () => {
  const actual = await vi.importActual<typeof import("@/lib/esign/core")>("@/lib/esign/core");
  return { ...actual, createEsignDocument: mocks.create, reissueSignToken: mocks.reissue };
});
vi.mock("@/lib/esign/mail", () => ({ sendSignRequestMail: mocks.mail }));
vi.mock("@/lib/esign/templates", () => ({
  loadContractTemplate: async () => ({ schema: { id: "sample", version: "1.0.0", name: "見本契約書" } }),
}));
vi.mock("@/lib/esign/render", () => ({
  ContractValidationError: class extends Error {},
  renderContract: () => ({ fields: { clientName: "山田 花子" }, html: "<p>見本</p>" }),
}));

import { POST as create } from "@/app/api/admin/esign/create/route";
import { POST as relink } from "@/app/api/admin/esign/[id]/relink/route";

const id = "00000000-0000-4000-8000-000000000001";
const doc = { id, doc_number: 1 };

function request(body: unknown) {
  return new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
}

const run = {
  create: (sendMail: boolean) =>
    create(request({ templateId: "sample", clientKind: "individual", clientEmail: "sample@example.com", sendMail, fields: {} })),
  relink: (sendMail: boolean) => relink(request({ sendMail }), { params: Promise.resolve({ id }) }),
};

describe.each(["create", "relink"] as const)("%s API のメールの結果", (name) => {
  beforeEach(() => {
    mocks.create.mockResolvedValue({ doc, token: "t" });
    mocks.reissue.mockResolvedValue({ doc, token: "t" });
    mocks.mail.mockReset();
  });

  it.each(["sent", "skipped"])("%s を返す", async (result) => {
    mocks.mail.mockResolvedValue(result);
    const response = await run[name](true);
    expect(response.status).toBe(200);
    expect((await response.json()).data.mail).toBe(result);
  });

  it("送らない指定は not_requested", async () => {
    const response = await run[name](false);
    expect((await response.json()).data.mail).toBe("not_requested");
    expect(mocks.mail).not.toHaveBeenCalled();
  });

  it("failed は 502 でもリンクを返す", async () => {
    mocks.mail.mockResolvedValue("failed");
    const response = await run[name](true);
    expect(response.status).toBe(502);
    const payload = await response.json();
    expect(payload.data.mail).toBe("failed");
    expect(payload.data.signUrl).toContain("/contract/sign/t");
  });
});
