#!/usr/bin/env node
// Składa pliki potrzebne w przeglądarce do jednego katalogu.
//
//   node tools/build_web.mjs _site         strona na GitHub Pages
//   node tools/build_web.mjs www --app     aplikacja (Capacitor, webDir: www)
//
// Bez tools/ i data/ (źródła i skrypty) oraz bez surowych nagrań. Wersja --app pomija
// service worker i manifest (aplikacja ma wszystko w paczce) i dokłada @capacitor/core,
// przez który js/app.js rozmawia z wtyczkami (czytanie na głos, zapis postępów, udostępnianie).
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const APP = args.includes("--app");
const OUT = resolve(ROOT, args.find((a) => !a.startsWith("--")) || "www");
const FILES = ["index.html", "privacy.html", "css", "js", "assets/img", "assets/audio", "assets/icons",
  ...(APP ? [] : ["manifest.webmanifest", "sw.js"])];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of FILES) {
  cpSync(join(ROOT, f), join(OUT, f), {
    recursive: true,
    filter: (src) => !/\/(_raw[^/]*|\.DS_Store)$/.test(src),
  });
}

if (APP) {
  cpSync(join(ROOT, "node_modules/@capacitor/core/dist/capacitor.js"), join(OUT, "js/capacitor.js"));
  const index = join(OUT, "index.html");
  const html = readFileSync(index, "utf8");
  const tag = '<script src="js/data.js"></script>';
  if (!html.includes(tag)) throw new Error("index.html: brak " + tag);
  writeFileSync(index, html
    .replace(tag, '<script src="js/capacitor.js"></script>\n  ' + tag)
    .replace(/\s*<link rel="manifest"[^>]*>/, ""));
}
console.log(`Złożono ${APP ? "aplikację" : "stronę"} w ${OUT}`);
