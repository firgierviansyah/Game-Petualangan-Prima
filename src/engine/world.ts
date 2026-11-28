import * as THREE from 'three';

export interface Theme {
  name: string; sky: number; fog: number; sun: number;
  hemiTop: number; hemiBot: number; ground: number; accent: number;
}

export const THEMES: Theme[] = [
  { name: 'Lembah Lompatan Prima', sky: 0x8fe3ff, fog: 0xcdf3ff, sun: 0xfff1c1, hemiTop: 0xdff6ff, hemiBot: 0x7bd88f, ground: 0x6fcf86, accent: 0x3ddc84 },
  { name: 'Benteng Faktorisasi', sky: 0xff9d73, fog: 0xffc9a3, sun: 0xffd0a0, hemiTop: 0xffe2c8, hemiBot: 0x9b59b6, ground: 0xd98a63, accent: 0xff6b6b },
  { name: 'Menara Saringan', sky: 0x1c1b4b, fog: 0x2b2a73, sun: 0xa5b4ff, hemiTop: 0x8da2ff, hemiBot: 0x2a1f5c, ground: 0x4a4aa8, accent: 0x7df9ff },
];

/** Tekstur angka transparan untuk pijakan. */
export function labelTex(text: string, fg = '#16324f'): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = fg;
  g.font = `bold ${text.length > 2 ? 60 : 78}px 'Trebuchet MS', Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, size / 2, size / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Label sprite melayang yang teksnya bisa diganti. */
export class Label {
  sprite: THREE.Sprite;
  private cv = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private last = '';
  constructor(text: string, scale = 2, private color = '#ffffff', private stroke = '#1b1b3a') {
    this.cv.width = 256;
    this.cv.height = 128;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false }));
    this.sprite.scale.set(scale, scale / 2, 1);
    this.set(text);
  }
  set(text: string) {
    if (text === this.last) return;
    this.last = text;
    const g = this.cv.getContext('2d')!;
    g.clearRect(0, 0, 256, 128);
    const fs = text.length > 6 ? 40 : text.length > 3 ? 56 : 84;
    g.font = `bold ${fs}px 'Trebuchet MS', Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 10;
    g.lineJoin = 'round';
    g.strokeStyle = this.stroke;
    g.strokeText(text, 128, 68);
    g.fillStyle = this.color;
    g.fillText(text, 128, 68);
    this.tex.needsUpdate = true;
  }
}

const m = (c: number, e = 0) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8, emissive: c, emissiveIntensity: e });

/** Hiasan low-poly sesuai wilayah. */
export function decor(region: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mt: THREE.Material, y: number) => {
    const o = new THREE.Mesh(geo, mt);
    o.position.y = y;
    o.castShadow = true;
    g.add(o);
    return o;
  };
  if (region === 0) {
    add(new THREE.CylinderGeometry(0.2, 0.3, 1.2, 6), m(0x8d5a3b), 0.6);
    add(new THREE.ConeGeometry(1.1, 1.8, 7), m(0x2e9e55), 1.9);
    add(new THREE.ConeGeometry(0.8, 1.4, 7), m(0x47c26f), 2.8);
  } else if (region === 1) {
    if (Math.random() < 0.5) {
      const r = add(new THREE.DodecahedronGeometry(0.9), m(0xb5836a), 0.6);
      r.scale.set(1, 0.8, 1);
    } else {
      add(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), m(0x5b3a29), 1.2);
      add(new THREE.BoxGeometry(0.9, 0.5, 0.05), m(0xff4d6d, 0.2), 2.0).position.x = 0.45;
    }
  } else {
    const c = add(new THREE.OctahedronGeometry(0.7), m(0x7df9ff, 0.6), 1.4);
    c.scale.set(1, 2, 1);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Awan (wilayah 1-2) atau bintang (wilayah 3) di langit. */
export function skyDeco(scene: THREE.Scene, region: number) {
  if (region < 2) {
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(2 + Math.random() * 1.5, 1), m(0xffffff, 0.3));
        b.position.set(k * 2.4 - 2.4, Math.random(), Math.random());
        c.add(b);
      }
      const a = Math.random() * Math.PI * 2;
      const r = 45 + Math.random() * 35;
      c.position.set(Math.cos(a) * r, 14 + Math.random() * 14, Math.sin(a) * r);
      scene.add(c);
    }
  } else {
    const n = 300;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.random() * 1.3;
      p[i * 3] = Math.cos(a) * Math.cos(e) * 95;
      p[i * 3 + 1] = Math.sin(e) * 95 + 5;
      p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 95;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, fog: false })));
  }
}
