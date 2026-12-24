import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import { localDateKey, msUntilTomorrow } from "../lib/localDate.ts";
import { refreshSafeFetch } from "../lib/refreshSafeFetch.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const respondWith = (status: number) => {
  globalThis.fetch = async () => new Response("{}", { status });
};

test("a rate-limited session refresh looks temporary, so the session is kept", async () => {
  respondWith(429);
  const url = "https://x.supabase.co/auth/v1/token?grant_type=refresh_token";
  assert.equal((await refreshSafeFetch(url)).status, 503);
});

test("every other response passes through untouched", async () => {
  respondWith(429);
  assert.equal((await refreshSafeFetch("https://x.supabase.co/rest/v1/children")).status, 429);
  respondWith(400);
  const url = "https://x.supabase.co/auth/v1/token?grant_type=refresh_token";
  assert.equal((await refreshSafeFetch(url)).status, 400);
});

test("the day rolls over at local midnight", () => {
  const late = new Date(2026, 11, 31, 23, 59, 30);
  assert.equal(localDateKey(late), "2026-12-31");
  assert.equal(localDateKey(new Date(late.getTime() + msUntilTomorrow(late))), "2027-01-01");
});

test("text colours keep 4.5:1 contrast on the app's backgrounds", () => {
  const theme = readFileSync(new URL("../lib/theme.ts", import.meta.url), "utf8");
  const hex = (name: string) => theme.match(new RegExp(`\\b${name}: "(#[0-9A-Fa-f]{6})"`))![1];
  const luminance = (value: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(value.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  for (const name of ["warmTaupe", "sageDark", "textMuted"]) {
    for (const background of [hex("white"), hex("cream"), "#E8E1D8"]) {
      const ratio = contrast(hex(name), background);
      assert.ok(ratio >= 4.5, `${name} on ${background} is ${ratio.toFixed(2)}`);
    }
  }
});
