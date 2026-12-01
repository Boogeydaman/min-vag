# Min väg

En lugn app för varje dag: lugn, riktning och ett bättre liv. Byggd på stoicismen, taoismen, Jim Carrey, Charles Bukowski och George Carlin.

**Android-appen:** https://github.com/Boogeydaman/min-vag/releases/download/apk/min-vag.apk
Öppna länken på telefonen, ladda ner filen och tryck på den för att installera (första gången kan telefonen fråga om du tillåter installation från webbläsaren). Nya versioner installeras ovanpå den gamla, och din data ligger kvar.

**Webbversionen:** https://boogeydaman.github.io/min-vag/ (kan installeras via Chrome → ⋮ → Installera app, och fungerar offline).

Varje push till `main` bygger en ny APK och publicerar webbversionen automatiskt.

## Vad finns i appen
- **Idag** – morgonvalet kärlek eller rädsla, vad du kan påverka och vad du släpper, dagens visdom (roterar, favoriter dyker upp oftare), dagens dygd, kvällsgenomgång och snabbval.
- **Verktyg** – 14 steg-för-steg-övningar (Kontrollcirkeln, Vänd hindret, Ompröva tolkningen, Oro-sorteraren, Rädslan som bränsle, Ilskan, Sluta tvinga, Mina gränser, Fågelperspektivet, Iakttagarens anteckningsbok, Ärlighetsstunden, Vem är jag när ingen tittar?, Min riktning, De fyra dygderna) plus Reset.
- **Reset-knappen** – alltid nära. ”Du är alltid i början.”, tre andetag (4 s in, 6 s ut), kärlek eller rädsla.
- **Dagbok** – allt sparas automatiskt. Sök, filter (typ, verktyg, humör, tagg, datum), tillbakablick en månad och ett år bakåt, slumpade reflektionsfrågor.
- **Bibliotek** – alla 49 lärdomar med kärna, förklaring, övning och fråga. Filter på tema och källa, favoriter, egna kort.
- **Jag** – min riktning (med historik), värderingar, mild statistik, inställningar, export/import, PIN-lås, Om appen och Om du mår riktigt dåligt.

## Din data
Allt stannar på enheten (IndexedDB). Inget konto, ingen server, ingen spårning. Gör backup under **Jag → Inställningar → Exportera backup**.

## Lägga till eget innehåll
Innehållet ligger i vanliga JSON-filer:
- `src/content/lessons.json` – lärdomarna i biblioteket
- `src/content/tools.json` – verktygen och deras steg (`text`, `scale`, `choice`, `info`, `breath`, `kontroll`, `zoom`, `mood`; `visaOm` visar ett steg bara för ett visst svar)
- `src/content/texts.json` – reflektionsfrågor, mikrotexter, kvällsavslut, ord för stöd och sömn, förslag på värderingar

Ändra, pusha till `main`, och en ny version byggs.

## För utveckling
```bash
npm install
npm run dev      # http://localhost:5180
npm test         # tester för innehåll och logik
npm run build    # PWA i dist/
npm run icons    # ritar om ikonerna (webb + Android)
```

Engångssteg för signerad APK: `bash scripts/skapa-signeringsnyckel.sh` (skapar nyckeln, sparar en kopia i `~/min-vag-signering` och lägger den som GitHub-hemlighet).

## Teknik
React + TypeScript + Vite, Dexie (IndexedDB), vite-plugin-pwa för webbversionen och Capacitor 7 för Android (lokala påminnelser, dela/spara filer, bakåtknappen).

Min väg är inte vård. Vid akut fara: ring 112. Mind Självmordslinjen: 90101. 1177 Vårdguiden: 1177.
