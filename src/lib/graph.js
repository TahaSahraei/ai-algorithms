/** @typedef {{ id: string }} Node */
/** @typedef {{ from: string, to: string, weight: number }} Edge */

export class GraphModel {
  constructor() {
    /** @type {Map<string, {x:number,y:number}>} */
    this.nodePositions = new Map();
    /** @type {Node[]} */
    this.nodes = [];
    /** @type {Edge[]} */
    this.edges = [];
    this.directed = false;
    /** @type {Map<string, number>} */
    this.heuristics = new Map();
  }

  addNode(id) {
    if (this.nodes.find(n => n.id === id)) return false;
    this.nodes.push({ id });
    this.heuristics.set(id, 0);
    return true;
  }

  removeNode(id) {
    this.nodes = this.nodes.filter(n => n.id !== id);
    this.edges = this.edges.filter(e => e.from !== id && e.to !== id);
    this.nodePositions.delete(id);
    this.heuristics.delete(id);
  }

  addEdge(from, to, weight) {
    const numericWeight = Number(weight);
    if (from === to || !this.nodes.some(n => n.id === from) ||
        !this.nodes.some(n => n.id === to) ||
        !Number.isFinite(numericWeight) || numericWeight <= 0) {
      throw new Error('An edge needs two different nodes and a positive weight');
    }
    // An undirected pair represents one edge, regardless of input order.
    this.edges = this.edges.filter(e => !(
      (e.from === from && e.to === to) ||
      (!this.directed && e.from === to && e.to === from)
    ));
    this.edges.push({ from, to, weight: numericWeight });
    return true;
  }

  removeEdge(from, to) {
    this.edges = this.edges.filter(e => !(
      (e.from === from && e.to === to) ||
      (!this.directed && e.from === to && e.to === from)
    ));
  }

  /** @returns {string[]} */
  getNeighbors(nodeId) {
    const result = [];
    for (const e of this.edges) {
      if (e.from === nodeId) result.push(e.to);
      if (!this.directed && e.to === nodeId) result.push(e.from);
    }
    return [...new Set(result)];
  }

  getEdgeWeight(from, to) {
    const e = this.edges.find(e =>
      (e.from === from && e.to === to) ||
      (!this.directed && e.from === to && e.to === from)
    );
    return e ? e.weight : Infinity;
  }

  getHeuristic(nodeId) {
    return this.heuristics.get(nodeId) || 0;
  }

  setHeuristic(nodeId, value) {
    this.heuristics.set(nodeId, parseFloat(value) || 0);
  }

  autoLayout(width, height) {
    const n = this.nodes.length;
    if (n === 0) return;
    const cx = width / 2, cy = height / 2;
    const r = Math.min(width, height) * 0.35;
    this.nodes.forEach((node, i) => {
      const angle = (2 * Math.PI * i / n) - Math.PI / 2;
      this.nodePositions.set(node.id, {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle)
      });
    });
  }

  setPositionIfMissing(nodeId, x, y) {
    if (!this.nodePositions.has(nodeId)) {
      this.nodePositions.set(nodeId, { x, y });
    }
  }
}


