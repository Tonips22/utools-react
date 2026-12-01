import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/rest", () => ({ restRpc: vi.fn() }));
const { shouldCount } = await import("./clicks");

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

describe("shouldCount", () => {
  it("cuenta un clic por post y día", () => {
    const s = memoryStorage();
    expect(shouldCount("a", "2026-12-01", s)).toBe(true);
    expect(shouldCount("a", "2026-12-01", s)).toBe(false);
    expect(shouldCount("b", "2026-12-01", s)).toBe(true);
    expect(shouldCount("a", "2026-12-02", s)).toBe(true);
  });
  it("olvida los días anteriores", () => {
    const s = memoryStorage();
    shouldCount("a", "2026-12-01", s);
    shouldCount("b", "2026-12-02", s);
    expect(JSON.parse(s.getItem("utools:clicks")!)).toEqual({ b: "2026-12-02" });
  });
});
