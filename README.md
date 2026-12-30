# Mały Przyrodnik Pomorza

Strona do nauki rozpoznawania **ptaków**, **zwierząt leśnych** i **drzew** z Pomorza Zachodniego,
przygotowana dla dzieci i rodziców. Działa bez internetu i bez serwera: wystarczy otworzyć
`index.html` w przeglądarce.

## Co jest w środku

| Dział | Gatunki | Jak się uczymy |
|---|---|---|
| 🐦 Ptaki | 63 | na gałęzi, w locie, po głosie, po gniazdach i śladach, kalendarz obecności w zachodniopomorskim |
| 🦊 Zwierzęta | 34 | wygląd, tropy, ślady obecności (nory, ogryzione szyszki, tamy bobrów…), głos |
| 🌳 Drzewa | 29 | całe drzewo, liść, kora, owoc lub szyszka, jak rozpoznać zimą |

Tryby:

- **Atlas**: kafelki z filtrami, karta gatunku z galerią (np. „Na gałęzi / W locie / Gniazdo”), nagraniem,
  czytaniem na głos, ciekawostką i sekcją „Nie pomyl z…”.
- **Quiz**: rundy po 10 pytań. Trudne gatunki wracają częściej (pudełka Leitnera w `localStorage`).
- **Memory**: pary zdjęć (Maluch), zdjęcie i nazwa (Odkrywca), zwierzę i jego trop albo drzewo i liść (Ekspert).
- **Wyprawa**: zadania na bieżącą porę roku i lista do odhaczania w terenie, którą można wydrukować.
- **Album**: naklejki za poznane gatunki i odznaki.
- **Poziomy**: 🐣 Maluch (odpowiedzi to obrazki, czytanie na głos), 🧭 Odkrywca, 🔭 Ekspert (podobne pary gatunków).

## Struktura

```
index.html, css/style.css, js/app.js     strona
js/data.js                                dane wygenerowane (nie edytować)
data/birds.json, animals.json, trees.json treści (ręcznie pisane)
data/media.json                           pobrane media + autorzy/licencje
data/overrides.json                       ręczne poprawki wyboru zdjęć i nagrań
data/rejects.json                         pliki odrzucone przy przeglądzie (nie wybierać ponownie)
assets/img, assets/audio                  zdjęcia (800 px) i nagrania (MP3, 30 s)
tools/fetch_media.py                      pobieranie z Wikimedia Commons
tools/build_data.py                       składanie js/data.js
tools/contact_sheet.py                    plansze kontrolne do przeglądu zdjęć
tools/preview_alts.py                     plansze z alternatywami dla wskazanych slotów
tools/make_icons.py                       ikony (assets/icons) i źródła ikon aplikacji (resources/)
scripts/build.mjs                         buduje stronę i aplikację na Androida jednym poleceniem
scripts/key_fingerprint.mjs               wypisuje odcisk SHA-256 klucza release
tools/build_web.mjs                       składa stronę do _site/ (Pages) albo www/ (aplikacja, --app)
manifest.webmanifest, sw.js               aplikacja na telefon (PWA) i działanie bez internetu
.github/workflows/pages.yml               publikacja na GitHub Pages
capacitor.config.json, android/, ios/     aplikacja do Google Play i App Store (Capacitor)
privacy.html                              polityka prywatności (adres dla sklepów, działa też w aplikacji)
js/gate.js                                bramka dla rodzica przed linkami na zewnątrz (tylko w aplikacji)
store/                                    teksty do sklepów, odpowiedzi do formularzy, node store/check.mjs
store/graphics, store/screenshots         grafika promocyjna, ikona Google Play, zrzuty ekranu
tools/make_store_graphics.py              grafiki do sklepów i konwersja zrzutów do JPEG
tools/screenshots/                        automatyczne zrzuty ekranu z symulatorów i emulatorów
```

## GitHub Pages i telefon (PWA)

Każdy push na `main` publikuje stronę przez GitHub Actions (w repo: Settings → Pages → Source:
**GitHub Actions**). Publikowane są tylko pliki potrzebne w przeglądarce (bez `tools/` i `data/`).

Na stronie z internetu działa service worker (`sw.js`):

- powłoka (HTML, CSS, JS, ikony) zapisuje się przy pierwszej wizycie; przy połączeniu zawsze pobierana jest
  najnowsza wersja, a bez sieci (lub gdy sieć nie odpowiada przez 4 s) używana jest kopia;
