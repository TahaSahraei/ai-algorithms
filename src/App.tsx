import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { SearchAlgorithms } from './lib/search';
import type { SearchResult, SearchStep } from './lib/search';
import { PRESETS } from './lib/presets';
import { cloneGraph, createPresetGraph, STAGE_HEIGHT, STAGE_WIDTH } from './lib/createGraph';
import type { GraphModel, Position } from './lib/graph';

type AlgorithmId = 'BFS' | 'DFS' | 'UCS' | 'DLS' | 'IDS' | 'GBFS' | 'ASTAR';
type AlgorithmType = 'uninformed' | 'informed';

interface AlgorithmInfo {
  id: AlgorithmId;
  label: string;
  type: AlgorithmType;
  name: string;
  detail: string;
}

interface SearchRun {
  algorithm: AlgorithmId;
  data: SearchResult;
}

const ALGORITHMS: AlgorithmInfo[] = [
  { id: 'BFS', label: 'BFS', type: 'uninformed', name: 'Breadth-first search', detail: 'Explores level by level with a FIFO queue.' },
  { id: 'DFS', label: 'DFS', type: 'uninformed', name: 'Depth-first search', detail: 'Follows one branch at a time with a stack.' },
  { id: 'UCS', label: 'UCS', type: 'uninformed', name: 'Uniform-cost search', detail: 'Expands the frontier node with the lowest path cost.' },
  { id: 'DLS', label: 'DLS', type: 'uninformed', name: 'Depth-limited search', detail: 'Stops exploring beyond a chosen depth.' },
  { id: 'IDS', label: 'IDS', type: 'uninformed', name: 'Iterative deepening', detail: 'Repeats depth-limited search with increasing limits.' },
  { id: 'GBFS', label: 'GBFS', type: 'informed', name: 'Greedy best-first search', detail: 'Chooses the node with the lowest heuristic estimate.' },
  { id: 'ASTAR', label: 'A*', type: 'informed', name: 'A* search', detail: 'Balances path cost and heuristic: f(n) = g(n) + h(n).' },
];

const PRESET_LABELS: Record<string, string> = { romania: 'Romania Map', simple: 'Simple Graph', tree: 'Binary Tree', grid: 'Grid 3×3' };
const EMPTY_PATH: string[] = [];
const GraphScene = lazy(() => import('./components/GraphScene'));

function Section({ title, color, children }: { title: string; color: string; children: ReactNode }) {
  return <section className="panel-section">
    <h2 className="section-title"><span className="dot" style={{ background: color }} />{title}</h2>
    {children}
  </section>;
}

function TagList({ values, type }: { values: string[]; type: string }) {
  return values.map((value, index) => <span className={`tag ${type}`} key={`${value}-${index}`}>{value}</span>);
}

interface StepCardProps {
  step: SearchStep;
  active: boolean;
  goal: boolean;
  onClick: () => void;
  innerRef: Ref<HTMLButtonElement> | null;
}

function StepCard({ step, active, goal, onClick, innerRef }: StepCardProps) {
  return <button ref={innerRef} type="button" className={`step-card ${active ? 'current' : ''} ${goal ? 'goal-found' : ''}`} onClick={onClick} aria-current={active ? 'step' : undefined}>
    <span className="step-header"><span className="step-num">STEP {step.stepNum}</span><span className="step-action">{step.action}</span></span>
    <span className="step-body">
      {step.expanding && <span className="step-row"><span className="step-lbl">Expanding:</span><span className="step-val"><span className="tag node">{step.expanding}</span></span></span>}
      {step.frontier.length > 0 && <span className="step-row"><span className="step-lbl">Frontier:</span><span className="step-val">{step.frontier.map((item, index) => <span className="tag frontier" key={`${item.node}-${index}`}>{item.node}<sub>{item.f !== undefined ? `f=${Number(item.f).toFixed(1)}` : item.cost !== undefined ? item.cost : ''}</sub></span>)}</span></span>}
      {step.children.length > 0 && <span className="step-row"><span className="step-lbl">Children:</span><span className="step-val"><TagList values={step.children} type="child" /></span></span>}
      {step.explored.length > 0 && <span className="step-row"><span className="step-lbl">Explored:</span><span className="step-val"><TagList values={step.explored} type="explored" /></span></span>}
      {step.pathSoFar && step.pathSoFar.length > 1 && <span className="step-row"><span className="step-lbl">Path so far:</span><span className="step-val"><TagList values={step.pathSoFar} type="path" /></span></span>}
      {step.note && <span className="step-row"><span className="step-lbl">Note:</span><span className="step-val note">{step.note}</span></span>}
    </span>
  </button>;
}

