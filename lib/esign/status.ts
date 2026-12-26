// 契約書の状態の文言。画面（client を含む）で共通に使うため、node の依存を持ち込まない。
import type { EsignDocument, EsignStatus } from "@/lib/esign/core";

export function isTokenExpired(doc: Pick<EsignDocument, "token_expires_at">, now = Date.now()): boolean {
  return new Date(doc.token_expires_at).getTime() < now;
}

export function esignStatusLabel(doc: { status: EsignStatus; token_expires_at: string }, now = Date.now()): string {
  if (doc.status === "signed") return "締結済み";
  if (doc.status === "void") return "無効";
  return isTokenExpired(doc, now) ? "署名待ち（期限切れ）" : "署名待ち";
}
