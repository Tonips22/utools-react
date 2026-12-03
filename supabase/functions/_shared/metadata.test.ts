import { describe, expect, it } from "vitest";
import { cleanText, decodeEntities, extractMetadata, parseAttributes } from "./metadata";

const OG_PAGE = `<!doctype html>
<html><head>
  <meta charset="utf-8">
  <title>Fallback title</title>
  <meta property="og:title" content="Squoosh &amp; friends">
  <meta content="Make images smaller using best-in-class codecs, right in the browser." property='og:description'>
  <meta name="description" content="Plain description">
  <meta property="og:image" content="/img/og.png">
  <link rel="icon" href="/favicon-16.png" sizes="16x16">
  <link rel="apple-touch-icon" href="https://cdn.example.com/touch.png" sizes="180x180">
  <link rel="icon" href="/favicon-32.png" sizes="32x32">
</head><body><meta property="og:title" content="Body meta, ignored"></body></html>`;

describe("extractMetadata", () => {
  it("web típica con Open Graph", () => {
    expect(extractMetadata(OG_PAGE, "https://squoosh.app/")).toEqual({
      url: "https://squoosh.app/",
      title: "Squoosh & friends",
      description: "Make images smaller using best-in-class codecs, right in the browser.",
      image: "https://squoosh.app/img/og.png",
      favicon: "https://cdn.example.com/touch.png",
    });
  });

  it("fallbacks: twitter, <title>, meta description y /favicon.ico", () => {
    const html = `<head>
      <TITLE>  Hello &#8212; world  </TITLE>
      <meta name="twitter:image" content="//img.example.com/a.jpg">
      <meta name="description" content="Just a   description">
    </head>`;
    expect(extractMetadata(html, "https://example.com/docs/page")).toEqual({
      url: "https://example.com/docs/page",
      title: "Hello — world",
      description: "Just a description",
      image: "https://img.example.com/a.jpg",
      favicon: "https://example.com/favicon.ico",
    });
  });

  it("rutas relativas contra <base> y la URL final", () => {
    const html = `<head><base href="/app/"><meta property="og:image" content="og.png"><link rel="shortcut icon" href="fav.ico"></head>`;
    const meta = extractMetadata(html, "https://example.com/x/y");
    expect(meta.image).toBe("https://example.com/app/og.png");
    expect(meta.favicon).toBe("https://example.com/app/fav.ico");
  });

  it("un SVG (sizes=any) gana a los PNG pequeños", () => {
    const html = `<head><link rel="icon" href="/f32.png" sizes="32x32"><link rel="icon" type="image/svg+xml" href="/f.svg" sizes="any"></head>`;
    expect(extractMetadata(html, "https://e.com").favicon).toBe("https://e.com/f.svg");
  });

  it("ignora comentarios, valores vacíos y esquemas no http", () => {
    const html = `<head><!-- <meta property="og:title" content="Commented"> -->
      <meta property="og:title" content="  ">
      <meta property="og:image" content="javascript:alert(1)">
      <title>Real</title></head>`;
    const meta = extractMetadata(html, "https://e.com");
    expect(meta.title).toBe("Real");
    expect(meta.image).toBeNull();
    expect(meta.description).toBeNull();
  });

  it("recorta a los límites de la app", () => {
    const long = "word ".repeat(100);
    const meta = extractMetadata(`<head><title>${long}</title><meta name="description" content="${long}"></head>`, "https://e.com");
    expect(meta.title!.length).toBeLessThanOrEqual(80);
    expect(meta.title!.endsWith("…")).toBe(true);
    expect(meta.description!.length).toBeLessThanOrEqual(300);
  });
});

describe("helpers", () => {
  it("decodeEntities", () => {
    expect(decodeEntities("a &amp; b &lt;c&gt; &#39;d&#x27; &rsquo; &unknown;")).toBe("a & b <c> 'd' ’ &unknown;");
  });

  it("parseAttributes", () => {
    expect(parseAttributes(`<meta property="og:title" content='It"s' data-x=1 async>`)).toEqual({
      property: "og:title",
      content: 'It"s',
      "data-x": "1",
      async: "",
    });
  });

  it("cleanText", () => {
    expect(cleanText("  a\n\n b ", 10)).toBe("a b");
    expect(cleanText("", 10)).toBeNull();
    expect(cleanText("abcdefghijklmnop", 10)).toBe("abcdefghi…");
  });
});
