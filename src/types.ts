export type Mode = 'run' | 'seal' | 'sieve';

export interface StageCfg {
  id: string;
  title: string;
  region: number;
  mode: Mode;
  intro: string;
  d: number; // tingkat kesulitan
  // Lompat & Lari
  rows?: number; maxN?: number; gap?: number; move?: number; crumble?: number;
  // Segel Faktorisasi
  seal?: number; drones?: number; droneSpeed?: number;
  // Menara Saringan
  keys?: number[]; sieveN?: number; spawn?: number; speed?: number;
}

export interface CharDef {
  id: string; name: string; desc: string;
  body: number; accent: number; trail: number;
  speed: number; jump: number; reach: number;
  kind: 'explorer' | 'jumper' | 'light' | 'shadow';
}

export interface SieveHud { start: number; end: number; crossed: boolean[]; key: number }

export interface HudState {
  title: string; goal: string; lines: string[]; progress: number;
  lives: number; maxLives: number; coins: number; time: number;
  sieve?: SieveHud;
}

export interface StageResult { win: boolean; stars: number; coins: number; time: number; note: string }

export interface Progress {
  name: string; charId: string; coins: number;
  stars: Record<string, number>;
  bestSurvive: number; muted: boolean; played: boolean;
}
