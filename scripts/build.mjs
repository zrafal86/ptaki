#!/usr/bin/env node
// Buduje stronę i aplikację na Androida jednym poleceniem (Windows, macOS, Linux).
//
//   node scripts/build.mjs                      strona i Android (APK debug)
//   node scripts/build.mjs web                  tylko strona → _site/
//   node scripts/build.mjs android              tylko Android → APK debug
//   node scripts/build.mjs android --release    podpisane AAB i APK release
//   node scripts/build.mjs android --install    dodatkowo instaluje APK na podłączonym telefonie
//
// Klucze są w android/keystore/. Hasło do klucza release: zmienna PTAKI_KEYSTORE_PASSWORD
// albo android/keystore.properties (password=...), poza repozytorium.
//
// JDK 21+ i Android SDK są wyszukiwane w typowych miejscach, gdy JAVA_HOME lub ANDROID_HOME
// nie są ustawione albo wskazują na coś nieodpowiedniego.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ANDROID = join(ROOT, "android");
const WIN = process.platform === "win32";
const MIN_JDK = 21; // android/app/capacitor.build.gradle: JavaVersion.VERSION_21
const USAGE = "Użycie: node scripts/build.mjs [web|android|all] [--release] [--install]";

function fail(msg) {
  console.error(`\nBłąd: ${msg}`);
  process.exit(1);
}

function run(cmd, args, opts = {}) {
  console.log(`\n> ${[cmd === process.execPath ? "node" : cmd, ...args].join(" ")}`);
  const options = { cwd: ROOT, stdio: "inherit", ...opts };
  // Przez powłokę idą tylko stałe polecenia bez spacji (npm, gradlew.bat), więc wystarczy je skleić.
  const r = options.shell ? spawnSync([cmd, ...args].join(" "), options) : spawnSync(cmd, args, options);
  if (r.error) fail(r.error.message);
  if (r.status !== 0) fail(`polecenie zakończone kodem ${r.status ?? r.signal}`);
}

const subdirs = (dir) => (existsSync(dir) ? readdirSync(dir).map((d) => join(dir, d)) : []);

// Główny numer wersji JDK z pliku „release”; 0, gdy to nie jest kompletne JDK.
function jdkVersion(home) {
  const release = join(home, "release");
  if (!existsSync(release) || !existsSync(join(home, "bin", WIN ? "javac.exe" : "javac"))) return 0;
  return Number(/^JAVA_VERSION="(\d+)/m.exec(readFileSync(release, "utf8"))?.[1] ?? 0);
}

function findJdk() {
  const { JAVA_HOME } = process.env;
  if (JAVA_HOME && jdkVersion(JAVA_HOME) >= MIN_JDK) return JAVA_HOME;

  const programs = process.env.ProgramFiles ?? "C:\\Program Files";
  const candidates = [
    ...(WIN
      ? [join(programs, "Android/Android Studio/jbr"),
        ...["Microsoft", "Java", "Eclipse Adoptium", "Zulu", "Amazon Corretto"]
          .flatMap((d) => subdirs(join(programs, d)))]
      : ["/Applications/Android Studio.app/Contents/jbr/Contents/Home", "/opt/android-studio/jbr",
        ...subdirs("/Library/Java/JavaVirtualMachines").map((d) => join(d, "Contents/Home")),
        ...subdirs("/usr/lib/jvm")]),
    ...subdirs(join(homedir(), ".jdks")),
  ];
  // Najstarsza wystarczająca wersja: najnowszych JDK Gradle może jeszcze nie obsługiwać.
  const found = candidates.map((home) => ({ home, version: jdkVersion(home) }))
    .filter((j) => j.version >= MIN_JDK)
    .sort((a, b) => a.version - b.version)[0];
  return found?.home ?? fail(`nie znaleziono JDK ${MIN_JDK}+. Zainstaluj je i ustaw JAVA_HOME.`);
}

function findSdk() {
  const { ANDROID_HOME, ANDROID_SDK_ROOT, LOCALAPPDATA } = process.env;
  const candidates = [ANDROID_HOME, ANDROID_SDK_ROOT,
    WIN ? LOCALAPPDATA && join(LOCALAPPDATA, "Android", "Sdk") : null,
    join(homedir(), "Library/Android/sdk"), join(homedir(), "Android/Sdk")];
  return candidates.find((d) => d && existsSync(join(d, "platforms")))
    ?? fail("nie znaleziono Android SDK. Zainstaluj je w Android Studio i ustaw ANDROID_HOME.");
}

function buildWeb() {
  run(process.execPath, ["tools/build_web.mjs", "_site"]);
  return [join(ROOT, "_site")];
}

function checkReleasePassword() {
  const props = join(ANDROID, "keystore.properties");
  if (process.env.PTAKI_KEYSTORE_PASSWORD) return;
  if (existsSync(props) && /^password=\S/m.test(readFileSync(props, "utf8"))) return;
  fail("brak hasła do klucza release. Ustaw PTAKI_KEYSTORE_PASSWORD albo wpisz password=... do android/keystore.properties.");
}

function buildAndroid(release, install) {
  const env = { ...process.env, JAVA_HOME: findJdk(), ANDROID_HOME: findSdk() };
  delete env.ANDROID_SDK_ROOT; // sprzeczne wartości obu zmiennych zatrzymują Gradle
  console.log(`JDK: ${env.JAVA_HOME}\nAndroid SDK: ${env.ANDROID_HOME}`);

  const cap = join("node_modules", "@capacitor", "cli", "bin", "capacitor");
  if (!existsSync(join(ROOT, cap))) run("npm", ["ci"], { shell: WIN });
  run(process.execPath, ["tools/build_web.mjs", "www", "--app"]);
  run(process.execPath, [cap, "sync", "android"]);

  // Pliki .bat można w Node uruchomić tylko przez powłokę.
  run(WIN ? ".\\gradlew.bat" : "./gradlew", ["--parallel", ...(release ? ["bundleRelease", "assembleRelease"] : ["assembleDebug"])],
    { cwd: ANDROID, env, shell: WIN });

  const out = join(ANDROID, "app", "build", "outputs");
  const apk = join(out, release ? "apk/release/app-release.apk" : "apk/debug/app-debug.apk");
  if (install) run(join(env.ANDROID_HOME, "platform-tools", WIN ? "adb.exe" : "adb"), ["install", "-r", apk]);
  return release ? [join(out, "bundle/release/app-release.aab"), apk] : [apk];
}

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}
const release = args.includes("--release");
const install = args.includes("--install");
const [target = "all", ...extra] = args.filter((a) => a !== "--release" && a !== "--install");
if (!["web", "android", "all"].includes(target) || extra.length) fail(`nieznane argumenty.\n${USAGE}`);
if ((release || install) && target === "web") fail(`--release i --install dotyczą tylko Androida.\n${USAGE}`);
if (release) checkReleasePassword();

const outputs = [
  ...(target !== "android" ? buildWeb() : []),
  ...(target !== "web" ? buildAndroid(release, install) : []),
];

console.log("\nGotowe:");
for (const path of outputs) {
  if (!existsSync(path)) fail(`brak oczekiwanego pliku ${path}`);
  const s = statSync(path);
  console.log(`  ${path}${s.isFile() ? ` (${(s.size / 1e6).toFixed(1)} MB)` : ""}`);
}