interface ResultsPanelProps {
  result: SearchRun | null;
  currentStep: SearchStep | null;
  stepIndex: number;
  onStepSelect: (index: number) => void;
}

function ResultsPanel({ result, currentStep, stepIndex, onStepSelect }: ResultsPanelProps) {
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [stepIndex, result]);

  const steps = result?.data.steps ?? [];
  const found = result?.data.found;
  const stats: [string, string | number][] = result ? [
    ['Algorithm', result.algorithm],
    ...(found ? [['Path cost', result.data.cost] as [string, number]] : []),
    ['Nodes explored', result.data.nodesExplored],
    ...(found ? [['Path length', `${result.data.path.length} nodes`] as [string, string]] : []),
    ['Total steps', steps.length],
  ] : [];

  return <aside id="right-panel" aria-label="Search results and steps">
    <div id="step-counter"><span className="counter-lbl">Step:</span><span className="counter-val">{result ? `${stepIndex + 1} / ${steps.length}` : '—'}</span><span className="counter-lbl" style={{ marginLeft: 12 }}>Nodes Explored:</span><span className="counter-val">{currentStep?.explored.length ?? 0}</span></div>
    {result && <div className="result-block visible" role="status">
      <div className={`result-title ${found ? 'success' : 'failure'}`}>{found ? '✓ Solution Found' : '✗ No Solution Found'}</div>
      <div>{stats.map(([label, value]) => <div className="result-stat" key={label}><span className="key">{label}</span><span className="val">{value}</span></div>)}</div>
      <div className="result-path">{found ? result.data.path.map((node, index) => <span className="path-part" key={`${node}-${index}`}><span className="tag path">{node}</span>{index < result.data.path.length - 1 && <span className="path-arrow">→</span>}</span>) : <span className="no-path">No path exists</span>}</div>
    </div>}
    <div id="step-log" aria-label="Search steps">
      {steps.length ? steps.map((step, index) => <StepCard key={step.stepNum} step={step} active={index === stepIndex} goal={Boolean(found) && step.expanding === result?.data.path.at(-1)} onClick={() => onStepSelect(index)} innerRef={index === stepIndex ? activeRef : null} />) : <div className="empty-steps"><span className="empty-icon">↗</span><strong>Ready to explore</strong><span>Choose an algorithm and press Run to inspect each decision.</span></div>}
    </div>
  </aside>;
}

