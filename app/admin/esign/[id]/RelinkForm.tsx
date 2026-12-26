"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import CopyLinkButton from "../CopyLinkButton";

export default function RelinkForm({ id, signingTokenDays, mailEnabled }: { id: string; signingTokenDays: number; mailEnabled: boolean }) {
  const router = useRouter();
  const [sendMail, setSendMail] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [signUrl, setSignUrl] = useState("");
  const submittingRef = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setMessage("");
    setFailed(false);
    setSignUrl("");
    try {
      const response = await fetch(`/api/admin/esign/${id}/relink`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sendMail: mailEnabled && sendMail }),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string; data?: { signUrl?: string; mail?: string } };
      if (payload.data?.signUrl) {
        setSignUrl(payload.data.signUrl);
        // 詳細の「期限切れ」と署名の期限を、新しい値にそろえる
        router.refresh();
      }
      if (!response.ok || payload.ok !== true) {
        setFailed(true);
        setMessage(payload.reason ?? "署名用リンクを作り直せませんでした。");
        return;
      }
      const mail = payload.data?.mail;
      if (mail === "sent") setMessage("新しいリンクを作り、署名依頼メールを送りました。前のリンクは使えなくなりました。");
      else if (mail === "skipped") setMessage("新しいリンクを作りました。前のリンクは使えなくなりました。メールを送らない設定のため、署名依頼メールは送っていません。署名用リンクを相手にお渡しください。");
      else setMessage("新しいリンクを作りました。前のリンクは使えなくなりました。");
    } catch {
      setFailed(true);
      setMessage("リンクを作り直せたかを確かめられませんでした。通信状態をご確認のうえ、もう一度お試しください。（前のリンクは使えなくなっている場合があります）");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <div><h2>署名用リンクを作り直す</h2><p>リンクをなくしたときや、署名の期限が切れたときに使います。前のリンクは使えなくなり、新しいリンクの期限は {signingTokenDays} 日後です。本文と文書番号は変わりません。</p></div>
      {mailEnabled
        ? <label className="check"><input type="checkbox" checked={sendMail} onChange={(event) => setSendMail(event.target.checked)} /><span>新しいリンクで署名依頼メールを送る</span></label>
        : <p className="muted">メールを送らない設定です。署名用リンクを相手にお渡しください。</p>}
      <button className="secondary" type="submit" disabled={submitting}>{submitting ? "作成しています…" : "新しいリンクを作る"}</button>
      {message ? <p className={`message ${failed ? "error" : "success"}`} role="status">{message}</p> : null}
      {signUrl ? <div className="message success"><strong>署名用リンク</strong><br /><a href={signUrl}>{signUrl}</a></div> : null}
      {signUrl ? <CopyLinkButton key={signUrl} url={signUrl} /> : null}
    </form>
  );
}
