# Ouriços em Budapeste 🦔🇭🇺

A small Budapest-themed game jam starring two hedgehogs (ouriços cacheiros).
Plain HTML, CSS and JavaScript: no build step, no dependencies. Made for phones (tested at iPhone Pro Max size) and desktop.
Every page is in Portuguese and English (EN/PT button in the top bar; the choice is remembered). The hedgehogs are the watercolour painting in `assets/art/hedgehog.jpg`, cut out from the paper background in the browser.

| Game | Folder | What it is |
|---|---|---|
| Personalizar | `personalizar/` | Customize both hedgehogs: name, fur colour, bow / beanie / flower / crown, glasses, skirt, scarf or bow tie. Opens automatically on the first visit. |
| Corrida para o Barco | `corrida/` | Tile platformer on New Year's Eve, 23:50 to midnight: Liszt Ferenc airport → Heroes' Square → Christmas market → Chain Bridge → Danube bank, then onto the boat for the countdown and fireworks. Stomp pigeons and snowballs, head-bump gift boxes (kürtőskalács, or a lángos for an extra heart), jump the gaps over the Danube. |
| Fala Húngaro! | `magyar/` | Travel Hungarian: flashcards with pronunciation hints and 🔊 (the browser's Hungarian voice), then a 10-question game. Thank you, you're welcome, Happy New Year, ordering a lángos or a kürtőskalács… |
| Banca de Lángos | `langos/` | Cooking game at the Christmas market: fry the dough in the golden zone, add toppings in the order on the ticket, serve before patience runs out. 8 customers a day. |
| Quiz de Budapeste | `quiz/` | 10 random questions from `quiz/questions.js` (36 in the bank), 20 s each, with a fun fact after each answer. |

## Structure

```
index.html              hub (game list is at the bottom of the file)
assets/js/jam.js        shared: sound effects (Web Audio), confetti, toast, storage, page transitions
assets/js/i18n.js       Portuguese / English text
assets/js/hedgehog.js   ← the hedgehogs (watercolour + outfit overlay) and their options; used by every game
assets/art/             the watercolour paintings
assets/css/theme.css    shared look
personalizar/  corrida/  magyar/  langos/  quiz/
```

To add a game: make a folder with an `index.html` (copy `quiz/` as a starting point) and add it to the `GAMES` list in `index.html`.

## Running locally

```bash
python3 tools/serve.py 8771
```

Then open http://localhost:8771. `corrida/?debug` exposes `window.__race` (`info()`, `warp(column)`, the input keys) for testing.

## Publishing

`.github/workflows/deploy.yml` publishes the repository root to GitHub Pages on every push to `main`.
