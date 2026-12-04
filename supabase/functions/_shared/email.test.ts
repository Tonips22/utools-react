import { describe, expect, it } from "vitest";
import { buildPendingPostEmail, escapeHtml, hostOf } from "./email";

const base = {
  title: "Squoosh",
  url: "https://www.squoosh.app/",
  description: "Make images smaller.",
  author: "Ana",
  resubmitted: false,
  appUrl: "https://utools.tonigt.dev/",
};

describe("buildPendingPostEmail", () => {
  it("incluye título, dominio, descripción, autor y enlace a la cola", () => {
    const { subject, text, html } = buildPendingPostEmail(base);
    expect(subject).toBe("New post to review: Squoosh (squoosh.app)");
    expect(text).toContain("Ana submitted a post on Utools.");
    expect(text).toContain("Review it: https://utools.tonigt.dev/admin");
    expect(html).toContain("Make images smaller.");
    expect(html).toContain('href="https://utools.tonigt.dev/admin"');
  });

  it("indica si es un reenvío", () => {
    expect(buildPendingPostEmail({ ...base, resubmitted: true }).text).toContain("Ana resubmitted");
  });

  it("escapa el HTML del contenido del usuario", () => {
    const { html } = buildPendingPostEmail({ ...base, title: "<script>alert(1)</script>", author: 'Eve "x"', description: null });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("Eve &quot;x&quot;");
  });

  it("no enlaza esquemas peligrosos", () => {
    const { html } = buildPendingPostEmail({ ...base, url: "javascript:alert(1)" });
    expect(html).not.toContain('href="javascript:');
  });
});

describe("utilidades", () => {
  it("escapeHtml y hostOf", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
    expect(hostOf("https://www.example.com/path")).toBe("example.com");
    expect(hostOf("not a url")).toBe("not a url");
  });
});
