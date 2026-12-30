#!/usr/bin/env node
// Wyciąga z CHANGELOG.md opis zmian dla Google Play.
//
//   node scripts/release_notes.mjs                    sprawdza najnowszą wersję i wypisuje jej opis
//   node scripts/release_notes.mjs v1.2.0             sprawdza podaną wersję (tag lub numer)
//   node scripts/release_notes.mjs v1.2.0 --out DIR   zapisuje też DIR/whatsnew-pl-PL
//
// W GitHub Actions przekazuje numer wersji dalej jako wyjście kroku „version”.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LIMIT = 500; // Google Play
const fail = (msg) => { console.error(`Błąd: ${msg}`); process.exit(1); };

const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const out = outAt >= 0 ? args.splice(outAt, 2)[1] : null;
if (outAt >= 0 && !out) fail("--out wymaga katalogu");

const md = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const sections = md.split(/^## /m).slice(1).map((s) => {
  const [head, ...body] = s.split("\n");
  return { version: head.trim().split(/\s/)[0], notes: body.join("\n").trim() };
});

const version = args[0]?.replace(/^v/, "") ?? sections[0]?.version;
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) fail(`wersja musi mieć postać 1.2.0, a jest: ${version}`);
const notes = sections.find((s) => s.version === version)?.notes;
if (!notes) fail(`brak opisu wersji ${version} w CHANGELOG.md (nagłówek „## ${version}”)`);
const length = [...notes].length;
if (length > LIMIT) fail(`opis wersji ${version} ma ${length} znaków, limit Google Play to ${LIMIT}`);

if (out) {
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "whatsnew-pl-PL"), notes);
}
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
console.log(`Wersja ${version} (${length}/${LIMIT} znaków)\n\n${notes}`);
