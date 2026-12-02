import { describe, expect, it } from "vitest";
import { matchCategories, parseHashQuery, stripHash } from "./hashQuery";
import { resolveView } from "./view";
import type { Category } from "./types";

const cat = (id: number, name: string, slug: string): Category => ({ id, name, slug, icon: null, color: null, description: null, sortOrder: id });
const categories = [cat(1, "Icons", "icons"), cat(2, "Images", "images"), cat(3, "Dev Tools", "dev-tools")];

describe("parseHashQuery", () => {
  it("sin # devuelve el texto tal cual", () => {
    expect(parseHashQuery("react table")).toEqual({ query: "react table", hash: null });
  });
  it("separa el #token final", () => {
    expect(parseHashQuery("react #Ico")).toEqual({ query: "react", hash: "ico" });
    expect(parseHashQuery("#")).toEqual({ query: "", hash: "" });
  });
  it("un # en medio no es un token", () => {
    expect(parseHashQuery("#icons react")).toEqual({ query: "#icons react", hash: null });
    expect(parseHashQuery("c#")).toEqual({ query: "c#", hash: null });
  });
});

describe("stripHash", () => {
  it("quita solo el token final", () => {
    expect(stripHash("react #ico")).toBe("react");
    expect(stripHash("#ico")).toBe("");
    expect(stripHash("react")).toBe("react");
  });
});

describe("matchCategories", () => {
  it("por slug o por nombre", () => {
    expect(matchCategories(categories, "i").map((c) => c.id)).toEqual([1, 2]);
    expect(matchCategories(categories, "dev").map((c) => c.id)).toEqual([3]);
    expect(matchCategories(categories, "").length).toBe(3);
  });
});

describe("resolveView", () => {
  it("URL > navegador > cuadrícula", () => {
    expect(resolveView("list", "grid")).toBe("list");
    expect(resolveView(null, "list")).toBe("list");
    expect(resolveView("nope", "nope")).toBe("grid");
  });
});
