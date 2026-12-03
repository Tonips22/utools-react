import { describe, expect, it } from "vitest";
import { initialState, reducer, validate, type Cover } from "./formState";

const cover = (source: "site" | "upload"): Extract<Cover, { kind: "new" }> => {
  const img = { blob: new Blob(), type: "image/webp", ext: "webp" as const, width: 1, height: 1 };
  return { kind: "new", source, image: img, thumbnail: img, preview: `blob:${source}`, originalSize: 1 };
};

describe("submit form reducer", () => {
  it("el autocompletado rellena los campos vacíos", () => {
    const s = reducer(initialState(), { type: "autofillText", title: "Squoosh", description: "Images" });
    expect(s.title).toBe("Squoosh");
    expect(s.description).toBe("Images");
  });

  it("no pisa lo que el usuario ha escrito", () => {
    let s = reducer(initialState(), { type: "title", value: "My title" });
    s = reducer(s, { type: "autofillText", title: "Site title", description: "Site desc" });
    expect(s.title).toBe("My title");
    expect(s.description).toBe("Site desc");
  });

  it("al editar, lo guardado no se sobrescribe", () => {
    const s0 = initialState({ url: "https://a.com", title: "Saved", description: "", categoryIds: [1], image: "x", thumbnail: null, favicon: null });
    const s = reducer(s0, { type: "autofillText", title: "Other", description: "Other" });
    expect(s.title).toBe("Saved");
    expect(reducer(s, { type: "siteCover", cover: cover("site") }).cover?.kind).toBe("stored");
  });

  it("la imagen propia gana a la del sitio y se puede volver a ella", () => {
    let s = reducer(initialState(), { type: "siteCover", cover: cover("site") });
    s = reducer(s, { type: "uploadCover", cover: cover("upload") });
    s = reducer(s, { type: "siteCover", cover: cover("site") });
    expect(s.cover?.kind === "new" && s.cover.source).toBe("upload");
    s = reducer(s, { type: "useSiteCover" });
    expect(s.cover?.kind === "new" && s.cover.source).toBe("site");
  });

  it("como máximo 3 categorías", () => {
    let s = initialState();
    for (const id of [1, 2, 3, 4]) s = reducer(s, { type: "toggleCategory", id });
    expect(s.categoryIds).toEqual([1, 2, 3]);
    s = reducer(s, { type: "toggleCategory", id: 2 });
    expect(s.categoryIds).toEqual([1, 3]);
  });

  it("valida los campos obligatorios", () => {
    expect(Object.keys(validate(initialState(), null)).sort()).toEqual(["categories", "cover", "title", "url"]);
  });
});
