# PRD: Math Cram

**Repo:** `Math-cram`
**Branch:** commit and push directly to `main`
**Owner:** Kayden
**Course:** Precalculus final, Units 0 to 4

## 0. Instructions for Claude Code

1. Build the whole app from this document without stopping for approval. The checkpoints in section 12 are for checking your own work. Do not wait for the user at any of them.
2. The final is **tomorrow**. The user is watching math videos for about 2 hours while you build, then will use the app for about 3 hours. Aim to be finished inside those 2 hours. Push at every checkpoint so `main` always holds a working app.
3. Work directly on `main` with no pull request. If you cannot push to `main`, push to the branch you have and say so in your first line to the user.
4. **Correct math comes before everything else.** A wrong answer key is worse than a missing feature. If a problem generator cannot pass its tests, leave it out, use the fixed example for that topic, and tell the user.
5. If the same thing fails twice, stop retrying it. Use a simpler approach, or report it.
6. Do not ask about anything this document already answers. For small gaps, pick the simplest option and list it at the end.
7. When done, reply with: what works, what does not, what you could not test, and the steps in section 13.

## 1. What this is

A step-by-step math trainer for someone who learns from **example problems broken into tiny, plain steps**. It has the same loud arcade reward style as the user's vocab game, Dopamine Vocab.

Each topic goes: **watch one, do one together, do one alone.** Problems the user misses come back later with new numbers.

**Success looks like this:** someone who barely knows a topic opens it and, about 6 minutes later, solves a full problem of that type with no help.

## 2. Hard technical rules

- Plain HTML, CSS and JavaScript. No frameworks, build step, npm install, API keys, accounts, backend or analytics.
- **No network requests at all.** No CDN links, web fonts, math libraries, image files or sound files.
- Must work both by double-clicking `index.html` (`file://`) and on GitHub Pages in a subfolder.
- Because of `file://`: ordinary `<script src>` tags and relative paths only. **No ES modules, `fetch` or service workers.**
- Never use `eval` or `new Function` on anything the user types.
- Target: current Chrome and Edge on a laptop, good at 1366x768. Must remain usable on a phone.

### Files

```
index.html
style.css
js/topics.js       topic data from section 11
js/generators.js   random problem makers, one per topic
js/mathkit.js      answer parsing, fractions, calculator, formatting (no DOM)
js/logic.js        scheduling, scoring, saves (no DOM)
js/graph.js        SVG graphs
js/fx.js           sound, confetti, shake, popups
js/app.js          screens and input
tests/run.js       runs with plain `node tests/run.js`
README.md
PRD.md             this file
```

Files without DOM code should attach to a global in the browser and export through `module.exports` when it exists.

## 3. How a topic works

Every topic has the same **step list**. All three stages use it, so the method never changes between them.

### Stage 1: WATCH IT

- Shows the topic's **big idea** in one or two plain sentences, then the worked example from section 11.
- Steps appear **one at a time**. Each one shows: what to do, why, and the result.
- Pressing Next (or Enter) reveals the next step. Earlier steps stay on screen, slightly faded.
- The problem itself stays pinned at the top.
- Highlight the part of the problem each step is talking about where this is practical, such as making the leading coefficients glow.
- Include a graph or small drawing wherever the topic is visual. The user learns better visually.
- Ends with the **Watch out** box, which is the `trap` text.
- If the topic has `extra`, offer it as a second example. For topic 2.6 the extra is **required**, because the main example has no hole.

### Stage 2: DO IT TOGETHER

- A **new problem** of the same type with different numbers.
- The user answers one step at a time, using that step's question.
- Right: the step locks in with rewards and the next step opens.
- Wrong: the answer bounces back with no loss of XP. Help builds up:
  1. First miss: a plain hint about the method, without the answer.
  2. Second miss: the matching step from the worked example, shown side by side.
  3. Third miss: show the answer and the reason, then continue. Count the step as missed.

### Stage 3: SOLO

- Another new problem, shown as one full question with only the final answer boxes. No step prompts and no hints.
- **Right first time:** the topic is complete. Big celebration.
- **Wrong:** show "Let's find where it went wrong". The user goes through that same problem step by step, and the first step they get wrong is marked as the weak step. Then they get a fresh solo problem.
- After 3 failed solos in a row, suggest replaying Stage 1 or coming back later. Never trap the user on a topic.

### Test out

Every topic has an **"I already know this"** button. It gives one solo problem cold. If it is right, the topic is complete. If it is wrong, the topic starts at Stage 1 with no penalty.

### Mix-in

After finishing any topic except the very first, give **2 quick solo problems from earlier completed topics**, with new numbers:

1. Topics with the highest `missWeight` first.
2. Then the least recently seen.
3. Prefer two different topics when possible.

A wrong mix-in answer shows the full step solution and raises that topic's `missWeight`. It does not undo the topic's completion.

### Miss memory

- `missWeight` per topic goes from 0 to 10. A failed solo or mix-in adds 2. A step missed 3 times adds 1. A correct solo or mix-in removes 1.
- Also save a miss count per step, so the app can say "you keep slipping on step 3: flipping the sign".

## 4. Home screen

- 5 zones containing 25 topic tiles, in the study order of section 11. That order puts the safest points first. It is **not** the packet's order.
- **Every topic is open from the start.** Time is short, so nothing is locked. The next recommended topic glows, and a large **KEEP GOING** button starts it.
- Each tile shows its packet number, name, status (new, in progress, complete, needs review) and a priority mark.
- Show rank, XP bar, topics completed out of 25, and minutes studied today.
- Other buttons:
  - **Practice Final** (section 5)
  - **Fix My Weak Spots:** an endless mix of solo problems from the highest `missWeight` topics.
  - **Formula Sheet:** every topic's `formula` on one printable page, grouped by unit.
- Settings: sound and volume, Chill mode, copy/load progress code, reset with an in-page confirmation. Never use `alert`, `confirm` or `prompt`.

## 5. Practice Final

- Always available. 20 solo problems with new numbers:

| Zone | Problems |
|---|---|
| A. Polynomials and rationals | 7 |
| B. Exponentials and sequences | 6 |
| C. Rates of change | 4 |
| D. Function families | 2 |
| E. Prerequisites | 1 |

- Say on the start screen that this mix is an **estimate based on packet pages**, not the teacher's real weighting.
- No hints, no right/wrong feedback and no effects until the end. The user can skip, return and change answers.
- Results: score by zone, every problem with full steps, and a list of the 3 topics to redo first with direct buttons.
- Save the current exam, so a refresh does not lose it.

## 6. Answering

### Input types

| Type | Used for |
|---|---|
| Number | One numeric answer |
| Number set | Several numbers in any order, such as zeros |
| Choice | Expressions, intervals, words. 3 or 4 options, shuffled |

Never make the user type an algebra expression. When the answer is an expression, use choices whose wrong options come from **real mistakes**: wrong sign, rate in place of `1 + rate`, flipped fraction, off by one on the exponent.

Every step needs a direct question, so use the `ask` text.

### Accepting numbers

- Accept integers, decimals, fractions (`1/3`, `-5/6`), leading decimals (`.25`), commas, `$`, spaces, a trailing `%` only when the question asks for a percent, and either kind of minus sign.
- Exact answers accept the fraction or a decimal rounded to at least 3 decimal places.
- Money accepts anything within $0.01 of the exact value. If a user is off because they rounded early, within 0.5%, mark it as "Close! Don't round until the end" and allow another try with no penalty.
- For other long decimals, state the rounding wanted in the question and accept answers within half of the last place.
- If an answer cannot be read, say so. It is not a miss.
- If the user enters the right size with the wrong sign, the hint should say "check your sign".

