import { describe, expect, it } from "vitest";
import { timeAgo } from "./format";

describe("timeAgo", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  it.each([
    ["2026-12-03T11:59:40Z", "just now"],
    ["2026-12-03T11:55:00Z", "5 minutes ago"],
    ["2026-12-03T09:00:00Z", "3 hours ago"],
    ["2026-12-02T12:00:00Z", "yesterday"],
    ["2026-11-19T12:00:00Z", "2 weeks ago"],
    ["2025-12-01T12:00:00Z", "last year"],
  ])("%s → %s", (iso, expected) => {
    expect(timeAgo(iso, now)).toBe(expected);
  });
});
