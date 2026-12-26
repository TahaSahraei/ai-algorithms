import { GraphModel } from './graph';

export interface FrontierEntry {
  node: string;
  cost: number;
  heuristic?: number;
  f?: number;
}

export interface SearchStep {
  stepNum: number;
  action: string;
  expanding: string | null;
  frontier: FrontierEntry[];
  explored: string[];
  children: string[];
  pathSoFar: string[] | null;
  note: string | null;
}

export interface SearchResult {
  found: boolean;
  path: string[];
  cost: number;
  nodesExplored: number;
  steps: SearchStep[];
}

type ParentMap = Map<string, string | null>;

interface DlsFound {
  found: true;
  parentMap: ParentMap;
  cost: number;
}

interface DlsNotFound {
  found: false;
}

type DlsResult = DlsFound | DlsNotFound;

export class SearchAlgorithms {
  graph: GraphModel;

  constructor(graph: GraphModel) {
    this.graph = graph;
  }

  /**
   * BFS — Breadth-First Search
   */
  bfs(start: string, goal: string): SearchResult {
    const steps: SearchStep[] = [];
    const explored = new Set<string>();
    // Frontier: [{node, parent, cost, depth}]
    const frontier = [{ node: start, parent: null as string | null, cost: 0, depth: 0 }];
    // parentMap for path reconstruction
    const parentMap: ParentMap = new Map([[start, null]]);
    const costMap = new Map([[start, 0]]);
    let stepNum = 0;

    steps.push(this._step(++stepNum, `Initialize: Add start node [${start}] to frontier`, null,
      frontier.map(f => ({ node: f.node, cost: f.cost })), [], [], null, 'FIFO Queue'));

    while (frontier.length > 0) {
      const current = frontier.shift()!;
      if (explored.has(current.node)) continue;
      explored.add(current.node);

      const pathSoFar = this._reconstructPath(parentMap, current.node);
      const children = this.graph.getNeighbors(current.node).filter(n => !explored.has(n));

      steps.push(this._step(++stepNum,
        `Expand node [${current.node}]`,
        current.node,
        frontier.map(f => ({ node: f.node, cost: f.cost })),
        [...explored],
        children,
        pathSoFar,
        `Depth: ${current.depth}`
      ));

      if (current.node === goal) {
        return { found: true, path: pathSoFar, cost: costMap.get(goal) || 0,
          nodesExplored: explored.size, steps };
      }

      for (const neighbor of children) {
        if (!frontier.find(f => f.node === neighbor)) {
          const newCost = current.cost + this.graph.getEdgeWeight(current.node, neighbor);
          parentMap.set(neighbor, current.node);
          costMap.set(neighbor, newCost);
          frontier.push({ node: neighbor, parent: current.node, cost: newCost, depth: current.depth + 1 });
        }
      }

      steps.push(this._step(++stepNum,
        `After expanding [${current.node}]: Added ${children.filter(c => !explored.has(c)).length} child(ren) to frontier`,
        null,
        frontier.map(f => ({ node: f.node, cost: f.cost })),
        [...explored],
        children,
        null,
        `Frontier size: ${frontier.length}`
      ));
    }

    steps.push(this._step(++stepNum, 'Frontier empty — No solution found', null, [], [...explored], [], null, null));
    return { found: false, path: [], cost: 0, nodesExplored: explored.size, steps };
  }

  /**
   * DFS — Depth-First Search
   */
  dfs(start: string, goal: string): SearchResult {
    const steps: SearchStep[] = [];
    const explored = new Set<string>();
    const stack = [{ node: start, parent: null as string | null, cost: 0, depth: 0 }];
    const parentMap: ParentMap = new Map([[start, null]]);
    const costMap = new Map([[start, 0]]);
    let stepNum = 0;

    steps.push(this._step(++stepNum, `Initialize: Push start node [${start}] onto stack`, null,
      [{ node: start, cost: 0 }], [], [], null, 'LIFO Stack'));

    while (stack.length > 0) {
      const current = stack.pop()!;
      if (explored.has(current.node)) continue;
      explored.add(current.node);

      const pathSoFar = this._reconstructPath(parentMap, current.node);
      const children = this.graph.getNeighbors(current.node).filter(n => !explored.has(n));

      steps.push(this._step(++stepNum,
        `Pop & expand [${current.node}]`,
        current.node,
        stack.map(f => ({ node: f.node, cost: f.cost })),
        [...explored], children, pathSoFar, `Depth: ${current.depth}`
      ));

      if (current.node === goal) {
        return { found: true, path: pathSoFar, cost: costMap.get(goal) || 0,
          nodesExplored: explored.size, steps };
      }

      // Push in reverse order so leftmost neighbor is explored first
      for (const neighbor of [...children].reverse()) {
        const newCost = current.cost + this.graph.getEdgeWeight(current.node, neighbor);
        parentMap.set(neighbor, current.node);
        costMap.set(neighbor, newCost);
        stack.push({ node: neighbor, parent: current.node, cost: newCost, depth: current.depth + 1 });
      }

      steps.push(this._step(++stepNum,
        `Pushed ${children.length} child(ren) of [${current.node}] onto stack`,
        null,
        stack.map(f => ({ node: f.node, cost: f.cost })),
        [...explored], children, null, `Stack size: ${stack.length}`
      ));
    }

    steps.push(this._step(++stepNum, 'Stack empty — No solution found', null, [], [...explored], [], null, null));
    return { found: false, path: [], cost: 0, nodesExplored: explored.size, steps };
  }