### Number pad and calculator

- Show an on-screen pad with digits, `-`, `.` and `/`. The keyboard must also work, with Enter to submit.
- Include a pop-out **calculator** with `+ − × ÷ ^ √`, parentheses, `π`, `e` and the previous answer. Write a small parser for it. `-2^2` must give `-4`, and `(-2)^2` must give `4`.
- Mark problems that really need one with a calculator icon.

### Showing math

- Use real superscripts, stacked fractions and `√`. Write a small formatter that turns plain text into HTML. Use `−` for minus signs on screen.
- Clean up signs when displaying: never show `+ −5`, `1x` or `x − −3`.

## 7. Graphs

`graph.js` draws simple SVG graphs: axes, light grid, labelled ticks, curves, points, open and closed dots, dashed asymptotes, shaded intervals.

- Never connect a curve across a vertical asymptote.
- Draw holes as open circles.
- Use graphs at least in: 1.2, 1.3, 1.4 (secant line), 2.1, 2.2, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 4.3, 4.5, 4.8 (scatter and residual plots), and the circle in Unit 0.
- If a question is answered by reading a graph, its key points must fall on grid lines.
- Where it helps, animate: the frown and smile in 1.3, sliding and flipping in 3.2, and the curve flattening onto its asymptote in 2.5 and 4.5.

## 8. Voice: how explanations sound

Explain as if to a smart 10-year-old. All text in section 11 follows this, and anything you add must match.

- Short sentences and everyday words. One idea per step.
- Never skip arithmetic. Show `-30 − 16 = -46`, not just `-46`.
- Say **why**, not only what.
- If a math word is needed, explain it right there: "degree (the biggest power)".
- Never write "simply", "obviously", "clearly" or "just".
- Wrong-answer messages are friendly and specific. Never mock.

## 9. Dopamine design

Rewards are for **correct thinking**. Effects must never delay the next input, cover the problem, or play behind math text.

- **Right step:** pop sound that rises with the combo, particles, a flying `+XP`, and the step stamps into place.
- **Combos:** 3 = popup and small shake. 5 = colours shift. 10 = confetti and jingle. 15 = rainbow mode until the combo breaks.
- **Solo solved first time:** the biggest regular effect in the app.
- **Zone finished:** full-screen celebration and a trophy on the home screen.
- **Golden problem:** about 1 in 10 solo problems is worth 5 times the XP.
- Popup text rotates through original, school-safe lines such as: "SHEEEESH", "BIG BRAIN", "ASYMPTOTE ASSASSIN", "FACTORED. DESTROYED.", "LOCKED IN", "THE MATH IS MATHING", "EXPONENTIAL AURA".

| Action | XP |
|---|---|
| Step right | 10, plus 2 per combo step, bonus capped at 20 |
| Solo right first time | 100 |
| Mix-in right | 60 |
| Topic complete | 100 |
| Zone complete | 300 |

| XP | Rank |
|---|---|
| 0 | Calculator Dependent |
| 500 | Number Goblin |
| 1500 | Slope Rider |
| 3000 | Factor Fiend |
| 5000 | Asymptote Assassin |
| 8000 | Exponential Menace |
| 12000 | Final Boss of Precalc |

**Style:** dark background, neon colours, thick outlines, chunky buttons, blocky pixel decoration made in CSS, bold system fonts. Math always sits on a calm, solid, high-contrast panel at 18px or larger.

**Sound:** Web Audio only, started after the first click. Mute button on every screen. Continue silently if audio is unavailable.

**Comfort:** nothing flashes more than 3 times a second. Start in Chill mode if the system asks for reduced motion. No lives, countdowns or streak guilt. Everything works by keyboard with visible focus.

## 10. Problem generators

Write one generator per topic in `generators.js`, following its `gen` text in section 11.

Each generator takes a seeded random function and returns:

```js
{
  topic: "2.6",
  question: "full problem text",
  graph: null,            // or a graph spec
  steps: [ { do, why, ask, answer, choices, hint } ],
  final: [ { ask, answer, choices } ]   // what Solo asks for
}
```

Rules:

- **Build backwards from a nice answer.** Pick the zeros, ratio or slope first, then make the problem.
- Compute every answer from the chosen numbers. Never type answers by hand.
- Follow the same steps, in the same order, as the worked example. Steps may be dropped or added only when the problem type needs it.
- Exactly one choice is correct. Remove options that are the same as each other or mathematically equal to the answer.
- `final` asks for what a real test question would ask. Use 1 to 4 boxes.
- The same problem must not repeat within a session.
- Word problems need at least 4 different stories and realistic numbers.
- Where `gen` lists several variations, use all of them.

### Math tests

`tests/run.js` must, for **every topic, with 500 seeds**:

- Check that each answer is finite and is accepted by the app's own answer checker.
- Check the answer by a **second method** that does not reuse the generator's formula. Examples: put zeros back into the original polynomial; multiply factors back out and compare coefficients; test a horizontal asymptote at x = 1,000,000; test a hole's height very close to the hole; put both points back into an exponential function; compare a formula with a sequence built by a loop.
- Check that choice steps contain the answer exactly once, with no equivalent options.
- Check that no displayed text contains `NaN`, `undefined`, `+ -`, `+ −` or `- -`.

Also test the fixed examples in section 11, the answer parser, the calculator's order of operations, scheduling, and save export/import.

## 11. Topic data

Copy this into `js/topics.js`. **The answers have been checked. Do not change them.**

Each step is `[do, why, ask, answer, choices]`:

- A number answer is a Number step. An array of numbers is a Number set. A string is a Choice step, and `choices` lists its options.
- `src: "packet"` means the example is from the class packet. `"packet+"` means the packet problem with some numbers or parts added. `"made up"` means a new example of the same type.

