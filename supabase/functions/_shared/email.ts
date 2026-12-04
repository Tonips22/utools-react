// Plantilla del email "post nuevo para revisar" (notify-admin).
// Sin dependencias: la función la usa con Deno y los tests con vitest.

export type PendingPostEmail = {
  title: string;
  url: string;
  description: string | null;
  author: string;
  resubmitted: boolean;
  appUrl: string;
};

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Dominio sin www para el asunto ("squoosh.app"); si la URL no es válida, el texto tal cual. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Solo enlaces http(s) en el email (nada de javascript: ni similares). */
const safeHref = (url: string) => (/^https?:\/\//i.test(url) ? url : "#");

export function buildPendingPostEmail(p: PendingPostEmail) {
  const host = hostOf(p.url);
  const queueUrl = `${p.appUrl.replace(/\/+$/, "")}/admin`;
  const action = p.resubmitted ? "resubmitted" : "submitted";
  const subject = `New post to review: ${p.title} (${host})`;

  const text = [
    `${p.author} ${action} a post on Utools.`,
    "",
    p.title,
    p.url,
    ...(p.description ? ["", p.description] : []),
    "",
    `Review it: ${queueUrl}`,
  ].join("\n");

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#0b0b0f;color:#e5e7eb;font-family:system-ui,-apple-system,Segoe UI,sans-serif">
  <div style="max-width:520px;margin:0 auto">
    <p style="margin:0 0 16px;color:#9ca3af;font-size:14px">${escapeHtml(p.author)} ${action} a post on Utools.</p>
    <div style="border:1px solid #27272a;border-radius:16px;padding:20px;background:#111116">
      <h1 style="margin:0 0 4px;font-size:22px;color:#fff">${escapeHtml(p.title)}</h1>
      <a href="${escapeHtml(safeHref(p.url))}" style="color:#7dd3fc;font-size:14px;text-decoration:none">${escapeHtml(host)} ↗</a>
      ${p.description ? `<p style="margin:12px 0 0;font-size:15px;line-height:1.5;color:#d1d5db">${escapeHtml(p.description)}</p>` : ""}
    </div>
    <p style="margin:24px 0 0">
      <a href="${escapeHtml(queueUrl)}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#fff;color:#0b0b0f;font-weight:600;text-decoration:none">Review in the queue</a>
    </p>
  </div>
</body></html>`;

  return { subject, text, html };
}
