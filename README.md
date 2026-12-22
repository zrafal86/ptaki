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
data/overrides.json                       ręczne poprawki wyboru zdjęć
assets/img, assets/audio                  zdjęcia (800 px) i nagrania (MP3, 30 s)
tools/fetch_media.py                      pobieranie z Wikimedia Commons
tools/build_data.py                       składanie js/data.js
tools/contact_sheet.py                    plansze kontrolne do przeglądu zdjęć
```

## Aktualizacja mediów

```bash
python3 -m venv .venv && .venv/bin/pip install pillow   # potrzebny też ffmpeg
WIKI_CONTACT="https://twoja-strona" .venv/bin/python tools/fetch_media.py   # dociąga brakujące
.venv/bin/python tools/build_data.py
```

Bez `WIKI_CONTACT` skrypt mieści się w limicie Wikimedia dla anonimowych klientów (10 zapytań/min),
więc jest wolny. Z adresem kontaktowym w User-Agencie limit rośnie do 200 zapytań/min.
Złe zdjęcie podmieniasz w `data/overrides.json`, np. `{"kos.flight": "File:Inny plik.jpg"}`
(propozycje są w `data/media.json` → `_alts`), a `null` usuwa zdjęcie.

## Licencje

Zdjęcia i nagrania pochodzą z [Wikimedia Commons](https://commons.wikimedia.org) (część nagrań z
[xeno-canto](https://xeno-canto.org)) i są na licencjach CC lub w domenie publicznej. Autor i licencja
każdego pliku są na stronie „Autorzy zdjęć i nagrań” oraz pod zdjęciem w karcie gatunku. Nagrania
zostały skrócone, a zdjęcia pomniejszone. Pliki na licencjach „ND” są pomijane.