- zdjęcia i nagrania zapisują się przy pierwszym obejrzeniu, a strona „📲 Na telefon i bez zasięgu”
  (`#offline`) pozwala pobrać wszystkie naraz przed wyprawą i podpowiada, jak dodać aplikację do ekranu.

`tools/build_data.py` dopisuje do każdego pliku skrót zawartości (`v`) i rozmiar (`b`). Strona dokleja
skrót do adresu (`…jpg?v=7fc2f344`), więc podmienione zdjęcie dostaje nowy adres i nie utknie w pamięci
telefonu; nieaktualne wpisy są usuwane przy starcie. Po zmianie mediów wystarczy więc uruchomić
`build_data.py`. Przy otwieraniu z dysku (`file://`) nic z tego się nie włącza.

Po zmianie listy plików powłoki w `sw.js` podbij `SHELL_CACHE` (np. `shell-v2`).

## Aktualizacja mediów

```bash
python3 -m venv .venv && .venv/bin/pip install pillow   # potrzebny też ffmpeg
WIKI_CONTACT="https://twoja-strona" .venv/bin/python tools/fetch_media.py   # dociąga brakujące
.venv/bin/python tools/build_data.py
```

Bez `WIKI_CONTACT` skrypt mieści się w limicie Wikimedia dla anonimowych klientów (10 zapytań/min),
więc jest wolny. Z adresem kontaktowym w User-Agencie limit rośnie do 200 zapytań/min.

Skąd skrypt bierze pliki (w tej kolejności):

1. `data/overrides.json`, czyli ręczne wybory;
2. zdjęcie główne z artykułu Wikipedii (dla drzew najpierw kategorie typu „Solitary …”);
3. podkategorie gatunku na Commons dobrane słowami kluczowymi („… in flight”, „Nests of …”, „… tracks”,
   „… (leaves)”, „Audio files of …”);
4. wyszukiwarka Commons, tylko jako plan B, bo dla anonimowych klientów jest często przeciążona
   (`SEARCH_TRIES=4` każe czekać dłużej);
5. dla nagrań: plik wskazany w Wikidanych (właściwość P51).

Przegląd i poprawki:

```bash
.venv/bin/python tools/contact_sheet.py /tmp/plansze trees leaf      # co pobrano
.venv/bin/python tools/preview_alts.py /tmp/alt jesion.leaf kos.flight  # 0 = obecne, 1..n = _alts
```

Wybrany plik wpisz do `data/overrides.json`, np. `{"kos.flight": "File:Inny plik.jpg"}`, a `null` usuwa slot.
Żeby skrypt poszukał czegoś innego, dopisz obecny plik do `data/rejects.json`, usuń wpis z `media.json`
i uruchom pobieranie ponownie.

## Aplikacja na Androida i iOS (Capacitor)

Ten sam kod strony w natywnej powłoce, identyfikator `pl.inzordaz.rafal.ptaki`. Wszystkie zdjęcia
i nagrania są w paczce, więc aplikacja działa bez internetu od instalacji. Potrzebne: Node, Android Studio
(z SDK i JDK 21) oraz Xcode.

```bash
npm install
npm run sync        # składa www/ (node tools/build_web.mjs www --app) i kopiuje je do android/ i ios/
npm run android     # sync + otwiera projekt w Android Studio
npm run ios         # sync + otwiera projekt w Xcode
npm run assets      # ikony i ekran startowy z resources/ (po zmianie tools/make_icons.py)
```

Po każdej zmianie strony lub mediów trzeba uruchomić `npm run sync`.

Budowanie bez otwierania Android Studio (skrypt sam znajduje JDK 21+ i Android SDK, a przy pierwszym
uruchomieniu instaluje zależności npm):

```bash
node scripts/build.mjs                     # strona (_site/) i APK debug
node scripts/build.mjs web                 # tylko strona
node scripts/build.mjs android             # tylko APK debug
node scripts/build.mjs android --release   # podpisane AAB i APK release
node scripts/build.mjs android --install   # APK debug i instalacja na podłączonym telefonie
```

Skróty: `npm run android:debug`, `android:release`, `android:install`.

Klucze do podpisywania są w `android/keystore/`. Klucz debug ma standardowe hasło `android`. Hasła do
klucza release nie ma w repozytorium: skrypt bierze je ze zmiennej `PTAKI_KEYSTORE_PASSWORD` albo
z pliku `android/keystore.properties` (`password=...`), którego git nie śledzi.
Odcisk SHA-256 klucza release wypisuje `node scripts/key_fingerprint.mjs`.

### Wydanie do testów w Google Play

