# Pediatric nephron simulator

[Open the simulator](https://acepace.net/nephron-simulator/)

Explore how a transporter defect, medication or physiologic state changes blood and urine findings along the nephron. The simulator includes 288 teaching cases, a comparison mode, quizzes and 30 calculated indices.

## Run it offline

Download [nephron_simulator.html](nephron_simulator.html) and open the saved file in Chrome or Edge. All diagrams, styles, data and logic are inside the HTML file. No installation or server is required.

For a first walkthrough, open **Diseases**, select **Gitelman syndrome** and choose **Step →** to follow sodium loss from the distal tubule through the downstream response. Open **Compare** to see how the findings differ in Bartter type I.

- In **Explore**, select a segment or a transporter. Use **+ Layers** to combine a case with a drug or whole-body state.
- In **Labs → Indices**, edit the paired sample to recalculate measurements and see which interpretations are valid for the selected age.
- In **Stones**, select a finding to see its possible causes. Choose one to inspect that case's measurements.
- In **Quiz**, practice identifying cases, diagram sites and indices.

The examples are for education. The [source notes](nephron_sources.md) explain the model's assumptions, reference ranges and clinical limitations.

## Publish an update

GitHub Pages serves the root of the `gh-pages` branch. After pushing a tested change to `main`, run `npm run deploy` from a clone with push access. The command publishes the version on `origin/main` as `index.html` alongside an empty `.nojekyll`. Local edits stay on your machine. If the published file is already current, the command skips the push.

GitHub rebuilds the public site on each push to `gh-pages`. You can follow the [deployment status](https://github.com/acepace/nephron-simulator/actions).

## Run the checks

The optional test suite uses Node.js, Python 3 and Playwright. The recorded environment used Node.js 24 and Python 3.12 on Linux.

```sh
npm ci
npx playwright install --only-shell chromium
npm run lint
npm test
```

The runner creates a fresh ignored directory for each run. It checks offline loading, keyboard and pointer interactions, clinical examples, developmental changes, layering, case comparisons and calculations. The browser tests use the launch settings of an isolated test environment. Run them on a trusted local copy.

The application source is [nephron_simulator.html](nephron_simulator.html). The case library begins at `const LESIONS`. The checks in [checks/](checks/) include independent Python arithmetic checks and browser tests of the rendered interface.
