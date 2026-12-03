import { describe, expect, it } from "vitest";
import { savePendingBookmark, takePendingBookmark } from "./pending";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("pending bookmark", () => {
  it("se recupera una sola vez", () => {
    const storage = memoryStorage();
    savePendingBookmark("post-1", storage);
    expect(takePendingBookmark(storage)).toBe("post-1");
    expect(takePendingBookmark(storage)).toBeNull();
  });

  it("no falla sin almacenamiento", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {},
    };
    expect(() => savePendingBookmark("x", broken)).not.toThrow();
    expect(takePendingBookmark(broken)).toBeNull();
  });
});
