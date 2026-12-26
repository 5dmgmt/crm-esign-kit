import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ContractTemplateSchema } from "@/lib/esign/types";
import EsignCreateForm from "@/app/admin/esign/new/EsignCreateForm";
import RelinkForm from "@/app/admin/esign/[id]/RelinkForm";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const templates = [{ id: "sample", version: "1.0.0", name: "見本契約書", allowIndividual: true, fields: [] }] as unknown as ContractTemplateSchema[];
const signUrl = "https://crm.example.com/contract/sign/x";
const fetchMock = vi.fn();
const writeText = vi.fn();

function reply(mail: string, status = 200) {
  return Response.json(
    { ok: status === 200, reason: status === 200 ? undefined : "メールを送信できませんでした。", data: { signUrl, docNumber: "0000001", mail } },
    { status },
  );
}
const createButton = () => screen.getByRole("button", { name: "契約書を作成" }) as HTMLButtonElement;
const submitCreate = () => fireEvent.submit(createButton().closest("form")!);
const submitRelink = () => fireEvent.click(screen.getByRole("button", { name: "新しいリンクを作る" }));
const sentBody = () => JSON.parse(fetchMock.mock.calls[0][1].body);

beforeEach(() => {
  fetchMock.mockReset();
  writeText.mockReset();
  refresh.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("作成画面", () => {
  it("二重に押しても POST は1回で、結果のあとは押せず、「続けて」で戻る", async () => {
    fetchMock.mockImplementation(async () => reply("sent"));
    render(<EsignCreateForm templates={templates} mailEnabled />);
    fireEvent.change(screen.getByLabelText("送付先メール"), { target: { value: "sample@example.com" } });
    const form = createButton().closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await screen.findByText(/送りました/);
    expect(createButton().disabled).toBe(true);
    submitCreate();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "続けて別の契約書を作る" }));
    expect(createButton().disabled).toBe(false);
    expect(screen.queryByRole("link", { name: signUrl })).toBeNull();
    expect((screen.getByLabelText("送付先メール") as HTMLInputElement).value).toBe("sample@example.com");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("メール失敗の 502 でも作成ボタンは押せない", async () => {
    fetchMock.mockImplementation(async () => reply("failed", 502));
    render(<EsignCreateForm templates={templates} mailEnabled />);
    submitCreate();
    await screen.findByRole("link", { name: signUrl });
    expect(createButton().disabled).toBe(true);
    expect(screen.getByRole("status").className).toContain("error");
  });

  it("メールを送らない設定ではチェックを出さず sendMail:false で送る", async () => {
    fetchMock.mockImplementation(async () => reply("not_requested"));
    render(<EsignCreateForm templates={templates} mailEnabled={false} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByText("メールを送らない設定です。署名用リンクを相手にお渡しください。")).toBeTruthy();
    submitCreate();
    await screen.findByRole("link", { name: signUrl });
    expect(sentBody().sendMail).toBe(false);
  });

  it("skipped では「送りました」と出ない", async () => {
    fetchMock.mockImplementation(async () => reply("skipped"));
    render(<EsignCreateForm templates={templates} mailEnabled />);
    submitCreate();
    await screen.findByRole("link", { name: signUrl });
    expect(document.body.textContent).not.toContain("送りました");
    expect(screen.getByRole("status").textContent).toContain("メールを送らない設定");
  });

  it("通信が切れたときは断定しない", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    render(<EsignCreateForm templates={templates} mailEnabled />);
    submitCreate();
    expect(await screen.findByText("作成できたかを確かめられませんでした。もう一度作る前に、契約書の一覧をご確認ください。（入力内容は残っています）")).toBeTruthy();
  });

  it("リンクをコピーできる／できないを伝える", async () => {
    fetchMock.mockImplementation(async () => reply("sent"));
    writeText.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
    render(<EsignCreateForm templates={templates} mailEnabled />);
    submitCreate();
    const button = await screen.findByRole("button", { name: "リンクをコピー" });
    fireEvent.click(button);
    expect(await screen.findByText("コピーしました")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(signUrl);
    fireEvent.click(button);
    expect(await screen.findByText("コピーできませんでした。リンクを選んでコピーしてください。")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("作り直し画面", () => {
  it("メールを送らない設定ではチェックを出さず sendMail:false で送る", async () => {
    fetchMock.mockImplementation(async () => reply("not_requested"));
    render(<RelinkForm id="1" signingTokenDays={14} mailEnabled={false} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByText("メールを送らない設定です。署名用リンクを相手にお渡しください。")).toBeTruthy();
    submitRelink();
    await screen.findByRole("button", { name: "リンクをコピー" });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(sentBody().sendMail).toBe(false);
  });

  it("skipped では「送りました」と出ない", async () => {
    fetchMock.mockImplementation(async () => reply("skipped"));
    render(<RelinkForm id="1" signingTokenDays={14} mailEnabled />);
    submitRelink();
    await screen.findByRole("link", { name: signUrl });
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("メールを送らない設定"));
    expect(document.body.textContent).not.toContain("送りました");
  });

  it("通信が切れたときは断定しない", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    render(<RelinkForm id="1" signingTokenDays={14} mailEnabled />);
    submitRelink();
    expect(await screen.findByText("リンクを作り直せたかを確かめられませんでした。通信状態をご確認のうえ、もう一度お試しください。（前のリンクは使えなくなっている場合があります）")).toBeTruthy();
  });
});
