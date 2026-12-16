# Math Cram

A step-by-step precalculus trainer for the Units 0–4 final. Every topic goes:
**watch one, do one together, do one alone.** Problems you miss come back later with new numbers.

Plain HTML, CSS and JavaScript. No internet, accounts, installs or build step.

## Play from a link

Repo **Settings**, then **Pages**, then **"Deploy from a branch"**, then **`main`** and **`/ (root)`**, then **Save**.
After a minute or two it is at `https://YOUR-USERNAME.github.io/Math-cram/`.
On a free GitHub account the repo must be public.

## Play from a download

**Code**, then **Download ZIP**, unzip the folder, and double-click `index.html`.
It will not work without unzipping.

## What's inside

- **25 topics in 5 zones**, in study order (safest points first). Every topic is open from the start.
- **Watch it** — the worked example, one step at a time, with highlights and graphs.
- **Do it together** — a new problem; you answer each step. Hints build up: a hint, then the matching worked step, then the answer.
- **Solo** — one full problem, no hints. Miss it and the app walks the same problem with you to find the exact step that slipped.
- **I already know this** — test out with one cold problem.
- **Mix-ins** — two quick review problems from earlier topics after each topic you finish.
- **Practice Final** — 20 problems weighted by zone (an estimate based on packet pages), saved if you refresh.
- **Fix My Weak Spots** — endless problems from the topics you miss most.
- **Formula Sheet** — every key rule on one printable page.
- **Progress code** — Settings → Copy my code, then paste it on another computer.
- On-screen number pad, keyboard (Enter to submit, 1–4 for choices) and a calculator (`−2^2 = −4`, `(−2)^2 = 4`).
- Chill mode turns off shaking, confetti and rainbow mode. It starts on if your computer asks for reduced motion.

## Files

```
index.html          the page
style.css           all styling
js/topics.js        topic data (worked examples) plus highlights and example graphs
js/generators.js    one random problem maker per topic
js/mathkit.js       answer checking, fractions, calculator, math formatting
js/logic.js         XP, ranks, miss memory, scheduling, saves, progress codes
js/graph.js         SVG graphs
js/fx.js            sound, confetti, shake, popups
js/app.js           screens and input
tests/run.js        math tests: node tests/run.js
```

## Tests

```
node tests/run.js          # everything, 500 seeds per topic
node tests/run.js 2.6      # one topic
SEEDS=50 node tests/run.js # quicker run
```

For every topic and 500 seeds the tests check that each answer is finite and accepted by the app's own
checker, re-derive the answer a second way (plug zeros back in, evaluate at x = 1,000,000, test near a hole,
build sequences with a loop, compound interest with a loop, and so on), make sure each choice list has the
answer exactly once with no equivalent options, and scan all text for `NaN`, `undefined` and messy signs.
They also test the worked examples, the answer parser, the calculator, scheduling, and progress codes.
