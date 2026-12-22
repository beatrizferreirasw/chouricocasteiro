# Ouriços em Budapeste 🦔🇭🇺

A small Budapest-themed game jam starring two hedgehogs (ouriços cacheiros).
Plain HTML, CSS and JavaScript: no build step. The only library is three.js. Made for phones (tested at iPhone Pro Max size) and desktop.
Every page is in Portuguese and English (EN/PT button in the top bar; the choice is remembered). The hedgehogs are 3D models built in code (`assets/js/hedgehog3d.js`); three.js 0.170 is loaded from the jsDelivr CDN, so the games need an internet connection.

| Game | Folder | What it is |
|---|---|---|
| Corrida para o Barco | `corrida/` | 3D platformer (three.js, camera behind) on New Year's Eve, 23:50 to midnight: Liszt Ferenc airport → Heroes' Square → Christmas market → Chain Bridge → Danube bank, then onto the boat for the countdown and fireworks. Arrows/WASD + Space, or joystick + jump button on phones. |
| Fala Húngaro! | `magyar/` | Travel Hungarian: flashcards with pronunciation hints and 🔊 (the browser's Hungarian voice), then a 10-question game. Thank you, you're welcome, Happy New Year, ordering a lángos or a kürtőskalács… |
| Banca de Lángos | `langos/` | Cooking game at the Christmas market: fry the dough in the golden zone, add toppings in the order on the ticket, serve before patience runs out. 8 customers a day. |
| Quiz de Budapeste | `quiz/` | 10 random questions from `quiz/questions.js` (36 in the bank), 20 s each, with a fun fact after each answer. |

## Structure

```
index.html              hub (game list is at the bottom of the file)
assets/js/jam.js        shared: sound effects (Web Audio), confetti, toast, storage, page transitions
assets/js/i18n.js       Portuguese / English text
assets/js/hedgehog3d.js the two hedgehogs as three.js models, with their poses
assets/js/hedgehog.js   pictures of those models for the hub, quiz, lángos and Hungarian pages
assets/art/             the watercolour paintings
assets/css/theme.css    shared look
corrida/  magyar/  langos/  quiz/
```

To add a game: make a folder with an `index.html` (copy `quiz/` as a starting point) and add it to the `GAMES` list in `index.html`.

## Running locally

```bash
python3 tools/serve.py 8771
```

Then open http://localhost:8771. `corrida/?debug` exposes `window.__race` (`info()`, `warp(distance)`, the inputs); `tools/bot.js` uses it to play the whole course and report whether it can be finished.

## Publishing

`.github/workflows/deploy.yml` publishes the repository root to GitHub Pages on every push to `main`.
