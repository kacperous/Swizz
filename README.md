# 🎁 Swizz – prezent urodzinowy

Mobilna strona-zagadka (Astro + three.js): 7 zagadek z tropami → anagram **SYCYLIA** (podpucha 🇮🇹) → kod z prezentu → animacja lotu 3D „do Palermo”, która nad Alpami zawraca do **Zurychu** → bilet z odliczaniem i dodawaniem do kalendarza.

## Edycja
Wszystko w `src/data/trip.ts`: pytania, tropy, hasło-podpucha (`SECRET_WORD` – liczba liter = liczba pytań), fałszywy cel lotu (`FAKE`), **kod z karteczki** (`GIFT_CODE`, domyślnie `1504`), podpis.

## Lokalnie
```bash
npm install
npm run dev        # http://localhost:4321/Swizz/
```
Przydatne parametry URL:
- `?reset` – czyści postęp (strona pamięta, na którym etapie jesteś)
- `?skip=flight` / `?skip=ticket` / `?skip=code` – skok do etapu (do testów)

## Deploy (GitHub Pages)
Automatyczny: każdy push na `main` uruchamia workflow `Deploy to GitHub Pages`, który buduje stronę
i wrzuca wynik na gałąź `gh-pages` (Settings → Pages → Source: *Deploy from a branch* → `gh-pages` / root).
Strona: `https://kacperous.github.io/Swizz/`.

Kod QR: `qr/qr.png` (`npm run qr -- <url>` żeby wygenerować dla innego adresu).

## Prywatność
Strona jest publiczna, więc **nie zawiera** kodu rezerwacji, numeru biletu ani nazwiska –
z tymi danymi każdy mógłby zarządzać rezerwacją. Potwierdzenie pokazuje tylko loty i godziny.
