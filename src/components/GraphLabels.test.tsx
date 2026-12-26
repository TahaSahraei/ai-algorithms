import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import GraphLabels, { projectGraphPosition } from './GraphLabels';
import { createPresetGraph } from '../lib/createGraph';
import type { SearchStep } from '../lib/search';

describe('graph labels', () => {
  it('shows node names, edge weights, and heuristic values before a search starts', () => {
    const graph = createPresetGraph('simple');
    const html = renderToStaticMarkup(React.createElement(GraphLabels, {
      graph, step: null, startNode: 'A', goalNode: 'F', selectedAlgo: 'BFS',
      viewport: { width: 800, height: 560, scale: 1 },
    }));

    for (const node of graph.nodes) {
      expect(html).toContain(`graph-node-name`);
      expect(html).toContain(`>${node.id}</span>`);
    }
    expect(html).toContain('h=10');
    expect(html).toContain('h=7');
    expect(html).toContain('h=8');
    expect(html).toContain('h=0');
    expect(html).toContain('graph-weight-label');
    expect(html).toContain('>4</span>');
  });

  it('keeps labels aligned with graph positions at a smaller viewport', () => {
    expect(projectGraphPosition({ x: 200, y: 280 }, { width: 400, height: 320, scale: 0.5 }))
      .toEqual({ x: 100, y: 160 });
  });

  it('shows frontier scores and zero heuristics for informed search', () => {
    const graph = createPresetGraph('simple');
    const step: SearchStep = {
      stepNum: 1,
      action: 'Expand',
      expanding: null,
      frontier: [{ node: 'B', cost: 4, f: 11 }],
      explored: [],
      children: [],
      pathSoFar: null,
      note: null,
    };
    const html = renderToStaticMarkup(React.createElement(GraphLabels, {
      graph,
      step,
      startNode: 'A', goalNode: 'F', selectedAlgo: 'ASTAR',
      viewport: { width: 800, height: 560, scale: 1 },
    }));
    expect(html).toContain('f=11.0');
    expect(html).toContain('h=0');
  });
});
