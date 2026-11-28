import type { StageCfg } from './types';
import { pick, rnd } from './mathx';

export const REGIONS = [
  { name: 'Lembah Lompatan Prima', icon: '🌿', desc: 'Loncati pijakan bilangan prima menuju portal.' },
  { name: 'Benteng Faktorisasi', icon: '🏰', desc: 'Pecahkan segel dengan faktor-faktor prima.' },
  { name: 'Menara Saringan', icon: '🗼', desc: 'Saring kelipatan dan jaga menara tetap aman.' },
];

export const STAGES: StageCfg[] = [
  { id: 's1', title: 'Langkah Pertama', region: 0, mode: 'run', d: 1, rows: 5, maxN: 30, gap: 4.3, move: 0, crumble: 2.2,
    intro: 'Loncati pijakan bernomor menuju portal. Pijakan BILANGAN PRIMA aman, pijakan lain akan retak lalu jatuh!' },
  { id: 's2', title: 'Jembatan Goyang', region: 0, mode: 'run', d: 2, rows: 7, maxN: 50, gap: 4.6, move: 1.4, crumble: 1.8,
    intro: 'Sebagian pijakan bergeser kiri-kanan. Pilih yang prima, lalu lompat tepat waktu. Ada checkpoint di tengah jalur.' },
  { id: 's3', title: 'Kabut Lompatan', region: 0, mode: 'run', d: 3, rows: 9, maxN: 80, gap: 4.9, move: 2, crumble: 1.4,
    intro: 'Angkanya makin besar dan komposit ganjil mulai menyamar. Ingat: cek apakah habis dibagi 3, 5, atau 7!' },
  { id: 's4', title: 'Segel Kecil', region: 1, mode: 'seal', d: 1, seal: 12, drones: 1, droneSpeed: 0.8,
    intro: 'Segel bernilai 12. Ambil bola prima yang membagi segel sampai tersisa 1. Hindari drone bayangan!' },
  { id: 's5', title: 'Gerbang Enam Puluh', region: 1, mode: 'seal', d: 2, seal: 60, drones: 2, droneSpeed: 0.9,
    intro: 'Segel 60 punya beberapa faktor prima, dan ada yang dipakai lebih dari sekali. Hati-hati bola pengecoh!' },
  { id: 's6', title: 'Segel Empat Faktor', region: 1, mode: 'seal', d: 3, seal: 210, drones: 3, droneSpeed: 1.0,
    intro: 'Segel 210 dijaga tiga drone. Pecahkan menjadi perkalian bilangan prima.' },
  { id: 's7', title: 'Raja Segel', region: 1, mode: 'seal', d: 4, seal: 360, drones: 4, droneSpeed: 1.15,
    intro: 'Segel terbesar: 360. Faktor prima yang sama harus diambil berkali-kali. Lompati drone dengan Spasi!' },
  { id: 's8', title: 'Saringan Dua', region: 2, mode: 'sieve', d: 1, keys: [2, 3], sieveN: 30, spawn: 7, speed: 1.3,
    intro: 'Makhluk bernomor mendekati menara. Redam hanya KELIPATAN bilangan kunci. Jangan sentuh yang bukan kelipatan!' },
  { id: 's9', title: 'Saringan Tiga', region: 2, mode: 'sieve', d: 2, keys: [2, 3, 5], sieveN: 40, spawn: 8, speed: 1.6,
    intro: 'Kunci berganti tiap gelombang, seperti Saringan Eratosthenes. Perhatikan papan saringan di pojok layar.' },
  { id: 's10', title: 'Menara Tertinggi', region: 2, mode: 'sieve', d: 3, keys: [2, 3, 5, 7], sieveN: 60, spawn: 9, speed: 1.9,
    intro: 'Empat gelombang kunci: 2, 3, 5, lalu 7. Selamatkan menara sampai semua kelipatan tersaring!' },
];

export const SURVIVE_UNLOCK_ID = 's3';
const SEAL_POOL = [12, 18, 20, 28, 30, 36, 42, 45, 60, 72, 84, 90, 126, 150, 210, 360];

export function makeSurvival(round: number): StageCfg {
  const d = Math.min(round, 12);
  const mode = pick<'run' | 'seal' | 'sieve'>(['run', 'seal', 'sieve']);
  const region = mode === 'run' ? 0 : mode === 'seal' ? 1 : 2;
  const base: StageCfg = {
    id: 'survive', title: `Ronde ${round}`, region, mode, d,
    intro: 'Tantangan acak! Bertahan sejauh mungkin, setiap ronde makin sulit.',
  };
  if (mode === 'run') {
    return { ...base, rows: Math.min(11, 5 + d), maxN: Math.min(100, 30 + d * 8), gap: Math.min(5.2, 4.3 + d * 0.08),
      move: Math.min(2.2, d * 0.22), crumble: Math.max(0.9, 2.2 - d * 0.1) };
  }
  if (mode === 'seal') {
    const i = Math.min(SEAL_POOL.length - 1, Math.floor(d * 0.9) + rnd(0, 2));
    return { ...base, seal: SEAL_POOL[i], drones: Math.min(5, 1 + Math.floor(d / 2)), droneSpeed: 0.8 + d * 0.05 };
  }
  const P = [2, 3, 5, 7];
  return { ...base, keys: P.slice(0, Math.min(4, 1 + Math.ceil(d / 2))), sieveN: Math.min(60, 24 + d * 4),
    spawn: Math.min(12, 6 + d), speed: Math.min(2.4, 1.3 + d * 0.09) };
}