```js
const TOPICS = [

// ===== ZONE A: POLYNOMIALS AND RATIONALS (highest priority) =====
{ id:"2.7", zone:"A", name:"Factoring and synthetic division", priority:3, src:"packet",
  big:"Factoring is un-multiplying: you break a big thing into the pieces that multiply to make it. If plugging in a number gives 0, that number hands you a piece.",
  formula:"(x − a) is a factor exactly when f(a) = 0",
  problem:"x + 2 is a factor of x³ + 2x² − 5x − 10. Find the other two factors.",
  steps:[
    ["Find the number that makes the factor you know equal 0.","That number goes in the box on the left. The sign flips: x + 2 = 0 means x = −2.","What number goes in the box?",-2],
    ["Write the numbers in front of each power: 1, 2, −5, −10. Bring the first one straight down.","These numbers hold all the information. You can ignore the x's for now.","What number comes down first?",1],
    ["Multiply by the box number, then add to the next number: 1 × −2 = −2, then 2 + (−2).","The whole method is one pattern: multiply, add, repeat.","What do you get?",0],
    ["Do it again: 0 × −2 = 0, then −5 + 0.","Same pattern, next column.","What do you get?",-5],
    ["Last time: −5 × −2 = 10, then −10 + 10.","The last number is the remainder, which means what is left over. For a true factor it must be 0.","What is the remainder?",0],
    ["Turn 1, 0, −5 back into a polynomial. Start one power lower than before.","We divided a cubic by an x, so the answer starts with x². The 0 means there is no x term.","What polynomial is left?","x² − 5",["x² − 5","x³ − 5","x² − 5x","x − 5"]],
    ["Break up x² − 5. Solve x² = 5, which gives x = √5 and x = −√5.","Each zero makes a factor with its sign flipped.","What are the other two factors?","(x − √5)(x + √5)",["(x − √5)(x + √5)","(x − 5)(x + 5)","(x − 5)(x + 1)","(x − √5)(x − √5)"]]
  ],
  trap:"If a power is missing, put a 0 in its place. For x³ − 4x + 1, the numbers are 1, 0, −4, 1.",
  gen:"Pick integer zeros from −6 to 6, not 0. Multiply out, give one factor, find the other two. Variations: leftover x² − p with p not a perfect square; a cubic with a missing x² term; given the zeros and leading coefficient, choose the standard form." },

{ id:"2.2", zone:"A", name:"Zeros, real and imaginary", priority:3, src:"packet",
  big:"A zero is an x that makes the whole thing equal 0. Real zeros are where the graph touches the x-axis. Imaginary zeros never touch it.",
  formula:"x = (−b ± √(b² − 4ac)) / (2a)",
  problem:"How many real and imaginary zeros does h(x) = (x² − 7x + 6)(x² + 6x + 13) have? Find them.",
  steps:[
    ["Look at the first piece, x² − 7x + 6. Find two numbers that multiply to 6 and add to −7.","If either piece is 0, the whole thing is 0. So do one piece at a time.","Which two numbers?",[-1,-6]],
    ["That gives (x − 1)(x − 6). Set each one equal to 0.","The zero always has the opposite sign from the factor.","What are the two zeros?",[1,6]],
    ["Now the second piece, x² + 6x + 13. Find b² − 4ac: 6² − 4(1)(13) = 36 − 52.","This number is under the square root. It tells you what kind of zeros you have.","What is b² − 4ac?",-16],
    ["Check the sign of that number.","You cannot take the square root of a negative using real numbers, so i shows up.","What kind of zeros does this piece have?","Two imaginary zeros",["Two imaginary zeros","Two real zeros","One real zero"]],
    ["Finish the formula: (−6 ± √−16) / 2 = (−6 ± 4i) / 2. Divide both parts by 2.","√−16 is 4i, because √16 = 4 and √−1 = i.","What are the zeros?","−3 ± 2i",["−3 ± 2i","−3 ± 4i","3 ± 2i","−6 ± 2i"]],
    ["Count the real ones: 1 and 6.","These are the spots where the graph crosses the x-axis.","How many real zeros?",2],
    ["Count the imaginary ones: −3 + 2i and −3 − 2i.","They always come in pairs. And 2 + 2 = 4 matches the degree, so nothing is missing.","How many imaginary zeros?",2]
  ],
  trap:"Multiplicity is how many times a factor repeats. Even, like (x − 1)²: the graph bounces off the axis. Odd, like (x − 1)³: it crosses.",
  gen:"One quadratic with integer zeros times one with zeros p ± qi, where x² − 2px + (p² + q²). Variations: given one imaginary zero, name its partner; given factors with powers, say bounce or cross; given degree and real zeros counted with multiplicity, count imaginary zeros." },

{ id:"2.4", zone:"A", name:"End behavior", priority:2, src:"made up",
  big:"End behavior means where the graph goes at the far left and far right. Only the term with the biggest power matters, because it grows so fast that it crushes the rest.",
  formula:"Even degree: ends match. Odd degree: ends are opposite. The leading coefficient's sign tells you the right end.",
  problem:"Describe both ends of f(x) = 3x² − 2x⁵ − 7.",
  steps:[
    ["Find the biggest power.","That is the degree. The terms may be out of order, so look at all of them.","What is the degree?",5],
    ["Is that even or odd?","Even works like x²: both arms go the same way. Odd works like x³: opposite ways.","What do the two ends do?","They go opposite ways",["They go opposite ways","They go the same way"]],
    ["Find the number in front of that biggest power.","This is the leading coefficient. Its sign controls the right side.","What is the leading coefficient?",-2],
    ["The leading coefficient is negative, so find the right end.","Positive means the right side goes up. Negative means it goes down.","Where does the right end go?","Down",["Down","Up"]],
    ["The ends are opposite, so find the left end.","The right goes down, so the left must do the other thing.","Where does the left end go?","Up",["Up","Down"]],
    ["Write the right side as a limit. x → ∞ means going far right.","Limit is a fancy way to ask: where is it headed?","As x → ∞, f(x) → ?","−∞",["−∞","∞","0","−2"]]
  ],
  trap:"The first term you see is not always the leading term. Find the biggest power first.",
  gen:"Degree 2 to 6, nonzero leading coefficient, terms shuffled. Variations: show a graph and choose even or odd degree plus positive or negative leading coefficient; write the limit for the left or right side." },

{ id:"2.5", zone:"A", name:"Horizontal asymptotes", priority:3, src:"packet",
  big:"A horizontal asymptote is a flat line the graph gets closer and closer to at the far ends. It's a race between the top and the bottom: which one grows faster?",
  formula:"Bottom bigger: y = 0. Same: divide the leading numbers. Top bigger: none.",
  problem:"Find the horizontal asymptote of (3x² + 5x − 1) / (8x² − 7).",
  steps:[
    ["Find the biggest power on top.","Far out, only the biggest power matters.","Top degree?",2],
    ["Find the biggest power on the bottom.","Now you can compare the two racers.","Bottom degree?",2],
    ["Compare them: 2 and 2.","A tie means neither side wins, so the graph settles at a fraction.","Which case is this?","Same degree",["Same degree","Bottom is bigger","Top is bigger"]],
    ["In a tie, divide the leading numbers: 3 on top, 8 on the bottom.","When x is huge, the smaller terms barely matter. The x²'s cancel and leave 3/8.","The asymptote is y = ?",3/8]
  ],
  trap:"The terms might be out of order. Use the number next to the biggest power, not the first number you see.",
  gen:"Mix all three cases evenly. For the top-bigger case the answer is the choice 'None'. Shuffle term order in about a third of problems. Variation: write the answer as a limit as x → ∞." },

{ id:"2.6", zone:"A", name:"Vertical asymptotes and holes", priority:3, src:"packet",
  big:"You can't divide by 0. Wherever the bottom is 0, the graph breaks. If the problem factor cancels completely, the break is a tiny hole. If it stays on the bottom, it's a wall the graph can't touch.",
  formula:"Factor first. Cancels = hole. Left on the bottom = vertical asymptote.",
  problem:"For f(x) = (x² − 7x + 10) / (x² − 3x − 40), find the intercepts, asymptotes and holes.",
  steps:[
    ["Factor the top. Find two numbers that multiply to 10 and add to −7.","Everything you need is hiding in the factors.","Which two numbers?",[-2,-5]],
    ["Factor the bottom. Find two numbers that multiply to −40 and add to −3.","Multiplying to a negative means one is positive and one is negative.","Which two numbers?",[-8,5]],
    ["Now you have (x − 2)(x − 5) over (x − 8)(x + 5). Look for an exact match.","(x − 5) and (x + 5) look alike, but they are different. They do not cancel.","Does anything cancel?","No, so there are no holes",["No, so there are no holes","Yes, (x − 5) cancels","Yes, everything cancels"]],
    ["Set each factor left on the bottom equal to 0: x − 8 = 0 and x + 5 = 0.","These make the bottom 0, so the graph has walls there.","Vertical asymptotes at which x values?",[8,-5]],
    ["Set each factor left on top equal to 0: x − 2 = 0 and x − 5 = 0.","A fraction is 0 only when its top is 0. Those are the x-intercepts.","x-intercepts at which x values?",[2,5]],
    ["Put 0 in for every x in the original: 10 / −40.","The y-axis is where x = 0.","What is the y-intercept?",-1/4],
    ["Compare degrees: 2 and 2 is a tie, so divide 1 by 1.","This is the trick from topic 2.5.","The horizontal asymptote is y = ?",1]
  ],
  extra:{ src:"made up", problem:"Find the hole and vertical asymptote of f(x) = (x² − x − 6) / (x² − 9).",
    steps:[
      ["Factor the top: (x − 3)(x + 2).","−3 and 2 multiply to −6 and add to −1.","Which two x values make the top 0?",[3,-2]],
      ["Factor the bottom: (x − 3)(x + 3).","It's a difference of squares: x² − 3².","Which two x values make the bottom 0?",[3,-3]],
      ["(x − 3) is on the top and bottom, so it cancels.","A factor that cancels leaves a hole.","The hole is at x = ?",3],
      ["Put 3 into what is left, (x + 2) / (x + 3): 5 / 6.","This tells you how high up the hole is.","The hole is at y = ?",5/6],
      ["The bottom still has (x + 3).","It did not cancel, so it is a wall.","Vertical asymptote at x = ?",-3]
    ] },
  trap:"Always factor and cancel first. If you set the bottom to 0 too early, you may call a hole an asymptote.",
  gen:"Integer zeros from −8 to 8. About 60% of problems have exactly one cancelling factor, the rest none. Avoid 0 as a bottom zero when asking for a y-intercept. Keep the factors that remain distinct. Variation: match a function to its graph." },

{ id:"2.1", zone:"A", name:"Hills, valleys and inflection points", priority:2, src:"packet+",
  big:"A hilltop is a relative maximum. A valley bottom is a relative minimum. An inflection point is where the curve switches between a smile and a frown.",
  formula:"Turning points: at most degree − 1. Inflection points: at most degree − 2.",
  problem:"How many relative maximums and minimums does g(x) = −2x⁴ + 5x³ − 2x + 1 have? Use the graph.",
  graph:"y = −2x⁴ + 5x³ − 2x + 1, x from −1 to 2.6",
  steps:[
    ["Find the degree.","The degree limits how wiggly the graph can be.","What is the degree?",4],
    ["Subtract 1: 4 − 1.","This is the most turning points it could have. It might have fewer.","At most how many turning points?",3],
    ["Look at the graph and count the hilltops.","A hilltop is higher than everything right next to it.","How many relative maximums?",2],
    ["Count the valley bottoms.","Hills and valleys take turns, so there is one valley between two hills.","How many relative minimums?",1],
    ["Now inflection points. Subtract 2 from the degree: 4 − 2.","This is the most times it can switch between a smile and a frown.","At most how many inflection points?",2],
    ["Go backwards: a different graph has 3 inflection points. Add 2.","It is the same rule in reverse: 3 + 2.","What is the smallest degree it could have?",5]
  ],
  trap:"'At most' is a limit, not a promise. x³ has degree 3, but it has no hills or valleys.",
  gen:"Build polynomials whose turning points are at chosen x values at least 1 apart by integrating a product of factors, then scale for a readable graph. Count from known turning points. Variations: maximum possible turning points from degree; smallest degree from inflection points or turning points." },

{ id:"2.3", zone:"A", name:"Even and odd functions", priority:2, src:"packet",
  big:"An even function is a mirror: the left side matches the right side. An odd function looks the same after you spin it halfway around.",
  formula:"Even: f(−x) = f(x). Odd: f(−x) = −f(x).",
  problem:"Choose m, n and k so that 2xᵐ + 5xⁿ + k is even.",
  steps:[
    ["Remember what makes a polynomial even.","A negative to an even power turns positive, so plugging in −x changes nothing.","What must be true about the powers?","They are all even",["They are all even","They are all odd","They add up to an even number"]],
    ["Pick m.","It has to be an even number.","Which one works for m?","4",["4","3","5"]],
    ["Pick n.","Same rule.","Which one works for n?","2",["2","1","7"]],
    ["Pick k, the number on its own.","A plain number is really k·x⁰, and 0 is even. So any number works.","Which values of k keep it even?","Any number",["Any number","Only even numbers","Only 0"]],
    ["Now test f(x) = x³ − 4x. Put in −x: you get −x³ + 4x.","Every sign flipped. That is exactly −f(x).","What is x³ − 4x?","Odd",["Odd","Even","Neither"]]
  ],
  trap:"The numbers in front don't matter, only the powers. Also, adding a plain number to an odd function ruins it: x³ + 5 is neither.",
  gen:"Classify polynomials as even, odd or neither, evenly split. Include constants as a trick. Variations: if f(3) = 7 and f is even or odd, find f(−3); choose a power that makes the function even or odd; read symmetry from a graph." },

// ===== ZONE B: EXPONENTIALS AND SEQUENCES =====
{ id:"4.4", zone:"B", name:"Growth and decay", priority:3, src:"packet+",
  big:"When something changes by a percent, you multiply by the same number every time. If you lose 20%, you keep 80%.",
  formula:"f(t) = a·bᵗ with b = 1 + rate (growth) or b = 1 − rate (decay)",
  problem:"A $30,000 car loses 20% of its value each year. Write the function and find its value after 3 years.",
  calc:true,
  steps:[
    ["Turn the percent into a decimal: 20 ÷ 100.","Percent means 'out of 100'.","What is the rate as a decimal?",0.2],
    ["Is it growing or shrinking?","The word 'loses' tells you.","Which one?","Decay",["Decay","Growth"]],
    ["Find what is kept: 1 − 0.2.","The 1 is the whole car. Take away the part that is lost.","What is b?",0.8],
    ["Put it together: the start times b to the number of years.","You multiply by 0.8 once per year.","Which function is right?","V(t) = 30000(0.8)ᵗ",["V(t) = 30000(0.8)ᵗ","V(t) = 30000(0.2)ᵗ","V(t) = 30000(1.2)ᵗ","V(t) = 30000 − 0.8t"]],
    ["Put in t = 3: 30000 × 0.8 × 0.8 × 0.8.","Do the power first: 0.8³ = 0.512. Then multiply by 30,000.","What is it worth, in dollars?",15360]
  ],
  trap:"b is what you KEEP, not what you lose. Losing 20% means b = 0.8, not 0.2.",
  gen:"Rates from 2% to 60%. Growth and decay evenly split. Stories such as cars, populations, savings, medicine, followers. Variations: given b, name the percent and whether it grows or decays; choose the function." },

{ id:"4.2", zone:"B", name:"Geometric sequences", priority:3, src:"packet",
  big:"A geometric sequence multiplies by the same number every step. That number is called r, the ratio.",
  formula:"gₙ = g₁ · rⁿ⁻¹",
  problem:"A geometric sequence has a₄ = 48 and a₇ = 384. Find r and a₁.",
  steps:[
    ["Count the jumps from term 4 to term 7: 7 − 4.","Each jump is one multiply by r.","How many jumps?",3],
    ["Divide the later term by the earlier one: 384 ÷ 48.","This shows how much you multiplied by in total.","What do you get?",8],
    ["Three jumps made 8, so r³ = 8. Take the cube root.","What number times itself three times makes 8? 2 × 2 × 2 = 8.","What is r?",2],
    ["Go back from term 4 to term 1.","4 − 1 = 3 jumps back.","How many jumps back?",3],
    ["Going back means dividing: 48 ÷ 2³ = 48 ÷ 8.","Dividing undoes multiplying.","What is a₁?",6],
    ["Put them in the formula.","The power is n − 1 because term 1 has not been multiplied yet.","Which formula is right?","aₙ = 6 · 2ⁿ⁻¹",["aₙ = 6 · 2ⁿ⁻¹","aₙ = 6 · 2ⁿ","aₙ = 2 · 6ⁿ⁻¹","aₙ = 6 + 2(n − 1)"]]
  ],
  trap:"The root has to match the number of jumps: 2 jumps is a square root, 3 is a cube root. With an even number of jumps, r could also be negative.",
  gen:"r from 2, 3, 4, 5, 1/2, 1/3, gaps of 2 or 3. Choose a₁ so that all terms used are integers. For a gap of 2, state that all terms are positive. Variation: find a later term." },

{ id:"4.3", zone:"B", name:"Linear vs. exponential", priority:3, src:"packet",
  big:"Linear adds the same amount each step. Exponential multiplies by the same amount each step.",
  formula:"Linear: y = mx + b. Exponential: y = a·bˣ",
  problem:"Write an exponential function through (1, 63) and (3, 7).",
  steps:[
    ["Find how far apart the x's are: 3 − 1.","This is how many times you multiplied by b.","How many jumps?",2],
    ["Divide the y's, later one on top: 7 ÷ 63.","Exponential means multiplying, so you compare by dividing.","What fraction do you get?",1/9],
    ["Two jumps made 1/9, so b² = 1/9. Take the square root.","1/3 × 1/3 = 1/9. The base b is always positive.","What is b?",1/3],
    ["Go back one step from x = 1 to x = 0: 63 ÷ (1/3) = 63 × 3.","a is the value when x = 0. Dividing by 1/3 is the same as multiplying by 3.","What is a?",189],
    ["Put a and b into a·bˣ.","Check it: 189 × 1/3 = 63. It works.","Which function is right?","f(x) = 189(1/3)ˣ",["f(x) = 189(1/3)ˣ","f(x) = 63(1/3)ˣ","f(x) = 189(3)ˣ","f(x) = 189(1/9)ˣ"]]
  ],
  trap:"Don't subtract the y's for an exponential. Subtracting is for linear. Dividing is for exponential.",
  gen:"b from 2, 3, 4, 1/2, 1/3, x gaps of 1 to 3, integer y values. Variations: decide from a table whether it is linear or exponential; write the linear function through two points." },

{ id:"4.5", zone:"B", name:"Graphing exponentials", priority:2, src:"packet+",
  big:"This graph has a floor it gets close to but never touches. The number added at the end tells you where the floor is.",
  formula:"y = a·bˣ⁻ʰ + k has a horizontal asymptote at y = k",
  problem:"For g(x) = 2ˣ⁺¹ + 6, find the asymptote, domain, range, both limits and the y-intercept.",
  graph:"y = 2^(x+1) + 6 with dashed line y = 6",
  steps:[
    ["Find the number added at the end.","2 to any power is always above 0. Adding 6 lifts the floor from 0 to 6.","The asymptote is y = ?",6],
    ["Find the domain, which means which x's you can use.","You can raise 2 to any power at all.","What is the domain?","All real numbers",["All real numbers","x > 6","x > 0","x > −1"]],
    ["Find the range, which means which y's come out.","The graph stays above the floor and never touches it.","What is the range?","y > 6",["y > 6","y ≥ 6","y < 6","All real numbers"]],
    ["Go far left, x → −∞.","2 to a huge negative power is almost 0, so only the 6 is left.","What does g(x) get close to?",6],
    ["Go far right, x → ∞.","Doubling over and over never stops.","Where does g(x) go?","∞",["∞","6","0","−∞"]],
    ["Put in x = 0: 2¹ + 6.","The y-intercept is always at x = 0.","What is the y-intercept?",8]
  ],
  trap:"If there's a minus in front, like −2ˣ + 6, the floor becomes a ceiling and the range is y < 6.",
  gen:"Base 2, 3, 4, 1/2 or 1/3, h from −3 to 3, k from −8 to 8, a of 1 or −1. Handle decay and reflection correctly in the limits and range. Variation: match a function to its graph." },

{ id:"4.6", zone:"B", name:"Compound interest and e", priority:2, src:"packet",
  big:"Compounding means your interest earns interest. The more often it's added, the more you get. e is what you use when it's added nonstop.",
  formula:"A = P(1 + r/n)ⁿᵗ and, for continuous, A = Peʳᵗ",
  problem:"You put in $25,000 at 8.75% for 25 years. Find the total compounded weekly, monthly and continuously.",
  calc:true,
  steps:[
    ["Turn 8.75% into a decimal: 8.75 ÷ 100.","Formulas use decimals, not percents.","What is r?",0.0875],
    ["For weekly, find n.","n is how many times a year interest is added. Weeks in a year.","What is n?",52],
    ["Find the power: n × t = 52 × 25.","That is how many times interest gets added in all.","What is the power?",1300],
    ["Type it all at once: 25000(1 + 0.0875/52)^1300.","Don't round in the middle, or the final answer will be off.","What is the weekly total, to the nearest cent?",222413.32],
    ["For monthly, use n = 12: 25000(1 + 0.0875/12)^300.","12 × 25 = 300.","What is the monthly total, to the nearest cent?",221061.10],
    ["For continuous, use Peʳᵗ: 25000 × e^(0.0875 × 25).","'Continuously' is the signal word for e.","What is the continuous total, to the nearest cent?",222822.57],
    ["Compare all three.","More often means a little more money.","Which one pays the most?","Continuous",["Continuous","Weekly","Monthly"]]
  ],
  trap:"Don't round r/n. Type the whole thing into the calculator in one go, with parentheses around the power.",
  gen:"P from $500 to $50,000, rates 1.5% to 12%, t from 1 to 30. n of 1, 2, 4, 12, 52 or 365. Variations: choose the right formula; compare two accounts." },

{ id:"4.7", zone:"B", name:"Building exponential models", priority:3, src:"packet",
  big:"Sometimes the change doesn't happen every 1 day. It happens every 5 days. So you divide the time by 5 to count how many changes happened.",
  formula:"f(t) = a·b^(t/k), where k is how long one change takes",
  problem:"An element decays 25% every 5 days. After 10 days, 45 g are left. Write the function.",
  steps:[
    ["Find what is kept: 1 − 0.25.","Losing 25% means keeping 75%.","What is b?",0.75],
    ["Count the changes in 10 days: 10 ÷ 5.","Each change takes 5 days.","How many changes?",2],
    ["Find the total multiplier: 0.75 × 0.75.","It got multiplied by 0.75 twice.","What is 0.75²?",0.5625],
    ["Undo it to find the start: 45 ÷ 0.5625.","start × 0.5625 = 45, so divide to go back.","How many grams at the start?",80],
    ["Build the function. The power is t ÷ 5.","At t = 5 the power is 1, which is one change. That's what you want.","Which function is right?","f(t) = 80(0.75)^(t/5)",["f(t) = 80(0.75)^(t/5)","f(t) = 80(0.75)^(5t)","f(t) = 45(0.75)^(t/5)","f(t) = 80(0.25)^(t/5)"]]
  ],
  trap:"45 is not the start. It's the amount AFTER 10 days. Read carefully which time each number belongs to.",
  gen:"Half-life, doubling, tripling and percent change every k units. Give the start in half the problems and a later amount in the other half. Choose numbers so the start is clean." },

{ id:"4.1", zone:"B", name:"Arithmetic sequences", priority:2, src:"packet+",
  big:"An arithmetic sequence adds the same number every step. That number is called d, the difference.",
  formula:"aₙ = a₁ + d(n − 1)",
  problem:"An arithmetic sequence has a₃ = −30 and a₆ = −6. Find d and the formula.",
  steps:[
    ["Count the jumps from term 3 to term 6: 6 − 3.","Each jump adds d once.","How many jumps?",3],
    ["Find the total change: −6 − (−30) = −6 + 30.","Later minus earlier. Minus a negative becomes plus.","What is the total change?",24],
    ["Split it evenly: 24 ÷ 3.","Three equal jumps made 24.","What is d?",8],
    ["Go back 2 jumps from term 3 to term 1: −30 − 8 − 8.","Going back means subtracting.","What is a₁?",-46],
    ["Put them in the formula.","n − 1 is there because term 1 has no jumps yet.","Which formula is right?","aₙ = −46 + 8(n − 1)",["aₙ = −46 + 8(n − 1)","aₙ = −46 + 8n","aₙ = −30 + 8(n − 1)","aₙ = 8 − 46(n − 1)"]]
  ],
  trap:"Count jumps, not terms. From term 3 to term 6 is 3 jumps, not 4.",
  gen:"d from −12 to 12, not 0. Gaps of 2 to 7. Variations: find a later term; decide whether a list is arithmetic, geometric or neither." },

{ id:"4.8", zone:"B", name:"Regression and residuals", priority:2, src:"made up",
  big:"A model is a guess line through messy data. A residual is how far off the guess was for one point.",
  formula:"residual = actual − predicted",
  problem:"A model says GPA = 4.0 − 0.1 × absences. Jay has 6 absences and a 3.1 GPA. Find the residual, then decide if the model fits.",
  graph:"a residual plot with points scattered randomly above and below 0",
  steps:[
    ["Use the model: 4.0 − 0.1 × 6 = 4.0 − 0.6.","This is what the model thinks Jay's GPA should be.","What is the predicted GPA?",3.4],
    ["Subtract: actual − predicted = 3.1 − 3.4.","Real life comes first, then the guess.","What is the residual?",-0.3],
    ["Look at the sign.","Negative means the real number was lower than the guess.","What did the model do?","It guessed too high",["It guessed too high","It guessed too low","It was exactly right"]],
    ["Look at the residual plot. The dots are scattered randomly around 0.","Random means the misses have no pattern, so the model's shape is right.","Is the model a good fit?","Yes",["Yes","No"]],
    ["Imagine the dots made a U shape.","A pattern means the model keeps missing in the same way, so it's the wrong shape.","Would it be a good fit?","No",["No","Yes"]]
  ],
  trap:"It's actual minus predicted. If you flip the order, your sign will be wrong. Alphabetical order helps: A comes before P.",
  gen:"Linear, quadratic and exponential models with clean predictions. Variations: overestimate or underestimate; judge a residual plot, either clearly random or a clear U, arch or S; find the actual value from the prediction and residual." },

// ===== ZONE C: RATES OF CHANGE =====
{ id:"1.4", zone:"C", name:"Average rate of change", priority:3, src:"packet+",
  big:"This is slope with a longer name. How much did it change, divided by how long it took?",
  formula:"(f(b) − f(a)) / (b − a)",
  problem:"Tea is 180°F at 0 minutes and 130°F at 10 minutes. How fast does it cool, on average?",
  steps:[
    ["Subtract the outputs, end minus start: 130 − 180.","This is how much the temperature changed.","What is the change in temperature?",-50],
    ["Subtract the inputs in the same order: 10 − 0.","This is how long it took.","What is the change in time?",10],
    ["Divide: −50 ÷ 10.","It spreads the change evenly over each minute.","What is the average rate of change?",-5],
    ["Add the units: output unit per input unit.","Temperature was on top and minutes were on the bottom.","What are the units?","Degrees per minute",["Degrees per minute","Minutes per degree","Degrees"]],
    ["Say what it means.","The negative sign means it is going down.","What is happening to the tea?","It cools 5 degrees each minute, on average",["It cools 5 degrees each minute, on average","It warms 5 degrees each minute, on average","It is 5 degrees at 10 minutes"]]
  ],
  trap:"Keep the same order on the top and bottom: end minus start, both times.",
  gen:"Use a table, a graph, a formula such as x² − 3x on an interval, and a word problem. Include negative inputs. Keep answers clean." },

{ id:"1.5", zone:"C", name:"Linear change", priority:2, src:"packet+",
  big:"A line has the same steepness everywhere. Find the slope once, and you know it forever.",
  formula:"m = Δy / Δx",
  problem:"f is linear and f(4) − f(1) = −27. Find the rate of change. Then, if f(1) = 20, find f(6).",
  steps:[
    ["Find how far x moved: 4 − 1.","The inputs are the numbers inside the parentheses.","What is the change in x?",3],
    ["The change in y is given: −27. Divide: −27 ÷ 3.","f(4) − f(1) already is the change in y.","What is the rate of change?",-9],
    ["From x = 1 to x = 6, count the steps: 6 − 1.","Each step changes y by −9.","How many steps?",5],
    ["Start at 20 and take 5 steps of −9: 20 − 45.","5 × −9 = −45.","What is f(6)?",-25],
    ["Think about the slope itself. Does it ever change?","On a line it is −9 everywhere, so the slope's own rate of change is 0.","What is the rate of change of the slope?",0]
  ],
  trap:"−27 is the total change, not the slope. You still have to divide.",
  gen:"Slopes from −12 to 12, including simple fractions. Variations: check whether a table is linear; fill in a missing table value." },

{ id:"1.3", zone:"C", name:"Concavity: smiles and frowns", priority:3, src:"made up",
  big:"Concave up is a smile 🙂. Concave down is a frown 🙁. It's about how the curve bends, not whether it's going up or down.",
  formula:"Smile: rate of change increasing. Frown: rate of change decreasing.",
  problem:"Use the graph of f(x) = x³ − 3x². Where is it concave down, and where is the inflection point?",
  graph:"y = x³ − 3x², x from −1.5 to 3.5, with a dot at (1, −2)",
  steps:[
    ["Look at the left part of the graph, before x = 1.","Picture it as part of a mouth.","What shape is it?","A frown",["A frown","A smile"]],
    ["Name it.","Frown means down.","On that part, f is:","Concave down",["Concave down","Concave up"]],
    ["Find where the frown turns into a smile.","That switch is the inflection point.","The inflection point is at x = ?",1],
    ["Write where it is concave down.","It's everything to the left of the switch.","Which interval?","x < 1",["x < 1","x > 1","x < 0","0 < x < 2"]],
    ["On a frown, think about the slope as you go right.","The slope goes from steep up, to flat, to down. It keeps getting smaller.","The rate of change is:","Decreasing",["Decreasing","Increasing","Staying the same"]]
  ],
  trap:"A graph can go UP and still be concave down, like the first half of a hill. It's rising, but more and more slowly.",
  gen:"Cubics with the inflection point on an integer, shown on a graph. Variations: from a table with equal x steps, compare the changes; choose one of the four combinations of increasing or decreasing with concave up or down." },

{ id:"1.2", zone:"C", name:"Reading graphs", priority:2, src:"packet+",
  big:"Read a graph left to right, like a sentence. Going up means increasing, down means decreasing, flat means nothing is changing.",
  formula:"Increasing = up. Decreasing = down. Constant = flat.",
  problem:"Easton's distance from home: it rises from 0 to 60 miles in hours 0 to 2, stays flat until hour 3, then falls to 0 at hour 5.",
  graph:"line segments through (0,0), (2,60), (3,60), (5,0)",
  steps:[
    ["Find the part that goes down.","Down means his distance from home is shrinking.","When is d(t) decreasing?","3 < t < 5",["3 < t < 5","0 < t < 2","2 < t < 3","0 < t < 60"]],
    ["Say what that means.","Getting closer to home makes the distance smaller.","What is Easton doing then?","Heading home",["Heading home","Driving away","Sitting still"]],
    ["Find the flat part.","Time passes, but the distance stays at 60.","When is he staying put?","2 < t < 3",["2 < t < 3","3 < t < 5","0 < t < 2"]],
    ["Find his speed in the first part: 60 miles ÷ 2 hours.","On a distance graph, the slope is the speed.","How many miles per hour?",30],
    ["Find d(4). Hour 4 is halfway through the fall from 60 to 0.","Go to 4 on the bottom, up to the line, then across.","How many miles from home?",30]
  ],
  trap:"Answer with the bottom numbers (time), not the side numbers (distance). 'When' always means the x-axis.",
  gen:"Piecewise-linear graphs with 3 to 5 parts and corners on grid lines. Stories: trips, water tanks, phone battery, savings. Adjacent parts must have different slopes." },

{ id:"1.1", zone:"C", name:"Function notation", priority:1, src:"packet+",
  big:"A function is a machine. You put a number in, and one number comes out. f(3) means 'put 3 in the machine'.",
  formula:"f(input) = output",
  problem:"V(r) = (4/3)πr³ gives the volume of a ball. Name the variables, give a domain, and find V(3).",
  calc:true,
  steps:[
    ["Find the input.","It's the letter inside the parentheses.","Which letter is the input?","r",["r","V","π"]],
    ["Find the output.","It's what the machine gives you, the name out front.","Which letter is the output?","V",["V","r","π"]],
    ["Think about which inputs make sense.","r is how wide the ball is from the center. A real ball can't have a size of zero or less.","What is a reasonable domain?","r > 0",["r > 0","All real numbers","r < 0"]],
    ["Find V(3). Do the power first: 3³.","Powers come before multiplying.","What is 3³?",27],
    ["Multiply: 4/3 × 27 = 36, then times π.","36π is the exact answer.","What is V(3), rounded to 2 decimals?",113.10]
  ],
  trap:"Put parentheses around negative numbers. If f(x) = x² − 3x, then f(−2) = (−2)² − 3(−2) = 4 + 6 = 10.",
  gen:"Evaluate quadratics and cubics, including at negative inputs. Variations: read f(a) from a table; solve f(x) = c for a linear function; name input, output and domain from a story." },

// ===== ZONE D: FUNCTION FAMILIES =====
{ id:"3.2", zone:"D", name:"Transformations", priority:2, src:"packet+",
  big:"You take a basic graph and slide it, stretch it or flip it. Changes outside do what they say. Changes inside with x do the opposite.",
  formula:"a·f(b(x − h)) + k",
  problem:"g(x) = −2f(x − 3) + 5. Describe each change, then find where the point (1, 4) goes. Then: Pilar's allowance at age t is a(t). Write the allowance for her sister, who is 3 years younger.",
  steps:[
    ["Look inside: x − 3.","Inside does the opposite of what it looks like. Minus 3 moves right.","Which way does it slide?","Right 3",["Right 3","Left 3","Down 3","Up 3"]],
    ["Look at the −2 in front.","The 2 makes it twice as tall. The minus flips it upside down.","What does −2 do?","Stretch by 2 and flip over the x-axis",["Stretch by 2 and flip over the x-axis","Move down 2","Stretch by 2 and flip over the y-axis"]],
    ["Look at the + 5 at the end.","Outside does exactly what it says.","Which way does it move?","Up 5",["Up 5","Down 5","Right 5","Left 5"]],
    ["Move the x of (1, 4): 1 + 3.","Sliding right adds 3 to x.","What is the new x?",4],
    ["Move the y: 4 × −2 = −8, then −8 + 5.","Multiply first, then add.","What is the new y?",-3],
    ["Now Pilar's sister. When Pilar is t, her sister is t − 3.","So put the sister's age into the same machine.","What is the sister's allowance?","a(t − 3)",["a(t − 3)","a(t) − 3","a(t + 3)","3a(t)"]]
  ],
  trap:"a(t − 3) changes the AGE. a(t) − 3 changes the MONEY. Inside or outside is a big difference.",
  gen:"Integer h and k from −6 to 6, a from −3 to 3 and not 0, b of 1 or −1. Variations: move a point; write the equation from a description; match a graph; word problems about changing the input or the output." },

{ id:"3.3", zone:"D", name:"Piecewise functions", priority:2, src:"packet+",
  big:"It's one function with different rules for different inputs. First find which rule your number belongs to. Use only that rule.",
  formula:"Find the interval first, then use only that piece",
  problem:"Pizza Palace charges $12 per pizza for 8 or fewer. For 9 or more, every pizza is $10. Find C(9) − C(8).",
  graph:"points for C(n), n from 6 to 11",
  steps:[
    ["Where does 8 belong?","'8 or fewer' includes 8.","Which price applies to 8 pizzas?","$12 each",["$12 each","$10 each"]],
    ["Find C(8): 12 × 8.","Use only the $12 rule.","What is C(8)?",96],
    ["Where does 9 belong?","'9 or more' includes 9.","Which price applies to 9 pizzas?","$10 each",["$10 each","$12 each"]],
    ["Find C(9): 10 × 9.","All 9 pizzas get the lower price.","What is C(9)?",90],
    ["Subtract: 90 − 96.","This is how much more the 9th pizza costs you in total.","What is C(9) − C(8)?",-6]
  ],
  trap:"Look hard at < and ≤. The line underneath means that number is included.",
  gen:"2 or 3 pieces, linear or constant. Always test at least one boundary value. Variations: formula form with inequalities; read values from a graph with open and closed dots; shipping, parking and phone plan stories." },

{ id:"3.1", zone:"D", name:"Parent functions", priority:2, src:"packet+",
  big:"Every fancy graph comes from a basic one, its parent. Take away the extra numbers and see what shape is left.",
  formula:"Parents: x, x², x³, √x, |x|, 1/x",
  problem:"What is the parent function of h(x) = −|7x − 4|? Which way does it open, and where is its point?",
  graph:"y = −|7x − 4|",
  steps:[
    ["Look for the special symbol.","Those tall bars mean absolute value.","What is the main symbol?","Absolute value bars",["Absolute value bars","A square","A square root","A fraction"]],
    ["Take away the −, the 7 and the 4.","Those only flip, squeeze and slide it. The family stays the same.","What is the parent?","|x|",["|x|","x","x²","−|x|"]],
    ["Look at the minus in front.","|x| is a V. The minus flips it over.","Which way does it open?","Down",["Down","Up"]],
    ["The tip of the V is where the inside is 0: 7x − 4 = 0, so 7x = 4.","Divide both sides by 7.","The tip is at x = ?",4/7]
  ],
  trap:"The parent never includes the extra numbers or minus signs. Only the basic shape counts.",
  gen:"All six parents with random transformations. Variations: name the parent from a graph; give the domain of a transformed square root or 1/x." },

{ id:"3.4", zone:"D", name:"Choosing a model", priority:2, src:"made up",
  big:"Match the story or graph to a shape. Then ask which inputs make sense in real life.",
  formula:"Steady steps: linear. Up then down: quadratic. Rule changes: piecewise.",
  problem:"A ball's height is h(t) = −16t² + 64t feet after t seconds. Which model is it, and what domain makes sense?",
  graph:"y = −16x² + 64x, x from 0 to 4",
  steps:[
    ["Picture what the ball does.","It goes up, stops, then comes down, in one smooth arch.","Which type of function?","Quadratic",["Quadratic","Linear","Piecewise"]],
    ["Find when it's on the ground: −16t² + 64t = 0. Factor: −16t(t − 4) = 0.","Height 0 means ground. Set each factor to 0.","Which two times?",[0,4]],
    ["Pick a domain that makes sense.","Before 0 it wasn't thrown yet. After 4 it has already landed.","What is the domain?","0 ≤ t ≤ 4",["0 ≤ t ≤ 4","All real numbers","t ≥ 0","0 ≤ t ≤ 64"]],
    ["Another one: a school gains 50 students a year for 5 years, then stays flat.","The rule changes partway through.","Which model fits best?","Piecewise",["Piecewise","Linear","Quadratic"]],
    ["Another one: a plant grows exactly 2 cm every week.","It adds the same amount each time.","Which model fits best?","Linear",["Linear","Quadratic","Piecewise"]]
  ],
  trap:"The math may work for any number, but the story doesn't. Watch for negative time, half a person, or a ball underground.",
  gen:"Stories, tables and graphs for linear, quadratic, exponential and piecewise. In tables, use equal first differences, equal second differences or equal ratios. Always follow with a domain question when there is a story." },

// ===== ZONE E: PREREQUISITES =====
{ id:"0", zone:"E", name:"Unit 0 speed round", priority:1, src:"made up",
  big:"These are the tools everything else uses: distance, midpoint, circles, slopes and interval notation.",
  formula:"d = √((x₂−x₁)² + (y₂−y₁)²). Circle: (x − h)² + (y − k)² = r². Line: y − y₁ = m(x − x₁)",
  problem:"Use points (1, 2) and (7, 10), and the circle (x − 3)² + (y + 2)² = 25.",
  graph:"the two points with a right triangle, then the circle",
  steps:[
    ["Find the distance. Go across 6 and up 8: √(36 + 64) = √100.","It's the Pythagorean theorem: across² + up² = distance².","What is the distance?",10],
    ["Find the midpoint's x: (1 + 7) ÷ 2.","The middle is the average.","What is x?",4],
    ["Find the midpoint's y: (2 + 10) ÷ 2.","Same thing for y.","What is y?",6],
    ["Find the slope: up 8 ÷ across 6.","8/6 shrinks to 4/3.","What is the slope?",4/3],
    ["Find the slope of a perpendicular line.","Perpendicular means a square corner. Flip the fraction and change the sign.","What is the perpendicular slope?",-3/4],
    ["Read the circle's center from (x − 3)² + (y + 2)² = 25.","The signs flip, just like with zeros.","What is the center?","(3, −2)",["(3, −2)","(−3, 2)","(3, 2)","(9, 4)"]],
    ["Find the radius: √25.","The number on the right is the radius squared.","What is the radius?",5],
    ["Write 'bigger than 2, up to and including 5' as an interval.","A round ( means not included. A square ] means included.","Which one is right?","(2, 5]",["(2, 5]","[2, 5)","[2, 5]","(2, 5)"]]
  ],
  trap:"In a circle equation the 25 is r², not r. Take the square root.",
  gen:"Rotate between: distance with whole-number answers from 3-4-5, 5-12-13 and 8-15-17 triangles; midpoint; center and radius; parallel and perpendicular slopes; line through a point; rewriting a formula for one letter (choices); interval notation." }
];
```

