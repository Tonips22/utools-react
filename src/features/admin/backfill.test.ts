import { describe, expect, it, vi } from "vitest";
import { runBackfill, type BackfillDeps, type BackfillTarget } from "./backfill";

const target = (id: string, extra: Partial<BackfillTarget> = {}): BackfillTarget => ({
  id,
  title: id,
  url: `https://${id}.test`,
  image: `https://img/${id}.webp`,
  needsThumbnail: true,
  needsFavicon: true,
  ...extra,
});

function deps(overrides: Partial<BackfillDeps> = {}): BackfillDeps & { saved: Record<string, object> } {
  const saved: Record<string, object> = {};
  return {
    saved,
    makeThumbnail: vi.fn(async (img: string) => `thumb:${img}`),
    makeFavicon: vi.fn(async (url: string) => `icon:${url}`),
    save: vi.fn(async (id: string, images: object) => void (saved[id] = images)),
    discard: vi.fn(async () => {}),
    ...overrides,
  };
}

describe("runBackfill", () => {
  it("rellena miniatura y favicon de cada post", async () => {
    const d = deps();
    const onProgress = vi.fn();
    const result = await runBackfill([target("a"), target("b", { needsFavicon: false })], d, {
      signal: new AbortController().signal,
      onProgress,
    });
    expect(result).toEqual({ done: 2, total: 2, failed: [] });
    expect(d.saved).toEqual({
      a: { thumbnail: "thumb:https://img/a.webp", favicon: "icon:https://a.test" },
      b: { thumbnail: "thumb:https://img/b.webp" },
    });
    expect(d.makeFavicon).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenLastCalledWith({ done: 2, total: 2, failed: [] });
  });

  it("guarda lo que sale bien y apunta el fallo sin parar el resto", async () => {
    const d = deps({
      makeFavicon: vi.fn(async (url: string) => {
        if (url.includes("down")) throw new Error("timeout");
        return `icon:${url}`;
      }),
    });
    const result = await runBackfill([target("down"), target("ok")], d, { signal: new AbortController().signal, onProgress: () => {} });
    expect(result.failed).toEqual([{ id: "down", title: "down", error: "icon: timeout" }]);
    expect(d.saved.down).toEqual({ thumbnail: "thumb:https://img/down.webp" });
    expect(d.saved.ok).toBeDefined();
  });

  it("si falla el guardado, borra lo subido", async () => {
    const d = deps({ save: vi.fn(async () => Promise.reject(new Error("RLS"))) });
    const result = await runBackfill([target("a")], d, { signal: new AbortController().signal, onProgress: () => {} });
    expect(result.failed[0].error).toContain("save: RLS");
    expect(d.discard).toHaveBeenCalledTimes(2);
  });

  it("se puede parar: no empieza más posts", async () => {
    const controller = new AbortController();
    const d = deps({
      makeThumbnail: vi.fn(async (img: string) => {
        controller.abort();
        return `thumb:${img}`;
      }),
    });
    const result = await runBackfill([target("a"), target("b"), target("c")], d, {
      concurrency: 1,
      signal: controller.signal,
      onProgress: () => {},
    });
    expect(result.done).toBe(1);
    expect(d.makeThumbnail).toHaveBeenCalledTimes(1);
  });
});
