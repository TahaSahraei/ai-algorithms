import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../lib/createGraph';
import type { GraphModel, Position } from '../lib/graph';
import type { SearchStep } from '../lib/search';
import GraphLabels from './GraphLabels';
import type { Viewport } from './GraphLabels';

const COLORS = {
  default: '#65718d', start: '#34d399', goal: '#f87171',
  current: '#5b8dee', frontier: '#f59e0b', explored: '#64748b',
  child: '#f87171', path: '#34d399',
};

interface Disposable {
  dispose: () => void;
}

type PulseRing = THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;

interface GraphGroupData {
  resources?: Set<Disposable>;
  nodeMeshes?: THREE.Mesh[];
  pulseRings?: PulseRing[];
}

interface GraphSceneProps {
  graph: GraphModel;
  step: SearchStep | null;
  solutionPath: string[];
  startNode: string;
  goalNode: string;
  selectedAlgo: string;
  onPositionChange: (id: string, position: Position) => void;
}

function worldPosition(position: Position): THREE.Vector3 {
  return new THREE.Vector3(position.x - STAGE_WIDTH / 2, STAGE_HEIGHT / 2 - position.y, 0);
}

function addLine(group: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, color: string, radius: number, resources: Set<Disposable>): void {
  const direction = new THREE.Vector3().subVectors(to, from);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 8);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2 });
  const cylinder = new THREE.Mesh(geometry, material);
  cylinder.position.copy(from).add(to).multiplyScalar(0.5);
  cylinder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  group.add(cylinder);
  resources.add(geometry);
  resources.add(material);
}

function renderGraph(group: THREE.Group, graph: GraphModel, step: SearchStep | null, solutionPath: string[], startNode: string, goalNode: string): void {
  const data = group.userData as GraphGroupData;
  while (group.children.length) group.remove(group.children[0]);
  for (const resource of data.resources ?? []) resource.dispose();
  const resources = new Set<Disposable>();
  data.resources = resources;
  data.nodeMeshes = [];
  data.pulseRings = [];

  const frontier = new Set(step?.frontier.map((item) => item.node) ?? []);
  const explored = new Set(step?.explored ?? []);
  const children = new Set(step?.children ?? []);
  const path = new Set(solutionPath);

  for (const edge of graph.edges) {
    const source = graph.nodePositions.get(edge.from);
    const target = graph.nodePositions.get(edge.to);
    if (!source || !target) continue;
    const from = worldPosition(source);
    const to = worldPosition(target);
    const inPath = solutionPath.some((node, index) => index > 0 && (
      (solutionPath[index - 1] === edge.from && node === edge.to) ||
      (!graph.directed && solutionPath[index - 1] === edge.to && node === edge.from)
    ));
    const color = inPath ? COLORS.path : '#344058';
    const distance = from.distanceTo(to);
    if (distance < 1) continue;
    const direction = new THREE.Vector3().subVectors(to, from).normalize();
    const lineStart = from.clone().addScaledVector(direction, 24);
    const lineEnd = to.clone().addScaledVector(direction, graph.directed ? -30 : -24);
    lineStart.z = -6;
    lineEnd.z = -6;
    addLine(group, lineStart, lineEnd, color, inPath ? 3.4 : 1.6, resources);

    if (graph.directed) {
      const geometry = new THREE.ConeGeometry(7, 14, 12);
      const material = new THREE.MeshStandardMaterial({ color: inPath ? COLORS.path : '#6d7d99' });
      const arrow = new THREE.Mesh(geometry, material);
      arrow.position.copy(lineEnd);
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
      group.add(arrow);
      resources.add(geometry);
      resources.add(material);
    }

  }

  for (const node of graph.nodes) {
    const position = graph.nodePositions.get(node.id);
    if (!position) continue;
    const point = worldPosition(position);
    let color = COLORS.default;
    if (children.has(node.id)) color = COLORS.child;
    if (explored.has(node.id)) color = COLORS.explored;
    if (frontier.has(node.id)) color = COLORS.frontier;
    if (path.has(node.id)) color = COLORS.path;
    if (node.id === startNode) color = COLORS.start;
    if (node.id === goalNode) color = COLORS.goal;
    if (step?.expanding === node.id) color = COLORS.current;

    const geometry = new THREE.SphereGeometry(21, 32, 20);
    const material = new THREE.MeshStandardMaterial({
      color: '#192237', emissive: color, emissiveIntensity: 0.28,
      metalness: 0.28, roughness: 0.32,
    });
    const sphere = new THREE.Mesh(geometry, material);
    sphere.position.copy(point);
    sphere.userData.nodeId = node.id;
    group.add(sphere);
    data.nodeMeshes.push(sphere);
    resources.add(geometry);
    resources.add(material);

    const ringGeometry = new THREE.TorusGeometry(22.5, step?.expanding === node.id ? 3.2 : 2, 10, 48);
    const ringMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false });
    const ring: PulseRing = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.position.copy(point);
    ring.position.z = 7;
    group.add(ring);
    resources.add(ringGeometry);
    resources.add(ringMaterial);
    if (step?.expanding === node.id) data.pulseRings.push(ring);

  }
}

