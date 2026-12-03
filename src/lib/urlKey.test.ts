import { describe, expect, it } from "vitest";
import { urlKey } from "./urlKey";

// Mismos casos que la sección "url_key" de supabase/tests/database/data_model.test.sql
const URL_KEY_CASES: [string, string][] = [
  ["http://www.Published.test", "published.test"],
  ["https://squoosh.app/", "squoosh.app"],
  ["HTTPS://WWW.Squoosh.app//", "squoosh.app"],
  ["  https://example.com/docs#intro", "example.com/docs"],
  ["https://example.com/a?b=C", "example.com/a?b=c"],
  ["https://wwwexample.com", "wwwexample.com"],
  ["https://sub.www.example.com/", "sub.www.example.com"],
  ["example.com/Path/", "example.com/path"],
];

describe("urlKey", () => {
  it.each(URL_KEY_CASES)("%s → %s", (input, key) => {
    expect(urlKey(input)).toBe(key);
  });
});
