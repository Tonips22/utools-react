import { describe, expect, it } from "vitest";
import { moveItem, slugify, toInputColor, toStoredColor, validateCategory } from "./categories";

describe("slugify", () => {
  it.each([
    ["Convert & Optimize", "convert-optimize"],
    ["  Diseño 3D ", "diseno-3d"],
    ["APIs & Services!!", "apis-services"],
    ["---", ""],
  ])("%s → %s", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });
});

describe("validateCategory", () => {
  const others = [{ name: "Icons", slug: "icons" }];
  const ok = { name: "Audio", slug: "audio", description: "" };

  it("acepta una categoría correcta", () => {
    expect(validateCategory(ok, others)).toEqual({});
  });
  it("detecta nombre y slug repetidos (sin distinguir mayúsculas en el nombre)", () => {
    expect(validateCategory({ ...ok, name: "icons ", slug: "icons" }, others)).toEqual({
      name: "Another category already has this name.",
      slug: "Another category already has this slug.",
    });
  });
  it("valida el formato del slug y las longitudes", () => {
    const errors = validateCategory({ name: "x".repeat(41), slug: "Bad--slug", description: "d".repeat(161) }, []);
    expect(Object.keys(errors).sort()).toEqual(["description", "name", "slug"]);
  });
});

describe("colores", () => {
  it("guarda con opacidad y recupera el hex del input", () => {
    expect(toStoredColor("#A855F7")).toBe("#a855f7cc");
    expect(toInputColor("#a855f7cc")).toBe("#a855f7");
    expect(toInputColor("374151CC")).toBe("#374151");
    expect(toInputColor(null)).toBe("#64748b");
  });
});

describe("moveItem", () => {
  const list = ["a", "b", "c", "d"];
  it("mueve hacia delante y hacia atrás sin mutar", () => {
    expect(moveItem(list, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(moveItem(list, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(list).toEqual(["a", "b", "c", "d"]);
  });
  it("ignora posiciones fuera de rango", () => {
    expect(moveItem(list, 9, 0)).toEqual(list);
    expect(moveItem(list, 1, 99)).toEqual(["a", "c", "d", "b"]);
  });
});
