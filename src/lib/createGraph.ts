import { GraphModel } from './graph';
import { PRESETS, applyPresetLayout } from './presets';

export const STAGE_WIDTH = 800;
export const STAGE_HEIGHT = 560;

export function cloneGraph(graph: GraphModel): GraphModel {
  const next = new GraphModel();
  next.nodes = graph.nodes.map((node) => ({ ...node }));
  next.edges = graph.edges.map((edge) => ({ ...edge }));
  next.directed = graph.directed;
  next.heuristics = new Map(graph.heuristics);
  next.nodePositions = new Map(
    [...graph.nodePositions].map(([id, position]) => [id, { ...position }]),
  );
  return next;
}

export function createPresetGraph(name: string): GraphModel {
  const preset = PRESETS[name];
  if (!preset) throw new Error(`Unknown preset: ${name}`);
  const graph = new GraphModel();
  for (const id of preset.nodes) graph.addNode(id);
  for (const edge of preset.edges) graph.addEdge(edge.from, edge.to, edge.w);
  for (const [id, heuristic] of Object.entries(preset.heuristics)) {
    graph.setHeuristic(id, heuristic);
  }
  applyPresetLayout(name, graph, STAGE_WIDTH, STAGE_HEIGHT);
  return graph;
}
