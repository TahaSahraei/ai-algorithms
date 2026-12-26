# AI Search Lab

An interactive visualizer for seven classic AI graph search algorithms, built by **Taha Sahraei**. Choose a graph, run an algorithm, and step through the frontier, explored nodes, path, and cost. The graph is rendered with Three.js and can be edited directly in the React interface.

## Algorithms

| Algorithm | Strategy |
| --- | --- |
| BFS | Breadth-first, FIFO frontier |
| DFS | Depth-first, stack frontier |
| UCS | Lowest accumulated path cost |
| DLS | Depth-first with a chosen depth limit |
| IDS | Repeated depth-limited searches |
| GBFS | Lowest heuristic estimate |
| A* | Lowest `g(n) + h(n)` |

## Features

- Four example graphs: Romania map, simple weighted graph, binary tree, and 3×3 grid
- Editable nodes, weighted edges, direction, start and goal states, and heuristics
- Drag-to-arrange Three.js graph with highlighted search states and solution path
- Previous, next, auto-play, pause, reset, and adjustable playback speed
- Step log showing the frontier, explored nodes, children, and current path
- Responsive layout and keyboard-accessible controls

## Run locally

Requires Node.js 20.19+ or 22.12+.

On Windows, install the pinned pnpm version once:

```bash
npm install -g pnpm@12.22.0
pnpm --version
```

Then, from this folder:

```bash
pnpm install
pnpm dev
```

Open the local URL printed by Vite. For a production build and tests:

```bash
pnpm test
pnpm build
pnpm preview
```

## Project structure

```text
src/App.tsx                 React controls, playback, step log, results
src/components/GraphScene.tsx  Three.js graph scene and node dragging
src/components/GraphLabels.tsx  Crisp labels aligned with the 3D graph
src/lib/graph.ts            Graph model
src/lib/search.ts           Search algorithms and step snapshots
src/lib/presets.ts          Example graphs and layouts
src/lib/createGraph.ts      Preset construction and graph cloning
src/styles.css              Application styling
legacy/index.html           Original single-file implementation
```

The original page is retained in `legacy/index.html` as a reference. The root `index.html` is now Vite's React entry point.

## Publish on GitHub Pages

Create an empty GitHub repository, then run these commands from this folder, replacing the URL with your repository:

```bash
git init
git add .
git commit -m "Build AI Search Lab with React and Three.js"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

In the repository, open **Settings → Pages** and choose **GitHub Actions** as the build source. The included workflow runs tests, builds the app with the repository's URL prefix, and deploys `dist` after a push to `main`.

The app runs entirely in the browser; no API key or backend is required. A browser with WebGL support is needed for the 3D graph view.

## Search notes

Edge weights must be positive. BFS and DFS follow traversal order rather than minimizing path cost. UCS minimizes path cost for positive weights. A* returns an optimal route when the heuristic is admissible; arbitrary user-entered heuristic values can change that guarantee. DLS and IDS count repeated visits across their searches, which can be greater than the number of distinct nodes.