`.github/workflows/android.yml` po wypchnięciu tagu `vX.Y.Z` buduje podpisane AAB i wysyła je do testów
wewnętrznych razem z opisem zmian. Kolejność:

1. dopisz na górze `CHANGELOG.md` sekcję `## 1.1.0` (najwyżej 500 znaków) i sprawdź ją: `node scripts/release_notes.mjs`;
2. zrób commit, a potem `git tag v1.1.0 && git push origin main v1.1.0`.

Nazwa wersji pochodzi z tagu, a `versionCode` to 100 + numer uruchomienia workflow. Uruchomienie ręczne
(Actions → Run workflow) tylko buduje i zostawia pliki do pobrania.

Ustawienia w Settings → Secrets and variables → Actions:

| Nazwa | Rodzaj | Wartość |
|---|---|---|
| `PTAKI_KEYSTORE_PASSWORD` | secret | hasło do klucza release |
| `PLAY_SERVICE_ACCOUNT_JSON` | secret | cały plik JSON klucza konta usługi z Google Cloud |
| `PLAY_TRACK` | variable, opcjonalna | `internal` (domyślnie) albo `alpha` (testy zamknięte) |
| `PLAY_RELEASE_STATUS` | variable, opcjonalna | `completed` (domyślnie) albo `draft` |

Pierwsze AAB trzeba wysłać ręcznie w Play Console. Dopóki aplikacja ma tam stan „Wersja robocza”,
Google przyjmuje z API tylko wydania `draft`.

Test zamknięty (12 testerów przez 14 dni) krok po kroku: [store/test-zamkniety.md](store/test-zamkniety.md).

Różnice w aplikacji (`js/app.js`, `NATIVE`):

- czytanie na głos przez wtyczkę `@capacitor-community/text-to-speech` (WebView Androida nie ma
  `speechSynthesis`);
- postępy dziecka mają kopię w `@capacitor/preferences`, bo iOS potrafi wyczyścić `localStorage`;
- „Wydrukuj kartę” zamienia się w „Wyślij listę” (`@capacitor/share`), bo WebView nie drukuje;
- nie ma service workera ani strony „Bez zasięgu”;
- linki na zewnątrz (np. do Wikimedia Commons) są za bramką dla rodzica (proste mnożenie), czego
  wymagają App Store (kategoria Kids) i Google Play (Families);
- na iOS dźwięk gra także przy wyciszonym dzwonku (`AVAudioSession` w `AppDelegate.swift`).

## Zrzuty ekranu i grafiki do sklepów

`tools/screenshots/ios.sh` i `android.sh` dokładają do kopii aplikacji w projekcie natywnym
przykładowe postępy (`seed.js`) i przejście przez 7 ekranów (`tour.js`), robią zrzuty z ustawionym
paskiem stanu (9:41, pełna bateria) i na koniec przywracają czystą kopię (`npm run sync`).

```bash
tools/screenshots/ios.sh <UDID iPhone 17 Pro Max> /tmp/zrzuty/iphone      # 1320 × 2868
tools/screenshots/ios.sh <UDID iPad Pro 13"> /tmp/zrzuty/ipad              # 2064 × 2752
tools/screenshots/android.sh emulator-5554 /tmp/zrzuty/android-phone       # telefon, proporcje ≤ 2:1
tools/screenshots/android.sh emulator-5556 /tmp/zrzuty/android-tablet      # tablet
.venv/bin/python tools/make_store_graphics.py --font Nunito.ttf --shots /tmp/zrzuty
```

UDID symulatorów: `xcrun simctl list devices`. Google Play nie przyjmuje zrzutów o proporcjach
ponad 2:1, a współczesne telefony (np. Pixel 10 Pro) są wyższe – do zrzutów z telefonu potrzebny jest
emulator 1080 × 2160 (w Android Studio: Device Manager → nowe urządzenie o tej rozdzielczości).
Emulator nie może mieć blokady ekranu. Krój Nunito (SIL OFL) do napisów na grafice promocyjnej:
https://github.com/google/fonts/tree/main/ofl/nunito.

## Licencje

Zdjęcia i nagrania pochodzą z [Wikimedia Commons](https://commons.wikimedia.org) (część nagrań z
[xeno-canto](https://xeno-canto.org)) i są na licencjach CC lub w domenie publicznej. Autor i licencja
każdego pliku są na stronie „Autorzy zdjęć i nagrań” oraz pod zdjęciem w karcie gatunku. Nagrania
zostały skrócone, a zdjęcia pomniejszone. Pliki na licencjach „ND” są pomijane.
