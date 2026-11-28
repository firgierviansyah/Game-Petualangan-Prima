import * as THREE from 'three';
import type { CharDef } from '../types';

export const CHARS: CharDef[] = [
  { id: 'penjelajah', name: 'Penjelajah', desc: 'Seimbang dan tangguh. Cocok untuk pemula.',
    body: 0x2fbf71, accent: 0xff9f1c, trail: 0xffd166, speed: 1, jump: 1, reach: 1, kind: 'explorer' },
  { id: 'pelompat', name: 'Pelompat', desc: 'Lompatannya paling tinggi dan jauh.',
    body: 0xff6fae, accent: 0xffe066, trail: 0xff9ecb, speed: 0.95, jump: 1.22, reach: 1, kind: 'jumper' },
  { id: 'cahaya', name: 'Penjaga Cahaya', desc: 'Jangkauan aksi (tombol E) paling luas.',
    body: 0xfff3b0, accent: 0x4cc9f0, trail: 0xfff3b0, speed: 1, jump: 1, reach: 1.45, kind: 'light' },
  { id: 'bayangan', name: 'Pelari Bayangan', desc: 'Larinya paling kencang, lompatan agak rendah.',
    body: 0x6c5ce7, accent: 0x00e5ff, trail: 0x9d8cff, speed: 1.25, jump: 0.95, reach: 1, kind: 'shadow' },
];

export interface Rig {
  group: THREE.Group; body: THREE.Mesh;
  legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group;
  fx: THREE.Object3D[];
}

const mat = (c: number, e = 0) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.65, emissive: c, emissiveIntensity: e });

export function createCharacter(c: CharDef): Rig {
  const group = new THREE.Group();
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = group) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  };
  const body = mesh(new THREE.CapsuleGeometry(0.36, 0.45, 3, 8), mat(c.body, c.kind === 'light' ? 0.4 : 0), 0, 1.0, 0);
  mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 8), mat(c.accent, 0.1), 0, 0.95, 0);
  mesh(new THREE.IcosahedronGeometry(0.33, 1), mat(0xffd8b5), 0, 1.63, 0);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.05, 6, 6), mat(0x222222), s * 0.12, 1.66, 0.29);

  const limb = (x: number, y: number, len: number, col: number) => {
    const p = new THREE.Group();
    p.position.set(x, y, 0);
    mesh(new THREE.BoxGeometry(0.16, len, 0.16), mat(col), 0, -len / 2, 0, p);
    group.add(p);
    return p;
  };
  const legL = limb(-0.15, 0.72, 0.7, c.accent);
  const legR = limb(0.15, 0.72, 0.7, c.accent);
  const armL = limb(-0.46, 1.3, 0.55, c.body);
  const armR = limb(0.46, 1.3, 0.55, c.body);
  const fx: THREE.Object3D[] = [];

  if (c.kind === 'explorer') {
    mesh(new THREE.ConeGeometry(0.3, 0.4, 8), mat(c.accent), 0, 2.0, 0);
    mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 10), mat(c.accent), 0, 1.86, 0);
  } else if (c.kind === 'jumper') {
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.CapsuleGeometry(0.07, 0.3, 2, 6), mat(c.body), s * 0.14, 2.08, 0);
      ear.rotation.z = -s * 0.2;
    }
    for (const l of [legL, legR]) {
      const r = mesh(new THREE.TorusGeometry(0.11, 0.035, 5, 8), mat(0xffffff), 0, -0.6, 0, l);
      r.rotation.x = Math.PI / 2;
    }
  } else if (c.kind === 'light') {
    const w = new THREE.Group();
    w.position.y = 2.05;
    w.userData.spin = true;
    group.add(w);
    const h = mesh(new THREE.TorusGeometry(0.26, 0.04, 6, 14), mat(0xfff59d, 1), 0, 0, 0, w);
    h.rotation.x = Math.PI / 2;
    fx.push(w);
    mesh(new THREE.SphereGeometry(0.13, 8, 8), mat(0xfff59d, 1.2), 0, -0.62, 0.12, armR);
    const pl = new THREE.PointLight(0xfff3b0, 1.1, 8);
    pl.position.set(0, 1.6, 0.3);
    group.add(pl);
  } else {
    const sc = new THREE.Group();
    sc.position.set(0, 1.45, -0.3);
    sc.userData.sway = true;
    group.add(sc);
    mesh(new THREE.BoxGeometry(0.4, 0.1, 0.8), mat(c.accent, 0.3), 0, 0, -0.4, sc);
    fx.push(sc);
    const hb = mesh(new THREE.TorusGeometry(0.34, 0.04, 5, 12), mat(c.accent, 0.4), 0, 1.7, 0);
    hb.rotation.x = Math.PI / 2;
  }
  return { group, body, legL, legR, armL, armR, fx };
}

export function animateRig(r: Rig, t: number, spd: number, air: boolean) {
  const sw = air ? 0 : Math.sin(t * 11) * 0.85 * spd;
  r.legL.rotation.x = air ? -0.5 : sw;
  r.legR.rotation.x = air ? 0.5 : -sw;
  r.armL.rotation.x = air ? -2.4 : -sw * 0.9;
  r.armR.rotation.x = air ? -2.4 : sw * 0.9;
  r.body.position.y = 1.0 + (air ? 0 : Math.abs(Math.sin(t * 11)) * 0.05 * spd);
  for (const o of r.fx) {
    if (o.userData.spin) o.rotation.y += 0.04;
    if (o.userData.sway) o.rotation.x = 0.35 + Math.sin(t * 6) * 0.12 + spd * 0.5;
  }
}
