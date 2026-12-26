"use client";

import { useState } from "react";

export default function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);

  async function copy() {
    setCopied(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="stack">
      <button className="secondary" type="button" onClick={() => void copy()}>リンクをコピー</button>
      {copied === null ? null : (
        <p className={`message ${copied ? "success" : "error"}`} role="status">
          {copied ? "コピーしました" : "コピーできませんでした。リンクを選んでコピーしてください。"}
        </p>
      )}
    </div>
  );
}
