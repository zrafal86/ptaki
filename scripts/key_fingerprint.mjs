#!/usr/bin/env node
// Wypisuje odcisk SHA-256 certyfikatu klucza release (np. dla Google Play).
//
//   node scripts/key_fingerprint.mjs          odcisk z dwukropkami i bez
//   node scripts/key_fingerprint.mjs --pem    dodatkowo certyfikat publiczny (PEM)
//
// Hasło: zmienna PTAKI_KEYSTORE_PASSWORD albo android/keystore.properties (password=...).
// Potrzebny jest keytool z JDK: z JAVA_HOME, Android Studio albo PATH.
//
// To samo ręcznie (keytool zapyta o hasło):
//   keytool -list -v -keystore android/keystore/release.keystore -alias ptaki
import { spawnSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ANDROID = fileURLToPath(new URL("../android/", import.meta.url));
const KEYSTORE = join(ANDROID, "keystore", "release.keystore");
const ALIAS = "ptaki"; // jak w android/app/build.gradle
const fail = (msg) => { console.error(`Błąd: ${msg}`); process.exit(1); };

const args = process.argv.slice(2);
if (args.some((a) => a !== "--pem")) fail("nieznane argumenty.\nUżycie: node scripts/key_fingerprint.mjs [--pem]");

function findPassword() {
  if (process.env.PTAKI_KEYSTORE_PASSWORD) return process.env.PTAKI_KEYSTORE_PASSWORD;
  const props = join(ANDROID, "keystore.properties");
  const password = existsSync(props) && /^password=(.+)$/m.exec(readFileSync(props, "utf8"))?.[1].trim();
  return password || fail("brak hasła. Ustaw PTAKI_KEYSTORE_PASSWORD albo wpisz password=... do android/keystore.properties.");
}

function findKeytool() {
  const exe = process.platform === "win32" ? "keytool.exe" : "keytool";
  const homes = [process.env.JAVA_HOME,
    "/Applications/Android Studio.app/Contents/jbr/Contents/Home", "/opt/android-studio/jbr",
    join(process.env.ProgramFiles ?? "C:\\Program Files", "Android/Android Studio/jbr")];
  return homes.filter(Boolean).map((h) => join(h, "bin", exe)).find((p) => existsSync(p)) ?? exe;
}

if (!existsSync(KEYSTORE)) fail(`brak pliku ${KEYSTORE}`);
// Hasło idzie przez zmienną środowiskową, żeby nie było widoczne na liście procesów.
const r = spawnSync(findKeytool(),
  ["-exportcert", "-rfc", "-keystore", KEYSTORE, "-alias", ALIAS, "-storepass:env", "PTAKI_KEYSTORE_PASSWORD"],
  { encoding: "utf8", env: { ...process.env, PTAKI_KEYSTORE_PASSWORD: findPassword() } });
if (r.error) fail(`nie udało się uruchomić keytool (${r.error.message}). Zainstaluj JDK i ustaw JAVA_HOME.`);
if (r.status !== 0) fail(`keytool: ${(r.stdout + r.stderr).trim()}`);

const cert = new X509Certificate(r.stdout);
console.log(`SHA-256:          ${cert.fingerprint256}`);
console.log(`bez dwukropków:   ${cert.fingerprint256.replaceAll(":", "")}`);
if (args.includes("--pem")) console.log(`\n${cert.toString().trim()}`);
