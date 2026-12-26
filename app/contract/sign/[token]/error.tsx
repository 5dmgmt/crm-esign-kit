"use client";

// 相手が開く画面のため、エラーの中身は出さない
export default function SignPageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="public-contract">
      <section className="card stack">
        <p className="message error">契約書を読み込めませんでした。少し時間をおいて、もう一度お試しください。</p>
        <button className="primary" type="button" onClick={() => retry()}>再読み込み</button>
      </section>
    </main>
  );
}
