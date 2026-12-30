# Test zamknięty w Google Play – krok po kroku

Nowe konto osobiste może wystąpić o publikację dopiero po teście zamkniętym: **co najmniej 12 testerów,
zapisanych nieprzerwanie przez 14 dni**. Kto wypisze się i wróci, zaczyna liczyć od nowa, więc zaproś
15–20 osób. Zasady: https://support.google.com/googleplay/android-developer/answer/14151465

Test wewnętrzny (ścieżka `internal`) nie liczy się do tego wymagania.

## Zanim zaczniesz

- [ ] działające konto dewelopera z potwierdzoną tożsamością i urządzeniem z Androidem
- [ ] publiczny e-mail kontaktowy
- [ ] ostateczna decyzja o kluczu przesyłania (po pierwszym wgraniu AAB zmiana wymaga wniosku do Google)
- [ ] adresy kont Google testerów (osoby dorosłe, telefon lub tablet z Androidem 8.0+)

## Play Console

1. **Utwórz aplikację**: nazwa „Mały Przyrodnik Pomorza”, język polski (pl-PL), aplikacja, bezpłatna.
2. **Zawartość aplikacji** (formularze): odpowiedzi w [formularze.md](formularze.md).
3. **Informacje o aplikacji**: teksty z [opis.md](opis.md), grafiki z `store/graphics/`,
   zrzuty z `store/screenshots/android-phone/` i `android-tablet/`.
4. **Testowanie → Test zamknięty → Alpha**: kraj Polska (i inne, w których są testerzy), lista e-maili
   testerów, adres do przesyłania opinii.
5. **Utwórz wersję**: zostaw podpisywanie przez Google Play i wgraj AAB:

   ```bash
   node scripts/build.mjs android --release
   # android/app/build/outputs/bundle/release/app-release.aab
   ```

   „Co nowego”: tekst z `node scripts/release_notes.mjs`.
6. Wyślij wersję do sprawdzenia. Po zatwierdzeniu roześlij testerom link z karty „Testerzy”.

## Kolejne wersje w trakcie testu

Pierwsze AAB ma `versionCode` 1, a GitHub Actions nadaje numery od 101, więc się nie zderzą.
Żeby tag `vX.Y.Z` trafiał do testu zamkniętego, ustaw w GitHubie zmienną `PLAY_TRACK` = `alpha`
oraz oba sekrety z tabeli w [README](../README.md#wydanie-do-testów-w-google-play). Nowa wersja nie
przerywa liczenia 14 dni.

## Wiadomość do testerów

```
Cześć! Przygotowuję aplikację dla dzieci „Mały Przyrodnik Pomorza”: atlas ptaków, zwierząt i drzew, quiz i memory. Zanim Google pozwoli ją opublikować, co najmniej 12 osób musi ją testować przez 14 dni. Pomożesz?

1. Podaj mi adres konta Google, którego używasz w Sklepie Play na telefonie lub tablecie z Androidem.
2. Gdy dostaniesz link, otwórz go na tym koncie, kliknij „Zostań testerem” i zainstaluj aplikację ze Sklepu Play.
3. Przez co najmniej 14 dni nie wypisuj się z testu i nie odinstalowuj aplikacji. Zajrzyj do niej kilka razy, najlepiej z dzieckiem.
4. Napisz mi, co nie działa, co jest niejasne i co się podobało.

Aplikacja jest bezpłatna, bez reklam, i nie zbiera żadnych danych.
```

Prośba o opinię, np. po tygodniu:

```
Jak idzie testowanie Małego Przyrodnika? Wystarczą dwa, trzy zdania:
- jaki masz telefon lub tablet i czy wszystko działa (zdjęcia, głosy ptaków, czytanie na głos)?
- w jakim wieku jest dziecko, na którym poziomie gra i co je wciągnęło, a co znudziło?
- czy coś było niejasne albo za trudne?
```

## Dziennik testu

Po 14 dniach Google pyta, jak znaleziono testerów, jak korzystali z aplikacji, co zgłosili i co dzięki temu
zmieniono. Zapisuj to na bieżąco (bez nazwisk i adresów, bo repozytorium jest publiczne).

| Data | Zgłoszenie | Co zmieniono | Wersja |
|---|---|---|---|
| | | | |

- Start (12. zapisany tester):
- Najwcześniejszy wniosek o dostęp do wersji produkcyjnej (start + 14 dni):
