# Ouriços em Budapeste 🦔🇭🇺

A small Budapest-themed game jam starring two hedgehogs (ouriços cacheiros).
Plain HTML, CSS and JavaScript: no build step, no dependencies. Made for phones (tested at iPhone Pro Max size) and desktop.

| Game | Folder | What it is |
|---|---|---|
| Personalizar | `personalizar/` | Customize both hedgehogs: name, spine and face colour, eyes, bow / beanie / flower / crown, glasses, skirt, scarf or bow tie. Opens automatically on the first visit. |
| Corrida para o Barco | `corrida/` | Side-scrolling runner on New Year's Eve: Liszt Ferenc airport → Heroes' Square → Christmas market → Chain Bridge → Danube bank, then onto the boat for the midnight fireworks. Jump, double jump, roll under things, collect kürtőskalács, catch tram 2. |
| Banca de Lángos | `langos/` | Cooking game at the Christmas market: fry the dough in the golden zone, add toppings in the order on the ticket, serve before patience runs out. 8 customers a day. |
| Quiz de Budapeste | `quiz/` | 10 random questions from `quiz/questions.js` (36 in the bank), 20 s each, with a fun fact after each answer. |

## Structure

```
index.html              hub (game list is at the bottom of the file)
assets/js/jam.js        shared: sound effects (Web Audio), confetti, toast, storage, page transitions
assets/js/hedgehog.js   ← the hedgehog drawing (SVG) and its options; used by every game
assets/css/theme.css    shared look
personalizar/  corrida/  langos/  quiz/
```

To add a game: make a folder with an `index.html` (copy `quiz/` as a starting point) and add it to the `GAMES` list in `index.html`.

## Running locally

```bash
python3 tools/serve.py 8771
```

Then open http://localhost:8771. `corrida/?debug` exposes `window.__race` (autopilot, jump ahead) for testing.

## Publishing

`.github/workflows/deploy.yml` publishes the repository root to GitHub Pages on every push to `main`.