export default function GraphScene({ graph, step, solutionPath, startNode, goalNode, selectedAlgo, onPositionChange }: GraphSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ scene: THREE.Scene; camera: THREE.OrthographicCamera; renderer: THREE.WebGLRenderer; group: THREE.Group } | null>(null);
  const onPositionChangeRef = useRef(onPositionChange);
  const [error, setError] = useState(false);
  const [viewport, setViewport] = useState<Viewport>({ width: 0, height: 0, scale: 1 });
  onPositionChangeRef.current = onPositionChange;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setError(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute('aria-label', 'Interactive Three.js graph view');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-400, 400, 280, -280, 1, 1000);
    camera.position.set(0, 0, 300);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight('#ffffff', 1.4));
    const light = new THREE.PointLight('#8aaeff', 190000, 900);
    light.position.set(-200, 200, 250);
    scene.add(light);
    const grid = new THREE.GridHelper(1200, 48, '#283147', '#20283a');
    grid.rotation.x = Math.PI / 2;
    grid.position.z = -35;
    grid.material.transparent = true;
    grid.material.opacity = 0.28;
    scene.add(grid);
    const group = new THREE.Group();
    scene.add(group);
    sceneRef.current = { scene, camera, renderer, group };

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      const aspect = width / height;
      const viewWidth = Math.max(STAGE_WIDTH, STAGE_HEIGHT * aspect);
      const viewHeight = Math.max(STAGE_HEIGHT, STAGE_WIDTH / aspect);
      camera.left = -viewWidth / 2;
      camera.right = viewWidth / 2;
      camera.top = viewHeight / 2;
      camera.bottom = -viewHeight / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      setViewport({ width, height, scale: width / viewWidth });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const pointer = new THREE.Vector2();
    let drag: { id: string; offset: THREE.Vector3 } | null = null;
    const worldAt = (event: PointerEvent): THREE.Vector3 | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    };
    const pointerDown = (event: PointerEvent) => {
      worldAt(event);
      const intersections = raycaster.intersectObjects(groupChildren(group));
      if (!intersections.length) return;
      const mesh = intersections[0].object;
      const world = worldAt(event);
      if (!world) return;
      drag = { id: mesh.userData.nodeId as string, offset: new THREE.Vector3().subVectors(mesh.position, world) };
      renderer.domElement.setPointerCapture(event.pointerId);
      renderer.domElement.style.cursor = 'grabbing';
    };
    const pointerMove = (event: PointerEvent) => {
      if (!drag) return;
      const world = worldAt(event);
      if (!world) return;
      const x = Math.max(25, Math.min(STAGE_WIDTH - 25, world.x + drag.offset.x + STAGE_WIDTH / 2));
      const y = Math.max(25, Math.min(STAGE_HEIGHT - 25, STAGE_HEIGHT / 2 - world.y - drag.offset.y));
      onPositionChangeRef.current(drag.id, { x, y });
    };
    const pointerUp = () => { drag = null; renderer.domElement.style.cursor = 'grab'; };
    renderer.domElement.addEventListener('pointerdown', pointerDown);
    renderer.domElement.addEventListener('pointermove', pointerMove);
    renderer.domElement.addEventListener('pointerup', pointerUp);
    renderer.domElement.addEventListener('pointercancel', pointerUp);

    let frame = 0;
    const animate = (time: number) => {
      const rings = (group.userData as GraphGroupData).pulseRings ?? [];
      for (const ring of rings) {
        ring.material.opacity = 0.7 + 0.3 * Math.sin(time * 0.004);
        ring.scale.setScalar(1 + 0.1 * Math.sin(time * 0.004));
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', pointerDown);
      renderer.domElement.removeEventListener('pointermove', pointerMove);
      renderer.domElement.removeEventListener('pointerup', pointerUp);
      renderer.domElement.removeEventListener('pointercancel', pointerUp);
      for (const resource of (group.userData as GraphGroupData).resources ?? []) resource.dispose();
      grid.geometry.dispose();
      grid.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!sceneRef.current) return;
    renderGraph(sceneRef.current.group, graph, step, solutionPath, startNode, goalNode);
  }, [graph, step, solutionPath, startNode, goalNode]);

  return <div className="graph-scene" ref={containerRef} role="img" aria-label={`Graph with ${graph.nodes.length} nodes and ${graph.edges.length} edges`}>
    {error && <div className="webgl-error">WebGL is unavailable in this browser. The graph editor and search steps remain available.</div>}
    <GraphLabels graph={graph} step={step} startNode={startNode} goalNode={goalNode} selectedAlgo={selectedAlgo} viewport={viewport} />
  </div>;
}

function groupChildren(group: THREE.Group): THREE.Object3D[] {
  return (group.userData as GraphGroupData).nodeMeshes ?? [];
}
