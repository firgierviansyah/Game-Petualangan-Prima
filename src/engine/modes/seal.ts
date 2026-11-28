import * as THREE from 'three';
import type { Engine, GameMode } from '../Engine';
import { factorize, shuffle } from '../../mathx';
import { Label } from '../world';
import { sfx } from '../../audio';

interface Orb { g: THREE.Group; core: THREE.Mesh; p: number; hint: number; color: number }
interface Drone { m: THREE.Mesh; a0: number; r: number; w: number; ph: number }

/** Tahap Pemecah Segel: bagi segel dengan bola faktor prima sambil menghindari drone. */
export class SealMode implements GameMode {
  private V = 12;
  private total = 12;
  private orbs: Orb[] = [];
  private drones: Drone[] = [];
  private collected: number[] = [];
  private crystal!: THREE.Mesh;
  private runes!: THREE.Mesh;
  private label!: Label;
  private done = false;
  private doneT = 0;
  private tipT = 0;

  constructor(private e: Engine) {}

  build() {
    const e = this.e;
    const c = e.cfg;
    this.V = this.total = c.seal ?? 12;
    e.clampR = 15;
    e.minR = 3.2;
    e.spawn.set(0, 0.3, 8);
    e.lives = e.maxLives = 4;

    const floor = new THREE.Group();
    const fm = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.8, 1.2, 40), new THREE.MeshStandardMaterial({ color: e.theme.ground, flatShading: true }));
    fm.position.y = -0.6;
    fm.receiveShadow = true;
    floor.add(fm);
    const rg = new THREE.Mesh(new THREE.RingGeometry(9.6, 10.1, 48), new THREE.MeshBasicMaterial({ color: e.theme.accent, transparent: true, opacity: 0.5 }));
    rg.rotation.x = -Math.PI / 2;
    rg.position.y = 0.03;
    floor.add(rg);
    e.scene.add(floor);
    e.solids.push({ obj: floor, w: 40, d: 40, solid: true, dx: 0, dz: 0 });

    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(2, 1.5 + Math.random() * 1.5, 1.2), new THREE.MeshStandardMaterial({ color: 0xc46a55, flatShading: true }));
      b.position.set(Math.cos(a) * 16.4, 0.9, Math.sin(a) * 16.4);
      b.rotation.y = -a + Math.PI / 2;
      b.castShadow = true;
      e.scene.add(b);
    }

    const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3, 0.6, 16), new THREE.MeshStandardMaterial({ color: 0x6b5b95, flatShading: true }));
    dais.position.y = 0.3;
    dais.receiveShadow = true;
    e.scene.add(dais);
    this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.3), new THREE.MeshStandardMaterial({ color: e.theme.accent, emissive: e.theme.accent, emissiveIntensity: 0.7, flatShading: true }));
    this.crystal.position.y = 3;
    this.crystal.castShadow = true;
    e.scene.add(this.crystal);
    this.runes = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.06, 6, 36), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.runes.position.y = 3;
    this.runes.rotation.x = Math.PI / 2.4;
    e.scene.add(this.runes);
    this.label = new Label(String(this.V), 3.8, '#ffffff');
    this.label.sprite.position.y = 5.6;
    e.scene.add(this.label.sprite);

    const fs = [...new Set(factorize(this.V))];
    const decoy = [2, 3, 5, 7, 11, 13].filter((p) => !fs.includes(p));
    const list = [...fs, ...shuffle(decoy).slice(0, 2)].sort((a, b) => a - b);
    list.forEach((p, i) => {
      const ang = (i / list.length) * Math.PI * 2 + 0.4;
      const g = new THREE.Group();
      g.position.set(Math.cos(ang) * 9.5, 0, Math.sin(ang) * 9.5);
      const col = new THREE.Color().setHSL(i / list.length, 0.75, 0.55);
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.65, 1), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5, flatShading: true }));
      core.position.y = 1.1;
      core.castShadow = true;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 0.15, 14), new THREE.MeshStandardMaterial({ color: 0x3a2f5b, flatShading: true }));
      disc.position.y = 0.08;
      const lb = new Label(String(p), 1.9, '#ffffff');
      lb.sprite.position.y = 2.5;
      g.add(core, disc, lb.sprite);
      e.scene.add(g);
      this.orbs.push({ g, core, p, hint: 0, color: col.getHex() });
    });

    const n = c.drones ?? 1;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), new THREE.MeshStandardMaterial({ color: 0x3b1d5a, emissive: 0xff2d55, emissiveIntensity: 0.6, flatShading: true }));
      m.castShadow = true;
      e.scene.add(m);
      this.drones.push({ m, a0: Math.random() * 6.28, r: 5.5 + i * 2.2, w: (i % 2 ? 1 : -1) * (c.droneSpeed ?? 0.9) * (0.5 + i * 0.08), ph: Math.random() * 6 });
    }
  }

  update(dt: number, t: number) {
    const e = this.e;
    this.tipT = Math.max(0, this.tipT - dt);
    this.crystal.rotation.y += dt;
    this.runes.rotation.z += dt * 0.8;
    this.label.set(String(this.V));
    for (const o of this.orbs) {
      o.core.position.y = 1.1 + Math.sin(t * 2 + o.p) * 0.15;
      o.core.rotation.y += dt * 1.5;
      o.hint = Math.max(0, o.hint - dt);
      const m = o.core.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = o.hint > 0 ? 0.9 + 0.6 * Math.sin(t * 10) : 0.5;
      o.core.scale.setScalar(o.hint > 0 ? 1.2 + 0.15 * Math.sin(t * 10) : 1);
    }
    for (const d of this.drones) {
      const rr = d.r + Math.sin(t * 0.8 + d.ph) * 1.5;
      const a = d.a0 + d.w * t;
      d.m.position.set(Math.cos(a) * rr, 0.9 + Math.sin(t * 3 + d.ph) * 0.25, Math.sin(a) * rr);
      d.m.rotation.x += dt * 2;
      d.m.rotation.y += dt * 3;
      if (!this.done && e.inv <= 0 && e.pos.y < 1.6 && Math.hypot(d.m.position.x - e.pos.x, d.m.position.z - e.pos.z) < 1.2) {
        e.loseLife('Terkena drone bayangan! Lompati drone dengan Spasi.', true);
        if (e.over) return;
      }
    }
    if (this.done) {
      this.doneT -= dt;
      this.crystal.scale.setScalar(Math.max(0.01, this.doneT / 1.1));
      if (this.doneT <= 0) {
        const l = e.lives;
        e.finish(true, l >= 3 ? 3 : l === 2 ? 2 : 1, `${this.total} = ${this.collected.join(' × ')}`);
      }
    }
  }

  action() {
    const e = this.e;
    if (this.done) return;
    const R = 2.8 * e.char.reach;
    let best: Orb | null = null;
    let bd = R;
    for (const o of this.orbs) {
      const d = Math.hypot(o.g.position.x - e.pos.x, o.g.position.z - e.pos.z);
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) {
      if (this.tipT <= 0) { e.toast('Dekati sebuah bola prima, lalu tekan E.', 'info'); this.tipT = 2; }
      return;
    }
    const p = best.p;
    const pos = best.g.position.clone().setY(1.2);
    if (this.V % p === 0) {
      const old = this.V;
      this.V = old / p;
      this.collected.push(p);
      sfx('good');
      e.parts.burst(pos, best.color, 20, 5);
      if (this.V === 1) {
        this.done = true;
        this.doneT = 1.1;
        e.toast(`Segel pecah! ${this.total} = ${this.collected.join(' × ')} 🎉`, 'good');
      } else {
        e.toast(`${p} membagi ${old}. Sisa segel: ${this.V}`, 'good');
      }
    } else {
      e.loseLife(`${p} tidak membagi ${this.V} (sisa bagi ${this.V % p}). Coba bilangan prima lain!`, false);
    }
  }

  hint() {
    const p = factorize(this.V)[0];
    const o = this.orbs.find((x) => x.p === p);
    if (o) o.hint = 5;
    this.e.toast(`Petunjuk: ${this.V} habis dibagi ${p}. Ambil bola ${p} yang berkedip!`, 'info');
  }

  hud() {
    return {
      goal: 'Bagi segel sampai tersisa 1 dengan bola prima (tekan E di dekat bola)',
      lines: [`Sisa segel: ${this.V}`, `Faktor: ${this.collected.length ? this.collected.join(' × ') : '-'}`],
      progress: this.total > 1 ? 1 - Math.log(this.V) / Math.log(this.total) : 1,
    };
  }
}