## 12. Build checkpoints

Push to `main` at the end of each one, then continue straight away.

**Checkpoint 1: math core.** `topics.js`, `mathkit.js`, `logic.js` and generators for Zone A, with tests passing.

**Checkpoint 2: playable.** Home, all three stages, test out, mix-in and saving work for Zone A. The other zones work through their fixed examples. Push, then tell the user: "Playable version is on main." Continue without waiting.

**Checkpoint 3: all generators.** Zones B, C, D and E, with every math test passing at 500 seeds.

**Checkpoint 4: graphs.** Section 7.

**Checkpoint 5: dopamine.** Section 9.

**Checkpoint 6: Practice Final, Fix My Weak Spots, Formula Sheet, progress codes.**

**Checkpoint 7: full check.**
- Run all tests.
- For each of the 25 topics, print 3 generated problems with their steps and **read them**. Check the math and the wording as a student would.
- If a browser tool is available: open the app through `file://`, finish one topic with deliberate mistakes, test out of another, refresh, and confirm progress is kept. Look at screenshots at 1366x768. If no browser is available, say this was not tested.
- Confirm there are no console errors and no network requests.

### Saving

- One versioned `localStorage` key, such as `mathCram.v1`, with every read and write in `try/catch`. The game must run even when storage is blocked.
- Save topic status, `missWeight`, step misses, last seen, XP, rank, the current exam and settings.
- Later updates must not wipe progress made since checkpoint 2.
- **Progress code:** Copy creates a text code, and Load restores it on another computer. Reject invalid codes politely and keep the current save.

### Acceptance checklist

- [ ] Opens by double-clicking `index.html` with the internet off
- [ ] All 25 topics are open from the start, in the study order given
- [ ] Every topic has Watch, Together and Solo, and the steps match across them
- [ ] Together and Solo use different numbers from Watch
- [ ] A wrong solo finds the exact step that went wrong
- [ ] `1/3`, `.3333` and `-1/4` are all read correctly
- [ ] All math tests pass at 500 seeds per topic
- [ ] Effects never block input or cover the problem
- [ ] Practice Final gives a score by zone and the top 3 topics to redo

## 13. README and handoff

Put these in the README and repeat them to the user at the end.

**Play from a link:** repo Settings, then Pages, then "Deploy from a branch", then `main` and `/ (root)`, then Save. After a minute or two it is at `https://YOUR-USERNAME.github.io/Math-cram/`. On a free GitHub account the repo must be public.

**Play from a download:** Code, then Download ZIP, unzip the folder, and double-click `index.html`. It will not work without unzipping.

## 14. Out of scope

Accounts, leaderboards, a graphing calculator, typed algebra, photo upload, AI-written explanations while playing, and anything that needs a server.
