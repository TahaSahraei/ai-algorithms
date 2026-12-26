import type { GraphModel } from './graph';

export interface PresetEdge {
  from: string;
  to: string;
  w: number;
}

export interface Preset {
  nodes: string[];
  edges: PresetEdge[];
  heuristics: Record<string, number>;
  start: string;
  goal: string;
}

export const PRESETS: Record<string, Preset> = {
  simple: {
    nodes: ['A','B','C','D','E','F'],
    edges: [
      {from:'A',to:'B',w:4},{from:'A',to:'C',w:2},
      {from:'B',to:'D',w:5},{from:'B',to:'E',w:1},
      {from:'C',to:'E',w:8},{from:'C',to:'F',w:10},
      {from:'D',to:'F',w:2},{from:'E',to:'F',w:3}
    ],
    heuristics: {A:10,B:7,C:8,D:3,E:4,F:0},
    start: 'A', goal: 'F'
  },
  romania: {
    nodes: ['Arad','Zerind','Oradea','Timisoara','Lugoj','Mehadia','Drobeta','Craiova','Rimnicu','Sibiu','Fagaras','Pitesti','Bucharest'],
    edges: [
      {from:'Arad',to:'Zerind',w:75},{from:'Arad',to:'Timisoara',w:118},{from:'Arad',to:'Sibiu',w:140},
      {from:'Zerind',to:'Oradea',w:71},{from:'Oradea',to:'Sibiu',w:151},
      {from:'Timisoara',to:'Lugoj',w:111},{from:'Lugoj',to:'Mehadia',w:70},
      {from:'Mehadia',to:'Drobeta',w:75},{from:'Drobeta',to:'Craiova',w:120},
      {from:'Craiova',to:'Pitesti',w:138},{from:'Craiova',to:'Rimnicu',w:146},
      {from:'Rimnicu',to:'Sibiu',w:80},{from:'Rimnicu',to:'Pitesti',w:97},
      {from:'Sibiu',to:'Fagaras',w:99},{from:'Fagaras',to:'Bucharest',w:211},
      {from:'Pitesti',to:'Bucharest',w:101}
    ],
    heuristics: {
      Arad:366,Zerind:374,Oradea:380,Timisoara:329,Lugoj:244,
      Mehadia:241,Drobeta:242,Craiova:160,Rimnicu:193,Sibiu:253,
      Fagaras:176,Pitesti:100,Bucharest:0
    },
    start: 'Arad', goal: 'Bucharest'
  },
  tree: {
    nodes: ['A','B','C','D','E','F','G'],
    edges: [
      {from:'A',to:'B',w:1},{from:'A',to:'C',w:1},
      {from:'B',to:'D',w:1},{from:'B',to:'E',w:1},
      {from:'C',to:'F',w:1},{from:'C',to:'G',w:1}
    ],
    heuristics: {A:3,B:2,C:2,D:1,E:1,F:1,G:0},
    start: 'A', goal: 'G'
  },
  grid: {
    nodes: ['1','2','3','4','5','6','7','8','9'],
    edges: [
      {from:'1',to:'2',w:1},{from:'2',to:'3',w:1},
      {from:'4',to:'5',w:1},{from:'5',to:'6',w:1},
      {from:'7',to:'8',w:1},{from:'8',to:'9',w:1},
      {from:'1',to:'4',w:1},{from:'4',to:'7',w:1},
      {from:'2',to:'5',w:1},{from:'5',to:'8',w:1},
      {from:'3',to:'6',w:1},{from:'6',to:'9',w:1}
    ],
    heuristics: {'1':4,'2':3,'3':2,'4':3,'5':2,'6':1,'7':2,'8':1,'9':0},
    start: '1', goal: '9'
  }
};

type Point = [number, number];

export function applyPresetLayout(name: string, graph: GraphModel, canvasW: number, canvasH: number): void {
  const cx = canvasW / 2, cy = canvasH / 2;
  const layouts: Record<string, Record<string, Point> | null> = {
    simple: {
      A:[cx-200,cy], B:[cx-80,cy-100], C:[cx-80,cy+100],
      D:[cx+60,cy-100], E:[cx+60,cy+100], F:[cx+200,cy]
    },
    romania: null, // auto-layout
    tree: {
      A:[cx,cy-160], B:[cx-120,cy-40], C:[cx+120,cy-40],
      D:[cx-200,cy+100], E:[cx-60,cy+100], F:[cx+60,cy+100], G:[cx+200,cy+100]
    },
    grid: {
      '1':[cx-140,cy-100],'2':[cx,cy-100],'3':[cx+140,cy-100],
      '4':[cx-140,cy],'5':[cx,cy],'6':[cx+140,cy],
      '7':[cx-140,cy+100],'8':[cx,cy+100],'9':[cx+140,cy+100]
    }
  };
  const layout = layouts[name];
  if (layout) {
    for (const [id, [x, y]] of Object.entries(layout)) {
      graph.nodePositions.set(id, { x, y });
    }
  } else {
    graph.autoLayout(canvasW, canvasH);
  }
}
