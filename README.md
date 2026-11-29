# Which Search

A web app for choosing the right search algorithm. It assumes you already know how the algorithms work, and focuses on complexity, optimality, real-world use, and which one to reach for when you face a problem.

## Run it

Download or clone the repository and open `index.html` in a browser. There is nothing to install or build. The handwritten fonts load from Google Fonts, so offline you will see system fonts.

## What's inside

| Page | What it does |
|---|---|
| **Algorithms** | One note per algorithm: when to use or skip it, complexity, guarantees, real-world uses, and usually a small graph where it misses the cheapest path |
| **Choose** | Answer eight questions about your problem and get a recommendation, the reasons others were ruled out, and which answers would change it |
| **Compare** | Complexity and optimality side by side, with sliders that turn big-O into time and memory |
| **Lab** | Runs 13 algorithms on the same problem and compares path cost, states expanded and memory |
| **Practice** | 19 real-world problems: pick an algorithm, then see the clues |

There is also a dark and light theme, and a new search-algorithm joke every day.

## Algorithms

- **Uninformed:** BFS, DFS, depth-limited (DLS), iterative deepening (IDDFS), uniform-cost (UCS), 0-1 BFS, bidirectional BFS
- **Informed:** greedy best-first, A\*, weighted A\*
- **Memory-bounded:** IDA\*, RBFS, SMA\*, beam search
- **When none of those fit:** Bellman–Ford, D\* Lite, contraction hierarchies, alpha-beta or MCTS, local search or backtracking

SMA\* is described but not run in the Lab.

## Branches

`main` holds the app. Each of the 14 main algorithms has its own branch for going into depth:

`bfs` `dfs` `dls` `iddfs` `ucs` `0-1-bfs` `bidirectional` `greedy` `a-star` `weighted-a-star` `ida-star` `rbfs` `sma-star` `beam`

## Project layout

```
index.html        page shell, navigation and footer
css/style.css     both themes
img/              shredded-paper backgrounds
js/data.js        algorithm profiles and practice problems
js/daily.js       daily punchlines
js/engine.js      the search algorithms, instrumented
js/problems.js    lab problems
js/advisor.js     the rules behind Choose
js/app.js         pages and interaction
test/run.js       checks
```

## Tests

With [Node.js](https://nodejs.org) installed:

```
node test/run.js
```

This checks that the algorithms keep their guarantees, that every counterexample really fails, and that the advisor never recommends an algorithm that breaks your requirements. Add `--lab` to print lab results.

The advisor rules algorithms out from theory. How it ranks the ones that remain is a judgement, and the scores are in `js/advisor.js`.

## Contributing

Found a bug or want to add something? [Open an issue](https://github.com/emihleChallotteBooi/Search-algorithms/issues/new), or use **Bug Report?** in the app's footer.

## AI use

See [AI_DECLARATION.md](AI_DECLARATION.md).
