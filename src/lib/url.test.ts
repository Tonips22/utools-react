import { describe, it, expect } from "vitest";
import { safeUrl, displayHost } from "./url";

describe("safeUrl", () => {
  it("acepta URLs http(s) y las normaliza", () => {
    expect(safeUrl("https://example.com")).toBe("https://example.com/");
    expect(safeUrl("  http://example.com/a?b=1 ")).toBe("http://example.com/a?b=1");
  });

  it("añade https:// cuando falta el protocolo", () => {
    expect(safeUrl("www.example.com")).toBe("https://www.example.com/");
    expect(safeUrl("example.com/path")).toBe("https://example.com/path");
  });

  it("rechaza protocolos peligrosos o no web", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,hi")).toBeNull();
    expect(safeUrl("ftp://example.com")).toBeNull();
  });

  it("rechaza valores vacíos, no texto y hosts sin dominio", () => {
    expect(safeUrl("")).toBeNull();
    expect(safeUrl("   ")).toBeNull();
    expect(safeUrl(null)).toBeNull();
    expect(safeUrl(42)).toBeNull();
    expect(safeUrl("localhost")).toBeNull();
    expect(safeUrl("not a url")).toBeNull();
  });
});

describe("displayHost", () => {
  it("devuelve el dominio sin www", () => {
    expect(displayHost("https://www.example.com/a/b")).toBe("example.com");
    expect(displayHost("https://ui.shadcn.com/")).toBe("ui.shadcn.com");
  });
  it("devuelve el texto tal cual si no es una URL", () => {
    expect(displayHost("nope")).toBe("nope");
  });
});
