#!/usr/bin/env node
// Sprawdza długości tekstów w store/opis.md z limitami Google Play i App Store.
import { readFileSync } from "node:fs";

const md = readFileSync(new URL("opis.md", import.meta.url), "utf8");
const limits = {
  "Nazwa": 30, "Krótki opis": 80, "Podtytuł": 30, "Tekst promocyjny": 170,
  "Słowa kluczowe": 100, "Pełny opis": 4000, "Co nowego": 500,
};
let bad = 0;
for (const [, title, body] of md.matchAll(/^## ([^\n]+)\n+```\n([\s\S]*?)\n```/gm)) {
  const key = Object.keys(limits).find((k) => title.startsWith(k));
  if (!key) continue;
  const n = [...body].length; // znaki, nie bajty (polskie litery, emoji)
  const ok = n <= limits[key];
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${key}: ${n}/${limits[key]}`);
}
process.exit(bad ? 1 : 0);
