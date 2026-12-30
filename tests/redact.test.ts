import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { redact } from "../supabase/functions/copilot-chat/redact.ts";

const family = { children: ["Mira Rao", "Joy"], parent: "Asha", partner: "Dev" };

test("names saved in the app are taken out, however they are typed", () => {
  assert.equal(redact("Mira won't nap. mira's teething", family), "my child won't nap. my child's teething");
  assert.equal(redact("Is Mira Rao too thin? Dev thinks so", family), "Is my child too thin? my partner thinks so");
  assert.equal(redact("मीरा सो नहीं रही", { children: ["मीरा"] }), "my child सो नहीं रही");
});

test("other words are left alone", () => {
  assert.equal(redact("Her development is a miracle, she devours food", family), "Her development is a miracle, she devours food");
  assert.equal(redact("Reading is a joy. Joy loves it", family), "Reading is a joy. my child loves it");
  assert.equal(redact("will she nap?", { children: ["Will"] }), "will she nap?");
  assert.equal(redact("Hello", { children: [""], parent: null }), "Hello");
});

test("a stand-in like Mama is not treated as a name", () => {
  assert.equal(redact("She says mama but not papa", { children: ["Baby"], parent: "Mama", partner: "Papa" }), "She says mama but not papa");
});

test("emails and phone numbers go, ordinary numbers stay", () => {
  assert.equal(redact("Mail me at a.b@c.co.in or +91 98765 43210.", { children: [] }), "Mail me at [email removed] or [number removed].");
  assert.equal(redact("Fever 101.5 at 2.30, 120 ml every 3 hours", { children: [] }), "Fever 101.5 at 2.30, 120 ml every 3 hours");
});

test("names with symbols don't break it", () => {
  assert.equal(redact("A+ (B) slept", { children: ["A+ (B)"] }), "my child slept");
});

test("the instructions sent to the provider never include a name", () => {
  const src = readFileSync(new URL("../supabase/functions/copilot-chat/index.ts", import.meta.url), "utf8");
  assert.ok(!src.includes("childName"));
  assert.match(src, /content: clean\(m\.text\)/);
  assert.match(src, /content: clean\(message\)/);
});
