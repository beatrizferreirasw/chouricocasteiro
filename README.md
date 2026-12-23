# Ouriços em Budapeste 🦔🇭🇺

A small Budapest-themed game jam starring two hedgehogs (ouriços cacheiros).
Plain HTML, CSS and JavaScript: no build step. The only library is three.js. Made for phones (tested at iPhone Pro Max size) and desktop.
Every page is in Portuguese and English (EN/PT button in the top bar; the choice is remembered). The round button next to the sound button picks the player's character (Chouriço or Casteiro); the choice is remembered on the device, leads in every game, and the games stand still while its window is open. The hedgehogs, the props, the city and the food are modelled and rendered in Blender by the scripts in `tools/` (see below); three.js 0.170 is loaded from the jsDelivr CDN, so the games need an internet connection.

| Game | Folder | What it is |
|---|---|---|
| Corrida para o Barco | `corrida/` | side-scrolling platformer drawn in 3D (three.js) on New Year's Eve, 23:50 to midnight: Liszt Ferenc airport → Heroes' Square → Christmas market → Chain Bridge → Danube bank, then onto the boat for the countdown and fireworks. Arrows/AD + Space, or arrow buttons + jump button on phones. |
| Banca de Lángos | `langos/` | Cooking game at the Christmas market: fry the dough in the golden zone, add toppings in the order on the ticket, serve before patience runs out. 8 customers a day. |
| Guerra de Bolas de Neve | `neve/` | 3D (three.js), two players on one screen: the phone lies between them (tall screen, seen from above) or they sit side by side (wide screen). Drag and let go to throw, tap to walk; trees and snowmen give cover until they fall. Best of 3 rounds of 60 s, next hit wins on a tie. Keyboard: WASD + Space against arrows + Enter. |
| Zoo Café | `zoocafe/` | Inspired by the real Zoo Café: seven animals peek out of baskets, cups and sofas; tap the one a guest asks for (in Hungarian) and it goes to their table. 75 seconds, streaks, cake thieves, a chameleon that blends in. |
| Banhos Széchenyi | `szechenyi/` | 3D (three.js): 90 seconds on swim rings in the outdoor thermal pool. Bubbles keep the hedgehogs warm and chain into a multiplier; ice and snowballs cool them; the chess players are obstacles. Drag, mouse or arrows. |
| Fala Húngaro! | `magyar/` | Travel Hungarian: flashcards with pronunciation hints and 🔊 (the browser's Hungarian voice), then a 10-question game. Thank you, you're welcome, Happy New Year, ordering a lángos or a kürtőskalács… |
| Quiz de Budapeste | `quiz/` | 10 random questions from `quiz/questions.js` (36 in the bank), 20 s each, with a fun fact after each answer. |

## Structure

```
index.html              hub (game list is at the bottom of the file)
assets/js/jam.js        shared: sound effects (Web Audio), confetti, toast, storage, page transitions
assets/js/i18n.js       Portuguese / English text
assets/js/hedgehog3d.js the two hedgehogs as three.js models, with their poses (Chouriço: pink polka-dot bow, lashes, gold necklace; Casteiro: red bow tie)
assets/js/account.js    the account button in the top bar: play as Chouriço or Casteiro
assets/js/gfx.js        shared look of the 3D games: glow, reflections, textures, automatic quality drop
assets/js/hedgehog.js   pictures of those models for the hub, quiz, lángos and Hungarian pages
assets/art/             the site icon
assets/css/theme.css    shared look
corrida/  neve/  magyar/  langos/  quiz/  szechenyi/  zoocafe/
```

To add a game: make a folder with an `index.html` (copy `quiz/` as a starting point) and add it to the `GAMES` list in `index.html`.

## Running locally

```bash
python3 tools/serve.py 8771
```

Then open http://localhost:8771. `corrida/?debug` exposes `window.__race` (`info()`, `warp(distance)`, the inputs); `tools/bot.js` uses it to play the whole course and report whether it can be finished. After changing the course, also run `tools/reach.js`: `__reach()` lists gift boxes and cakes no jump can get, and `__gifts()` (after starting a race) opens every box with the real physics and says how many clumsy attempts it took. `szechenyi/?debug` and `tools/bath-bot.js` do the same for the baths. `zoocafe/?debug` exposes `window.__zoo`. `neve/?debug` and `tools/snow-bot.js` play a snowball match with both sides.

## Publishing

`.github/workflows/deploy.yml` publishes the repository root to GitHub Pages on every push to `main`.

### Graphics (Blender)

All the art is made by scripts, so it can be changed and rendered again (needs Blender 5.3: `brew install --cask blender`). Each one writes to a folder of your choice; copy the results into `assets/`.

| Script | Makes | Goes to |
| --- | --- | --- |
| `tools/hedgehogs.py` | the two hedgehogs: 3D models and pictures | `assets/models/`, `assets/img/hedgehog/` |
| `tools/props.py` | pigeons, snowballs, snowmen, trees, statues, lamps, bears… (`props.bin`) | `assets/models/` |
| `tools/art.py` | house fronts, Parliament, Buda Castle, night panorama | `assets/img/city/` |
| `tools/tickets.py` | the two boarding passes (SVG, photographed with a headless browser), won in the race and kept in the home page collection (`assets/js/tickets.js`) | `assets/img/tickets/` |
| `tools/pets.py` | the animals of the Zoo Café | `assets/img/zoocafe/` |
| `tools/cafe.py` | the café room and the guests' table; prints the hiding places for `zoocafe.js` | `assets/img/zoocafe/` |
| `tools/food.py` | dough, toppings, pot, plate and the lángos stall | `assets/img/langos/` |

Example: `blender -b --factory-startup -P tools/food.py -- /tmp/out toppings`

After changing any script, stylesheet, picture or model, replace the `?v=20261223g` number in all the pages (and in the imports of `corrida/race.js` and `szechenyi/baths.js`, and the pictures named in `assets/css/theme.css`, `langos/langos.css`, `zoocafe/zoocafe.css` and `index.html`), so returning visitors do not mix old and new files.
