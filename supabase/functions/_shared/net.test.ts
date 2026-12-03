import { describe, expect, it } from "vitest";
import { isIpLiteral, isPrivateIp, parsePublicUrl } from "./net";

describe("parsePublicUrl", () => {
  it("acepta http y https en el puerto por defecto", () => {
    expect(parsePublicUrl("https://squoosh.app")?.hostname).toBe("squoosh.app");
    expect(parsePublicUrl("  http://example.com/a?b=1 ")?.pathname).toBe("/a");
    expect(parsePublicUrl("https://example.com:443/")).not.toBeNull();
  });

  it("rechaza otros esquemas, puertos, credenciales y hosts locales", () => {
    for (const url of [
      "ftp://example.com",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "https://example.com:8080",
      "http://example.com:443",
      "https://user:pass@example.com",
      "http://localhost/",
      "http://api.localhost/",
      "http://printer.local/",
      "http://metadata.google.internal/",
      "not a url",
    ]) {
      expect(parsePublicUrl(url), url).toBeNull();
    }
  });

  it("normaliza formas raras de IPv4 para poder comprobarlas", () => {
    expect(parsePublicUrl("http://2130706433/")?.hostname).toBe("127.0.0.1");
    expect(parsePublicUrl("http://0x7f.1/")?.hostname).toBe("127.0.0.1");
  });
});

describe("isPrivateIp", () => {
  it("IPv4 públicas", () => {
    for (const ip of ["8.8.8.8", "1.1.1.1", "151.101.1.69", "172.32.0.1", "100.128.0.1"]) {
      expect(isPrivateIp(ip), ip).toBe(false);
    }
  });

  it("IPv4 privadas y reservadas", () => {
    for (const ip of [
      "127.0.0.1",
      "10.0.0.5",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.1",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "224.0.0.1",
      "255.255.255.255",
      "198.18.0.1",
    ]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
  });

  it("IPv6", () => {
    expect(isPrivateIp("2606:4700:4700::1111")).toBe(false);
    expect(isPrivateIp("[2a00:1450:4003:80f::200e]")).toBe(false);
    for (const ip of ["::1", "::", "fe80::1", "fd00::1", "fc12:3456::1", "ff02::1", "2001:db8::1", "fe80::1%eth0"]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
  });

  it("IPv4 mapeadas en IPv6", () => {
    expect(isPrivateIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateIp("::ffff:7f00:1")).toBe(true);
    expect(isPrivateIp("[::ffff:a9fe:a9fe]")).toBe(true); // 169.254.169.254
    expect(isPrivateIp("::ffff:8.8.8.8")).toBe(false);
    expect(isPrivateIp("64:ff9b::10.0.0.1")).toBe(true);
  });

  it("lo que no es una IP no se considera público", () => {
    expect(isPrivateIp("example.com")).toBe(true);
    expect(isPrivateIp("1.2.3")).toBe(true);
    expect(isIpLiteral("example.com")).toBe(false);
    expect(isIpLiteral("[::1]")).toBe(true);
    expect(isIpLiteral("10.0.0.1")).toBe(true);
  });
});
