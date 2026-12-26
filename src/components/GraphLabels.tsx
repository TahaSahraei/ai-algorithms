import { STAGE_HEIGHT, STAGE_WIDTH } from '../lib/createGraph';
import type { GraphModel, Position } from '../lib/graph';
import type { SearchStep } from '../lib/search';

export interface Viewport {
  width: number;
  height: number;
  scale: number;
}

interface GraphLabelsProps {
  graph: GraphModel;
  step: SearchStep | null;
  startNode: string;
  goalNode: string;
  selectedAlgo: string;
  viewport: Viewport;
}

export function projectGraphPosition(position: Position, viewport: Viewport): Position {
  return {
    x: viewport.width / 2 + (position.x - STAGE_WIDTH / 2) * viewport.scale,
    y: viewport.height / 2 + (position.y - STAGE_HEIGHT / 2) * viewport.scale,
  };
}

export default function GraphLabels({ graph, step, startNode, goalNode, selectedAlgo, viewport }: GraphLabelsProps) {
  if (!viewport.width || !viewport.height) return null;

  const informed = selectedAlgo === 'GBFS' || selectedAlgo === 'ASTAR';
  const above = Math.max(28, 38 * viewport.scale);
  const below = Math.max(30, 38 * viewport.scale);

  return <div className="graph-label-layer" aria-hidden="true">
    {graph.edges.map((edge) => {
      const from = graph.nodePositions.get(edge.from);
      const to = graph.nodePositions.get(edge.to);
      if (!from || !to) return null;
      const point = projectGraphPosition({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, viewport);
      return <span key={`${edge.from}-${edge.to}`} className="graph-weight-label" style={{ left: point.x, top: point.y }}>{edge.weight}</span>;
    })}
    {graph.nodes.map((node) => {
      const position = graph.nodePositions.get(node.id);
      if (!position) return null;
      const point = projectGraphPosition(position, viewport);
      const heuristic = graph.getHeuristic(node.id);
      const entry = step?.frontier.find((item) => item.node === node.id);
      const marker = node.id === startNode ? 'S' : node.id === goalNode ? 'G' : null;
      const frontierValue = entry
        ? entry.f !== undefined ? `f=${Number(entry.f).toFixed(1)}` : `g=${entry.cost}`
        : null;

      return <span className="graph-node-label-group" key={node.id}>
        <span className={`graph-node-name ${node.id.length > 8 ? 'long' : ''}`} style={{ left: point.x, top: point.y }}>{node.id}</span>
        <span className={`graph-heuristic-label ${informed ? 'active' : ''}`} style={{ left: point.x, top: point.y + below }}>h={heuristic}</span>
        {frontierValue && <span className="graph-frontier-label" style={{ left: point.x, top: point.y - above }}>{frontierValue}</span>}
        {marker && <span className={`graph-marker-label ${marker === 'S' ? 'start' : 'goal'}`} style={{ left: point.x, top: point.y - above - (frontierValue ? 17 : 0) }}>{marker}</span>}
      </span>;
    })}
  </div>;
}
