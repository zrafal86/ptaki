# Odpowiedzi do formularzy w sklepach

Stan aplikacji, na którym opierają się odpowiedzi (sprawdź ponownie, jeśli coś się zmieni):
brak kont, reklam, analityki, zakupów i zewnętrznych SDK; postępy tylko na urządzeniu
(`localStorage` i `@capacitor/preferences`); żadnych żądań sieciowych w aplikacji; linki na zewnątrz
za bramką dla rodzica (`js/gate.js`); uprawnienia Androida: tylko `INTERNET` (domyślne w Capacitorze).

## Google Play Console

| Sekcja | Odpowiedź |
|---|---|
| Kategoria aplikacji | Edukacja |
| Tagi | Edukacja, Przyroda (wybierz z listy najbliższe) |
| Reklamy | Nie, aplikacja nie zawiera reklam |
| Dostęp do aplikacji | Wszystkie funkcje dostępne bez ograniczeń |
| Grupa docelowa | 5 i mniej, 6–8, 9–12 (poziom „Maluch” jest dla dzieci, które nie czytają). Wybór grup poniżej 13 lat oznacza zasady programu **Families** |
| Czy aplikacja może przypadkowo przyciągać dzieci | Nie dotyczy (aplikacja jest skierowana do dzieci) |
| Bezpieczeństwo danych | „Czy aplikacja zbiera lub udostępnia któryś z wymaganych typów danych?” → **Nie**. Pozostałe pytania znikają |
| Usuwanie konta | Nie dotyczy (brak kont) |
| Klasyfikacja treści (IARC) | Kategoria: Materiały referencyjne, wiadomości lub edukacja. Na wszystkie pytania (przemoc, strach, wulgaryzmy, hazard, interakcje użytkowników, udostępnianie lokalizacji, zakupy) → **Nie**. Oczekiwany wynik: PEGI 3 / Everyone |
| Aplikacja rządowa, finansowa, zdrowotna | Nie |
| Polityka prywatności | https://zrafal86.github.io/ptaki/privacy.html |
| Dane kontaktowe | **e-mail wymagany i publiczny** – do ustalenia |

Grafiki wymagane w Google Play (jeszcze do przygotowania):

- ikona 512 × 512 PNG (można pomniejszyć `resources/icon-only.png`),
- grafika promocyjna 1024 × 500,
- 2–8 zrzutów ekranu z telefonu; zrzuty z tabletu 7" i 10" są potrzebne, żeby aplikacja była polecana na tabletach.

Nowe konto osobiste: przed publikacją dla wszystkich **zamknięty test z co najmniej 12 testerami przez 14 dni**.

## App Store Connect

| Sekcja | Odpowiedź |
|---|---|
| Kategoria główna | Edukacja |
| Kategoria Kids | Tak, przedział **6–8** (proponowany; dostępne: do 5, 6–8, 9–11). Wymaga bramki dla rodzica przed linkami (jest) i braku analityki oraz reklam (spełnione) |
| Klasyfikacja wiekowa | Wszystkie pytania kwestionariusza → Brak / Nie. Oczekiwany wynik: 4+ |
| Prywatność aplikacji (App Privacy) | **Data Not Collected** („Nie zbieramy danych”) |
| Szyfrowanie (eksport) | Aplikacja nie używa szyfrowania poza systemowym – w `Info.plist` ustawione `ITSAppUsesNonExemptEncryption = NO` |
| Adres wsparcia | https://github.com/zrafal86/ptaki/issues |
| Adres marketingowy | https://zrafal86.github.io/ptaki/ |
| Polityka prywatności | https://zrafal86.github.io/ptaki/privacy.html |
| Prawa autorskie | „2026 …” – imię i nazwisko albo nazwa do ustalenia |

Zrzuty ekranu wymagane w App Store (jeszcze do przygotowania):

- iPhone 6,9" (1320 × 2868), 1–10 sztuk,
- iPad 13" (2064 × 2752), 1–10 sztuk – wymagane, bo aplikacja działa też na iPadzie.

### Uwagi dla recenzenta (App Review Information → Notes)

```
The app is in Polish and teaches children to recognise birds, forest animals and trees of West Pomerania (Poland).

- No account or sign-in is needed; all features are available immediately.
- The app works fully offline: all photos and sound recordings are bundled. It makes no network requests and contains no ads, analytics, tracking or in-app purchases. No data is collected; progress is stored only on the device.
- External links (photo and sound sources on Wikimedia Commons, shown to satisfy Creative Commons attribution) are behind a parental gate: a multiplication question (e.g. "7 × 8") must be answered before the link opens.
- Photos and recordings come from Wikimedia Commons (including xeno-canto recordings) under Creative Commons licences or public domain; every author and licence is listed in the app under "Autorzy zdjęć i nagrań" (footer).
- "Wyślij listę" (Share list) on the "Wyprawa" tab opens the system share sheet with a plain-text checklist of species.
```
