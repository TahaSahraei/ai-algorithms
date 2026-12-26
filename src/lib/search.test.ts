import { describe, expect, it } from 'vitest';
import { GraphModel } from './graph';
import { SearchAlgorithms } from './search';
import { createPresetGraph } from './createGraph';

describe('search algorithms', () => {
  it('finds a route on the simple preset with every algorithm', () => {
    const graph = createPresetGraph('simple');
    const search = new SearchAlgorithms(graph);
    const runners = {
      bfs: () => search.bfs('A', 'F'),
      dfs: () => search.dfs('A', 'F'),
      ucs: () => search.ucs('A', 'F'),
      dls: () => search.dls('A', 'F', 3),
      ids: () => search.ids('A', 'F'),
      gbfs: () => search.gbfs('A', 'F'),
      astar: () => search.astar('A', 'F'),
    };
    for (const [name, run] of Object.entries(runners)) {
      const result = run();
      expect(result.found, name).toBe(true);
      expect(result.path[0], name).toBe('A');
      expect(result.path.at(-1), name).toBe('F');
      expect(result.steps.length, name).toBeGreaterThan(0);
      const actualCost = result.path.slice(1).reduce((cost, node, index) =>
        cost + graph.getEdgeWeight(result.path[index], node), 0);
      expect(result.cost, name).toBe(actualCost);
    }
  });

  it('finds the least-cost route with UCS and A* on the simple graph', () => {
    const search = new SearchAlgorithms(createPresetGraph('simple'));
    for (const result of [search.ucs('A', 'F'), search.astar('A', 'F')]) {
      expect(result.path).toEqual(['A', 'B', 'E', 'F']);
      expect(result.cost).toBe(8);
    }
  });

  it('runs all strategies across the bundled graph presets', () => {
    for (const name of ['simple', 'tree', 'grid', 'romania']) {
      const graph = createPresetGraph(name);
      const start = graph.nodes[0].id;
      const goal = graph.nodes.at(-1)!.id;
      const search = new SearchAlgorithms(graph);
      const runners = {
        bfs: () => search.bfs(start, goal),
        dfs: () => search.dfs(start, goal),
        ucs: () => search.ucs(start, goal),
        gbfs: () => search.gbfs(start, goal),
        astar: () => search.astar(start, goal),
      };
      for (const [algorithm, run] of Object.entries(runners)) {
        const result = run();
        expect(result.found, `${name}/${algorithm}`).toBe(true);
        expect(result.path[0]).toBe(start);
        expect(result.path.at(-1)).toBe(goal);
        expect(result.steps.map((step) => step.stepNum)).toEqual(
          Array.from({ length: result.steps.length }, (_, index) => index + 1),
        );
      }
    }
  });

  it('lets depth-limited search revisit a node through a shallower route', () => {
    const graph = new GraphModel();
    for (const id of ['A', 'B', 'C', 'G']) graph.addNode(id);
    graph.addEdge('A', 'B', 1);
    graph.addEdge('A', 'C', 2);
    graph.addEdge('B', 'C', 1);
    graph.addEdge('C', 'G', 5);
    const search = new SearchAlgorithms(graph);
    const result = search.dls('A', 'G', 2);
    expect(result.path).toEqual(['A', 'C', 'G']);
    expect(result.cost).toBe(7);
    expect(search.ids('A', 'G').path).toEqual(['A', 'C', 'G']);
  });

  it('reopens a better A* route with an inconsistent admissible heuristic', () => {
    const graph = new GraphModel();
    graph.directed = true;
    for (const id of ['S', 'A', 'B', 'C', 'G']) graph.addNode(id);
    graph.addEdge('S', 'A', 2);
    graph.addEdge('S', 'B', 2);
    graph.addEdge('A', 'C', 1);
    graph.addEdge('B', 'C', 0.1);
    graph.addEdge('C', 'G', 100);
    graph.setHeuristic('B', 100);
    const result = new SearchAlgorithms(graph).astar('S', 'G');
    expect(result.path).toEqual(['S', 'B', 'C', 'G']);
    expect(result.cost).toBeCloseTo(102.1);
  });

  it('respects direction and reports no path when the goal is unreachable', () => {
    const graph = new GraphModel();
    graph.directed = true;
    graph.addNode('A');
    graph.addNode('B');
    graph.addEdge('A', 'B', 4);
    const result = new SearchAlgorithms(graph).bfs('B', 'A');
    expect(result.found).toBe(false);
    expect(result.path).toEqual([]);
  });
});

describe('graph editing', () => {
  it('replaces an undirected edge regardless of its entered order', () => {
    const graph = new GraphModel();
    graph.addNode('A');
    graph.addNode('B');
    graph.addEdge('A', 'B', 2);
    graph.addEdge('B', 'A', 3);
    expect(graph.edges).toHaveLength(1);
    expect(graph.getEdgeWeight('A', 'B')).toBe(3);
  });
});