  /**
   * UCS — Uniform Cost Search
   */
  ucs(start: string, goal: string): SearchResult {
    const steps: SearchStep[] = [];
    const explored = new Set<string>();
    // Priority queue: sorted by cost
    const frontier = [{ node: start, parent: null as string | null, cost: 0 }];
    const parentMap: ParentMap = new Map([[start, null]]);
    const costMap = new Map([[start, 0]]);
    let stepNum = 0;

    steps.push(this._step(++stepNum, `Initialize: Add start [${start}] to priority queue`, null,
      [{ node: start, cost: 0 }], [], [], null, 'Priority Queue (by g(n))'));

    while (frontier.length > 0) {
      frontier.sort((a, b) => a.cost - b.cost);
      const current = frontier.shift()!;
      if (explored.has(current.node)) continue;
      explored.add(current.node);

      const pathSoFar = this._reconstructPath(parentMap, current.node);
      const children = this.graph.getNeighbors(current.node);

      steps.push(this._step(++stepNum,
        `Dequeue lowest-cost node [${current.node}], g(n)=${current.cost}`,
        current.node,
        frontier.map(f => ({ node: f.node, cost: f.cost })),
        [...explored], children.filter(c => !explored.has(c)), pathSoFar,
        `Path cost g(n) = ${current.cost}`
      ));

      if (current.node === goal) {
        return { found: true, path: pathSoFar, cost: current.cost,
          nodesExplored: explored.size, steps };
      }

      for (const neighbor of children) {
        if (explored.has(neighbor)) continue;
        const newCost = current.cost + this.graph.getEdgeWeight(current.node, neighbor);
        const existing = frontier.find(f => f.node === neighbor);
        if (!existing) {
          parentMap.set(neighbor, current.node);
          costMap.set(neighbor, newCost);
          frontier.push({ node: neighbor, parent: current.node, cost: newCost });
        } else if (newCost < existing.cost) {
          existing.cost = newCost;
          existing.parent = current.node;
          parentMap.set(neighbor, current.node);
          costMap.set(neighbor, newCost);
        }
      }

      steps.push(this._step(++stepNum,
        `Updated frontier after expanding [${current.node}]`,
        null,
        frontier.map(f => ({ node: f.node, cost: f.cost })).sort((a,b) => a.cost - b.cost),
        [...explored], children.filter(c => !explored.has(c)), null,
        `Next to expand: ${frontier.length > 0 ? frontier.sort((a,b)=>a.cost-b.cost)[0].node : 'none'}`
      ));
    }

    steps.push(this._step(++stepNum, 'Frontier empty — No solution found', null, [], [...explored], [], null, null));
    return { found: false, path: [], cost: 0, nodesExplored: explored.size, steps };
  }

  /**
   * DLS — Depth-Limited Search
   */
  dls(start: string, goal: string, limit: number): SearchResult {
    const steps: SearchStep[] = [];
    let stepNum = 0;

    steps.push(this._step(++stepNum, `Initialize DLS with depth limit = ${limit}`, null,
      [{ node: start, cost: 0 }], [], [], null, `Max depth: ${limit}`));

    const counter = { stepNum };
    const exploredCounter = { nodesExplored: 0 };
    const result = this._dlsRecursive(start, goal, limit, 0, 0, new Map([[start, null]]),
      new Set(), new Set(), steps, counter, exploredCounter);

    if (result.found) {
      return {
        found: true,
        path: this._reconstructPath(result.parentMap, goal),
        cost: result.cost || 0,
        nodesExplored: exploredCounter.nodesExplored,
        steps
      };
    }
    return {
      found: false,
      path: [],
      cost: 0,
      nodesExplored: exploredCounter.nodesExplored,
      steps
    };
  }