export default function App() {
  const [graph, setGraph] = useState<GraphModel>(() => createPresetGraph('simple'));
  const [presetName, setPresetName] = useState('simple');
  const [selectedAlgo, setSelectedAlgo] = useState<AlgorithmId>('BFS');
  const [startNode, setStartNode] = useState(PRESETS.simple.start);
  const [goalNode, setGoalNode] = useState(PRESETS.simple.goal);
  const [dlsLimit, setDlsLimit] = useState(3);
  const [result, setResult] = useState<SearchRun | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(800);
  const [newNode, setNewNode] = useState('');
  const [edgeFrom, setEdgeFrom] = useState('A');
  const [edgeTo, setEdgeTo] = useState('B');
  const [edgeWeight, setEdgeWeight] = useState('1');
  const [toast, setToast] = useState('');

  const nodes = graph.nodes.map((node) => node.id);
  const currentStep = result?.data.steps[stepIndex] ?? null;
  const solutionPath = result?.data.found && stepIndex === result.data.steps.length - 1 ? result.data.path : EMPTY_PATH;
  const algorithmInfo = ALGORITHMS.find((algorithm) => algorithm.id === selectedAlgo) ?? ALGORITHMS[0];

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!playing || !result) return undefined;
    const timer = window.setInterval(() => {
      setStepIndex((index) => {
        if (index >= result.data.steps.length - 1) {
          setPlaying(false);
          return index;
        }
        return index + 1;
      });
    }, speed);
    return () => window.clearInterval(timer);
  }, [playing, result, speed]);

  function resetSearch() {
    setResult(null);
    setStepIndex(0);
    setPlaying(false);
  }

  function updateGraph(edit: (graph: GraphModel) => void) {
    setGraph((previous) => {
      const next = cloneGraph(previous);
      edit(next);
      return next;
    });
    resetSearch();
  }

  function loadPreset(name: string) {
    const preset = PRESETS[name];
    if (!preset) return;
    setGraph(createPresetGraph(name));
    setPresetName(name);
    setStartNode(preset.start);
    setGoalNode(preset.goal);
    setEdgeFrom(preset.nodes[0]);
    setEdgeTo(preset.nodes[1]);
    resetSearch();
    setToast(`Loaded ${PRESET_LABELS[name]}`);
  }

  function addNode() {
    const name = newNode.trim().toUpperCase();
    if (!name) { setToast('Enter a node name'); return; }
    if (nodes.includes(name)) { setToast(`Node ${name} already exists`); return; }
    updateGraph((next) => {
      next.addNode(name);
      const angle = next.nodes.length * 2.39996;
      next.nodePositions.set(name, { x: STAGE_WIDTH / 2 + 170 * Math.cos(angle), y: STAGE_HEIGHT / 2 + 150 * Math.sin(angle) });
    });
    if (!nodes.length) { setStartNode(name); setEdgeFrom(name); }
    if (nodes.length < 2) { setGoalNode(name); setEdgeTo(name); }
    setNewNode('');
    setPresetName('custom');
  }

  function removeNode(id: string) {
    const remaining = nodes.filter((node) => node !== id);
    updateGraph((next) => next.removeNode(id));
    if (startNode === id) setStartNode(remaining[0] ?? '');
    if (goalNode === id) setGoalNode(remaining.at(-1) ?? '');
    if (edgeFrom === id) setEdgeFrom(remaining[0] ?? '');
    if (edgeTo === id) setEdgeTo(remaining.at(-1) ?? '');
    setPresetName('custom');
  }

  function addEdge() {
    const weight = Number(edgeWeight);
    if (!nodes.includes(edgeFrom) || !nodes.includes(edgeTo) || edgeFrom === edgeTo) { setToast('Choose two different nodes'); return; }
    if (!Number.isFinite(weight) || weight <= 0) { setToast('Edge weight must be greater than zero'); return; }
    updateGraph((next) => next.addEdge(edgeFrom, edgeTo, weight));
    setPresetName('custom');
  }

  function runAlgorithm() {
    if (!startNode || !goalNode || nodes.length < 2) { setToast('Add at least two nodes and choose start and goal'); return; }
    if (startNode === goalNode) { setToast('Start and goal must be different'); return; }
    const algorithms = new SearchAlgorithms(graph);
    try {
      const runners: Record<AlgorithmId, () => SearchResult> = {
        BFS: () => algorithms.bfs(startNode, goalNode),
        DFS: () => algorithms.dfs(startNode, goalNode),
        UCS: () => algorithms.ucs(startNode, goalNode),
        DLS: () => algorithms.dls(startNode, goalNode, dlsLimit),
        IDS: () => algorithms.ids(startNode, goalNode),
        GBFS: () => algorithms.gbfs(startNode, goalNode),
        ASTAR: () => algorithms.astar(startNode, goalNode),
      };
      const data = runners[selectedAlgo]();
      setResult({ algorithm: selectedAlgo, data });
      setStepIndex(0);
      setPlaying(false);
      setToast(`${selectedAlgo}: ${data.steps.length} steps, ${data.nodesExplored} explored`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setToast(`Search failed: ${message}`);
    }
  }

  function moveStep(index: number) {
    setPlaying(false);
    setStepIndex(Math.max(0, Math.min(index, (result?.data.steps.length ?? 1) - 1)));
  }

  return <div id="app">
    <header>
      <div className="brand"><span className="brand-mark">◈</span><div><div className="logo">AI <span>Search Lab</span></div><div className="subtitle">Interactive graph algorithms</div></div></div>
      <div className="spacer" />
      <span className="built-by">Built by Taha Sahraei</span>
      <span className="algo-badge">{algorithmInfo.label}</span>
    </header>

    <aside id="left-panel" aria-label="Algorithm and graph controls">
      <Section title="Algorithm" color="var(--accent)">
        <div className="algo-grid">{ALGORITHMS.map((algorithm) => <button key={algorithm.id} type="button" className={`algo-btn ${algorithm.type === 'informed' ? 'informed' : ''} ${algorithm.id === selectedAlgo ? 'active' : ''}`} onClick={() => { setSelectedAlgo(algorithm.id); resetSearch(); }} aria-pressed={algorithm.id === selectedAlgo}>{algorithm.label} <span className={`algo-tag ${algorithm.type}`}>{algorithm.type}</span></button>)}</div>
        <div className="algorithm-detail"><strong>{algorithmInfo.name}</strong><span>{algorithmInfo.detail}</span></div>
        {selectedAlgo === 'DLS' && <div className="param-row"><label htmlFor="dls-limit">Depth limit</label><input id="dls-limit" type="number" min="0" max="20" value={dlsLimit} onChange={(event) => { setDlsLimit(Math.max(0, Math.min(20, Number(event.target.value) || 0))); resetSearch(); }} /></div>}
      </Section>

      <Section title="Start / Goal State" color="var(--accent3)">
        <div className="state-row"><label htmlFor="start-select">Start</label><select id="start-select" value={startNode} onChange={(event) => { setStartNode(event.target.value); resetSearch(); }}><option value="">Select node</option>{nodes.map((id) => <option key={id} value={id}>{id}</option>)}</select></div>
        <div className="state-row"><label htmlFor="goal-select">Goal</label><select id="goal-select" value={goalNode} onChange={(event) => { setGoalNode(event.target.value); resetSearch(); }}><option value="">Select node</option>{nodes.map((id) => <option key={id} value={id}>{id}</option>)}</select></div>
      </Section>

      <Section title="Run" color="var(--accent3)">
        <div className="run-controls">
          <button type="button" className="btn-run" onClick={runAlgorithm}>▶ Run Algorithm</button>
          <div className="step-controls"><button type="button" className="btn-step" disabled={!result || stepIndex === 0} onClick={() => moveStep(stepIndex - 1)}>◀ Prev</button><button type="button" className={`btn-step ${playing ? '' : 'play'}`} disabled={!result || stepIndex === result.data.steps.length - 1} onClick={() => setPlaying(!playing)}>{playing ? '⏸ Pause' : '⚡ Auto'}</button><button type="button" className="btn-step" disabled={!result || stepIndex === result.data.steps.length - 1} onClick={() => moveStep(stepIndex + 1)}>Next ▶</button></div>
          <div className="step-controls"><button type="button" className="btn-step reset" onClick={resetSearch}>↺ Reset</button></div>
          <div className="speed-row"><label htmlFor="speed-range">Speed</label><input id="speed-range" type="range" min="100" max="2000" step="100" value={2100 - speed} onChange={(event) => setSpeed(2100 - Number(event.target.value))} /><output className="speed-val" htmlFor="speed-range">{speed}ms</output></div>
        </div>
      </Section>

      <Section title="Presets" color="var(--warn)"><div className="preset-grid">{Object.entries(PRESET_LABELS).map(([id, label]) => <button className={`preset-btn ${presetName === id ? 'selected' : ''}`} type="button" key={id} onClick={() => loadPreset(id)}>{label}</button>)}</div></Section>

      <Section title="Graph Editor — Nodes" color="var(--accent2)">
        <div className="graph-controls"><button className="btn-sm" type="button" onClick={() => updateGraph((next) => next.autoLayout(STAGE_WIDTH, STAGE_HEIGHT))}>⟳ Re-Layout</button><button className="btn-sm danger" type="button" onClick={() => { if (window.confirm('Clear the entire graph?')) { updateGraph((next) => { next.nodes = []; next.edges = []; next.nodePositions.clear(); next.heuristics.clear(); }); setStartNode(''); setGoalNode(''); setEdgeFrom(''); setEdgeTo(''); setPresetName('custom'); } }}>⌫ Clear All</button></div>
        <div className="node-list">{nodes.map((id) => <div className="node-item" key={id}><span className={`node-circle ${id === startNode ? 'start' : id === goalNode ? 'goal' : ''}`}>{id.slice(0, 1)}</span><span className="node-name">{id}{id === startNode && <small className="start-label"> (start)</small>}{id === goalNode && <small className="goal-label"> (goal)</small>}</span><button type="button" className="icon-btn del" aria-label={`Delete node ${id}`} title={`Delete ${id}`} onClick={() => removeNode(id)}>✕</button></div>)}</div>
        <form className="add-form" onSubmit={(event) => { event.preventDefault(); addNode(); }}><input aria-label="New node name" type="text" value={newNode} onChange={(event) => setNewNode(event.target.value)} placeholder="Node name" maxLength={20} /><button className="btn-add" type="submit">+ Node</button></form>
      </Section>

      <Section title="Graph Editor — Edges" color="var(--accent2)">
        <div className="edge-list">{graph.edges.map((edge) => <div className="edge-item" key={`${edge.from}-${edge.to}`}><span>{edge.from}</span><span className="arrow">{graph.directed ? '→' : '↔'}</span><span>{edge.to}</span><span className="weight">{edge.weight}</span><button type="button" className="icon-btn del" aria-label={`Delete edge ${edge.from} to ${edge.to}`} onClick={() => { updateGraph((next) => next.removeEdge(edge.from, edge.to)); setPresetName('custom'); }}>✕</button></div>)}</div>
        <form className="add-form" onSubmit={(event) => { event.preventDefault(); addEdge(); }}><select aria-label="Edge from" value={edgeFrom} onChange={(event) => setEdgeFrom(event.target.value)}><option value="">From</option>{nodes.map((id) => <option key={id} value={id}>{id}</option>)}</select><select aria-label="Edge to" value={edgeTo} onChange={(event) => setEdgeTo(event.target.value)}><option value="">To</option>{nodes.map((id) => <option key={id} value={id}>{id}</option>)}</select><input aria-label="Edge weight" type="number" min="0.01" step="any" value={edgeWeight} onChange={(event) => setEdgeWeight(event.target.value)} /><button className="btn-add" type="submit">+ Edge</button></form>
        <label className="directed-row"><span>Directed graph</span><input type="checkbox" checked={graph.directed} onChange={(event) => { updateGraph((next) => { next.directed = event.target.checked; if (!next.directed) { const edges = [...next.edges]; next.edges = []; for (const edge of edges) next.addEdge(edge.from, edge.to, edge.weight); } }); setPresetName('custom'); }} /></label>
      </Section>

      <Section title="Heuristic h(n)" color="var(--accent2)"><p className="section-hint">Used by GBFS and A*</p><div className="heuristic-list">{nodes.map((id) => <label className="heuristic-item" key={id}><span className="h-node">{id}</span><span className="h-label">h({id}) =</span><input type="number" min="0" step="0.5" value={graph.getHeuristic(id)} onChange={(event) => { updateGraph((next) => next.setHeuristic(id, Math.max(0, Number(event.target.value) || 0))); setPresetName('custom'); }} /></label>)}</div></Section>
    </aside>

    <main id="center-panel">
      <div id="canvas-wrapper"><Suspense fallback={<div className="graph-loading" role="status">Loading 3D graph…</div>}><GraphScene graph={graph} step={currentStep} solutionPath={solutionPath} startNode={startNode} goalNode={goalNode} selectedAlgo={selectedAlgo} onPositionChange={(id: string, position: Position) => setGraph((previous) => { const next = cloneGraph(previous); next.nodePositions.set(id, position); return next; })} /></Suspense><div className="canvas-tip">Drag nodes to arrange the graph</div></div>
      <div className="legend">{[['start', 'Start'], ['goal', 'Goal'], ['current', 'Expanding'], ['frontier', 'Frontier'], ['explored', 'Explored'], ['path', 'Solution Path']].map(([key, label]) => <div className="legend-item" key={key}><span className={`legend-dot ${key}`} />{label}</div>)}</div>
    </main>
    <ResultsPanel result={result} currentStep={currentStep} stepIndex={stepIndex} onStepSelect={moveStep} />
    <div id="toast" className={toast ? 'show' : ''} role="status" aria-live="polite">{toast}</div>
  </div>;
}
