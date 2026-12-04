import { describe, expect, it } from "vitest";
import { parseAuthorParam, postsByAuthorUrl } from "./authorFilter";

describe("parseAuthorParam", () => {
  it("acepta un UUID (en minúsculas)", () => {
    expect(parseAuthorParam("00000000-0000-0000-0000-00000000000A")).toBe("00000000-0000-0000-0000-00000000000a");
  });
  it.each([null, "", "alice", "00000000-0000-0000-0000", "1' or 1=1"])("ignora %j", (value) => {
    expect(parseAuthorParam(value)).toBeNull();
  });
  it("el enlace desde Users usa el mismo parámetro", () => {
    const id = "11111111-1111-1111-1111-111111111111";
    expect(parseAuthorParam(new URL(postsByAuthorUrl(id), "http://x").searchParams.get("author"))).toBe(id);
  });
});