  _dlsRecursive(
    node: string,
    goal: string,
    limit: number,
    depth: number,
    cost: number,
    parentMap: ParentMap,
    pathSet: Set<string>,
    explored: Set<string>,
    steps: SearchStep[],
    counter: { stepNum: number },
    exploredCounter: { nodesExplored: number },
  ): DlsResult {
    pathSet.add(node);
    explored.add(node);
    exploredCounter.nodesExplored++;
    const pathSoFar = this._reconstructPath(parentMap, node);
    const children = this.graph.getNeighbors(node).filter(n => !pathSet.has(n));

    steps.push(this._step(++counter.stepNum,
      `Visit [${node}] at depth ${depth}${depth === limit ? ' (LIMIT REACHED)' : ''}`,
      node,
      children.map(c => ({ node: c, cost: cost + this.graph.getEdgeWeight(node, c) })),
      [...explored],
      children,
      pathSoFar,
      `Depth: ${depth}/${limit}`
    ));

    if (node === goal) {
      return { found: true, parentMap: new Map(parentMap), cost };
    }

    if (depth >= limit) {
      steps.push(this._step(++counter.stepNum, `[${node}] at depth limit — backtrack`, null,
        [], [...explored], [], null, 'Depth limit reached'));
      pathSet.delete(node);
      return { found: false };
    }

    for (const child of children) {
      parentMap.set(child, node);
      const res = this._dlsRecursive(child, goal, limit, depth + 1,
        cost + this.graph.getEdgeWeight(node, child), parentMap, pathSet, explored, steps, counter, exploredCounter);
      if (res.found) return res;
      parentMap.delete(child);
    }

    pathSet.delete(node);
    return { found: false };
  }

  /**
   * IDS — Iterative Deepening Search
   */
  ids(start: string, goal: string): SearchResult {
    const allSteps: SearchStep[] = [];
    let totalNodesExplored = 0;
    let stepNum = 0;

    for (let limit = 0; limit <= this.graph.nodes.length; limit++) {
      allSteps.push(this._step(++stepNum, `=== IDS Iteration: depth limit = ${limit} ===`, null,
        [{ node: start, cost: 0 }], [], [], null, `Starting DLS with limit ${limit}`));

      const counter = { stepNum };
      const exploredCounter = { nodesExplored: 0 };
      const parentMap: ParentMap = new Map([[start, null]]);
      const explored = new Set<string>();
      const result = this._dlsRecursive(start, goal, limit, 0, 0, parentMap,
        new Set(), explored, allSteps, counter, exploredCounter);
      stepNum = counter.stepNum;
      totalNodesExplored += exploredCounter.nodesExplored;

      if (result.found) {
        return {
          found: true,
          path: this._reconstructPath(result.parentMap, goal),
          cost: result.cost || 0,
          nodesExplored: totalNodesExplored,
          steps: allSteps
        };
      }
    }

    return { found: false, path: [], cost: 0, nodesExplored: totalNodesExplored, steps: allSteps };
  }

  /**
   * GBFS — Greedy Best-First Search
   */
  gbfs(start: string, goal: string): SearchResult {
    const steps: SearchStep[] = [];
    const explored = new Set<string>();
    const frontier = [{ node: start, parent: null as string | null, cost: 0, h: this.graph.getHeuristic(start) }];
    const parentMap: ParentMap = new Map([[start, null]]);
    const costMap = new Map([[start, 0]]);
    let stepNum = 0;

    steps.push(this._step(++stepNum,
      `Initialize: Add start [${start}] with h(n)=${this.graph.getHeuristic(start)}`,
      null, [{ node: start, cost: 0, heuristic: this.graph.getHeuristic(start) }],
      [], [], null, 'Priority Queue (by h(n) only)'
    ));

    while (frontier.length > 0) {
      frontier.sort((a, b) => a.h - b.h);
      const current = frontier.shift()!;
      if (explored.has(current.node)) continue;
      explored.add(current.node);

      const pathSoFar = this._reconstructPath(parentMap, current.node);
      const children = this.graph.getNeighbors(current.node).filter(n => !explored.has(n));

      steps.push(this._step(++stepNum,
        `Expand [${current.node}] — h(n)=${current.h}`,
        current.node,
        frontier.map(f => ({ node: f.node, cost: f.cost, heuristic: f.h })),
        [...explored], children, pathSoFar,
        `Greedy: choose lowest h(n)`
      ));

      if (current.node === goal) {
        return { found: true, path: pathSoFar, cost: costMap.get(goal) || 0,
          nodesExplored: explored.size, steps };
      }

      for (const neighbor of children) {
        if (!frontier.find(f => f.node === neighbor)) {
          const newCost = current.cost + this.graph.getEdgeWeight(current.node, neighbor);
          parentMap.set(neighbor, current.node);
          costMap.set(neighbor, newCost);
          frontier.push({
            node: neighbor, parent: current.node,
            cost: newCost, h: this.graph.getHeuristic(neighbor)
          });
        }
      }

      steps.push(this._step(++stepNum,
        `Frontier after expanding [${current.node}]`,
        null,
        frontier.sort((a,b)=>a.h-b.h).map(f => ({ node: f.node, cost: f.cost, heuristic: f.h })),
        [...explored], children, null,
        `Next: ${frontier.length > 0 ? frontier[0].node : 'none'} with h=${frontier.length > 0 ? frontier[0].h : '-'}`
      ));
    }

    steps.push(this._step(++stepNum, 'Frontier empty — No solution found', null, [], [...explored], [], null, null));
    return { found: false, path: [], cost: 0, nodesExplored: explored.size, steps };
  }

  /**
   * A* — A-Star Search
   */
  astar(start: string, goal: string): SearchResult {
    const steps: SearchStep[] = [];
    const explored = new Set<string>();
    const gMap = new Map<string, number>([[start, 0]]);
    const frontier = [{
      node: start, parent: null as string | null,
      g: 0, h: this.graph.getHeuristic(start),
      f: this.graph.getHeuristic(start)
    }];
    const parentMap: ParentMap = new Map([[start, null]]);
    let stepNum = 0;

    steps.push(this._step(++stepNum,
      `Initialize A*: start [${start}], g=0, h=${this.graph.getHeuristic(start)}, f=${this.graph.getHeuristic(start)}`,
      null, [{ node: start, cost: 0, heuristic: this.graph.getHeuristic(start), f: this.graph.getHeuristic(start) }],
      [], [], null, 'Priority Queue (by f(n)=g(n)+h(n))'
    ));

    while (frontier.length > 0) {
      frontier.sort((a, b) => a.f - b.f);
      const current = frontier.shift()!;
      if (explored.has(current.node)) continue;
      explored.add(current.node);

      const pathSoFar = this._reconstructPath(parentMap, current.node);
      const children = this.graph.getNeighbors(current.node);

      steps.push(this._step(++stepNum,
        `Expand [${current.node}] — g=${current.g}, h=${current.h}, f=${current.f.toFixed(2)}`,
        current.node,
        frontier.map(f => ({ node: f.node, cost: f.g, heuristic: f.h, f: f.f })),
        [...explored], children, pathSoFar,
        `f(n) = g(n) + h(n) = ${current.g} + ${current.h} = ${current.f.toFixed(2)}`
      ));

      if (current.node === goal) {
        return { found: true, path: pathSoFar, cost: current.g,
          nodesExplored: explored.size, steps };
      }

      for (const neighbor of children) {
        const edgeW = this.graph.getEdgeWeight(current.node, neighbor);
        const newG = current.g + edgeW;
        const existingG = gMap.get(neighbor);

        if (existingG === undefined || newG < existingG) {
          // A better route may reopen a node when the heuristic is inconsistent.
          explored.delete(neighbor);
          gMap.set(neighbor, newG);
          parentMap.set(neighbor, current.node);
          const h = this.graph.getHeuristic(neighbor);
          const f = newG + h;
          const existing = frontier.find(e => e.node === neighbor);
          if (existing) {
            existing.g = newG; existing.h = h; existing.f = f;
            existing.parent = current.node;
          } else {
            frontier.push({ node: neighbor, parent: current.node, g: newG, h, f });
          }

          steps.push(this._step(++stepNum,
            `Update [${neighbor}]: g=${newG}, h=${h}, f=${f.toFixed(2)}`,
            null,
            [{ node: neighbor, cost: newG, heuristic: h, f }],
            [...explored], [neighbor], null,
            `Via [${current.node}], edge=${edgeW}`
          ));
        }
      }

      steps.push(this._step(++stepNum,
        `Frontier re-sorted after expanding [${current.node}]`,
        null,
        [...frontier].sort((a,b)=>a.f-b.f).map(f => ({ node: f.node, cost: f.g, heuristic: f.h, f: f.f })),
        [...explored], [], null,
        `Next: ${frontier.length > 0 ? [...frontier].sort((a,b)=>a.f-b.f)[0].node : 'none'} with f=${frontier.length > 0 ? [...frontier].sort((a,b)=>a.f-b.f)[0].f.toFixed(2) : '-'}`
      ));
    }

    steps.push(this._step(++stepNum, 'Frontier empty — No solution found', null, [], [...explored], [], null, null));
    return { found: false, path: [], cost: 0, nodesExplored: explored.size, steps };
  }

  // Helpers
  _reconstructPath(parentMap: ParentMap, node: string): string[] {
    const path: string[] = [];
    let cur: string | null | undefined = node;
    while (cur !== null && cur !== undefined) {
      path.unshift(cur);
      cur = parentMap.get(cur);
    }
    return path;
  }

  _step(
    stepNum: number,
    action: string,
    expanding: string | null,
    frontier: FrontierEntry[],
    explored: string[],
    children: string[],
    pathSoFar: string[] | null,
    note: string | null,
  ): SearchStep {
    return { stepNum, action, expanding, frontier: frontier || [], explored: explored || [],
      children: children || [], pathSoFar, note };
  }
}
