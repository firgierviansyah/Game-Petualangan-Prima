import * as THREE from 'three';
import type { Engine, GameMode } from '../Engine';
import { shuffle } from '../../mathx';
import { Label } from '../world';
import { sfx } from '../../audio';

interface Enemy { g: THREE.Group; body: THREE.Mesh; ring: THREE.Mesh; n: number; threat: boolean; speed: number; ph: number; hint: number }

/** Tahap Penjaga Menara Saringan: redam kelipatan bilangan kunci tiap gelombang. */
export class SieveMode implements GameMode {
  private keys: number[] = [2, 3];
  private N = 30;
  private wave = 0;
  private queue: { n: number; threat: boolean }[] = [];
  private enemies: Enemy[] = [];
  private crossed: boolean[] = [];
  private spawnT = 0;
  private waveDelay = 1.2;
  private waveOn = false;
  private finished = false;
  private doneT = 0;
  private tipT = 0;
  private tower = new THREE.Group();
  private crystal!: THREE.Mesh;
  private keyLabel!: Label;

  constructor(private e: Engine) {}

  build() {
    const e = this.e;
    const c = e.cfg;
    this.keys = c.keys ?? [2, 3];
    this.N = Math.min(60, c.sieveN ?? 30);
    this.crossed = new Array(this.N + 1).fill(false);
    e.clampR = 15.5;
    e.minR = 3;
    e.spawn.set(0, 0.3, 7);
    e.lives = e.maxLives = 5;

    const floor = new THREE.Group();
    const fm = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.2, 1.2, 40), new THREE.MeshStandardMaterial({ color: e.theme.ground, flatShading: true }));
    fm.position.y = -0.6;
    fm.receiveShadow = true;
    floor.add(fm);
    for (const r of [5, 10, 15]) {
      const rg = new THREE.Mesh(new THREE.RingGeometry(r - 0.08, r + 0.08, 48), new THREE.MeshBasicMaterial({ color: e.theme.accent, transparent: true, opacity: 0.4 }));
      rg.rotation.x = -Math.PI / 2;
      rg.position.y = 0.03;
      floor.add(rg);
    }
    e.scene.add(floor);
    e.solids.push({ obj: floor, w: 40, d: 40, solid: true, dx: 0, dz: 0 });

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 3 + Math.random() * 2, 6), new THREE.MeshStandardMaterial({ color: 0x5a54c4, flatShading: true }));
      p.position.set(Math.cos(a) * 17.5, 1.5, Math.sin(a) * 17.5);
      p.castShadow = true;
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshStandardMaterial({ color: 0x7df9ff, emissive: 0x7df9ff, emissiveIntensity: 0.8 }));
      tip.position.y = 2.4;
      p.add(tip);
      e.scene.add(p);
    }

    const cols = [0x6c63d9, 0x5149c4, 0x3f38a8];
    [2.4, 1.9, 1.4].forEach((r, i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 1.6, 10), new THREE.MeshStandardMaterial({ color: cols[i], flatShading: true }));
      m.position.y = 0.8 + i * 1.6;
      m.castShadow = true;
      this.tower.add(m);
    });
    this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x7df9ff, emissive: 0x7df9ff, emissiveIntensity: 0.9, flatShading: true }));
    this.crystal.position.y = 5.8;
    this.tower.add(this.crystal);
    e.scene.add(this.tower);
    this.keyLabel = new Label('Kunci', 4.4, '#ffe66d', '#1b1b3a');
    this.keyLabel.sprite.position.y = 8.2;
    e.scene.add(this.keyLabel.sprite);
  }

  private startWave() {
    const e = this.e;
    const p = this.keys[this.wave];
    const cnt = e.cfg.spawn ?? 8;
    const mult: number[] = [];
    for (let m = 2 * p; m <= this.N; m += p) mult.push(m);
    const non: number[] = [];
    for (let n = 2; n <= this.N; n++) if (n % p !== 0) non.push(n);
    const th = shuffle(mult).slice(0, Math.min(Math.ceil(cnt * 0.6), mult.length));
    const ha = shuffle(non).slice(0, cnt - th.length);
    this.queue = shuffle([...th.map((n) => ({ n, threat: true })), ...ha.map((n) => ({ n, threat: false }))]);
    this.waveOn = true;
    this.spawnT = 0.5;
    this.keyLabel.set(`Kunci: ${p}`);
    e.toast(`Gelombang ${this.wave + 1}: kunci ${p}. Redam hanya KELIPATAN ${p}!`, 'info');
    sfx('click');
  }

  private spawnEnemy() {
    const q = this.queue.shift();
    if (!q) return;
    const a = Math.random() * Math.PI * 2;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff7a00, emissiveIntensity: 0.15, flatShading: true }));
    body.position.y = 0.75;
    body.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 6, 18), new THREE.MeshBasicMaterial({ color: 0x7dff9a }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.1;
    ring.visible = false;
    const lb = new Label(String(q.n), 1.8, '#ffffff', '#4a2300');
    lb.sprite.position.y = 2.1;
    g.add(body, ring, lb.sprite);
    g.position.set(Math.cos(a) * 15, 0, Math.sin(a) * 15);
    this.e.scene.add(g);
    this.enemies.push({ g, body, ring, n: q.n, threat: q.threat, speed: (this.e.cfg.speed ?? 1.5) * (0.85 + Math.random() * 0.3), ph: Math.random() * 6, hint: 0 });
  }

  private remove(en: Enemy) {
    this.e.scene.remove(en.g);
    this.enemies = this.enemies.filter((x) => x !== en);
  }

  update(dt: number, t: number) {
    const e = this.e;
    this.tipT = Math.max(0, this.tipT - dt);
    this.crystal.rotation.y += dt;
    this.crystal.position.y = 5.8 + Math.sin(t * 2) * 0.2;

    if (this.finished) {
      this.doneT -= dt;
      if (this.doneT <= 0) {
        const l = e.lives;
        e.finish(true, l >= 4 ? 3 : l >= 2 ? 2 : 1, 'Menara selamat, semua kelipatan tersaring!');
      }
      return;
    }
    if (!this.waveOn) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.startWave();
    } else if (this.queue.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnEnemy();
        this.spawnT = Math.max(0.8, 2.4 - (e.cfg.speed ?? 1.5) * 0.5);
      }
    }
    for (const en of [...this.enemies]) {
      const p = en.g.position;
      const r = Math.hypot(p.x, p.z);
      en.hint = Math.max(0, en.hint - dt);
      en.ring.visible = en.hint > 0;
      en.body.position.y = 0.75 + Math.abs(Math.sin(t * 6 + en.ph)) * 0.2;
      en.body.rotation.y += dt * 2;
      if (r < 2.7) {
        if (en.threat) {
          e.parts.burst(new THREE.Vector3(p.x, 1.5, p.z), 0xff4d6d, 16, 5);
          this.remove(en);
          e.loseLife(`${en.n} menabrak menara! Kelipatan ${this.keys[this.wave]} harus diredam.`, false);
          if (e.over) return;
        } else {
          this.remove(en);
        }
        continue;
      }
      p.x -= (p.x / r) * en.speed * dt;
      p.z -= (p.z / r) * en.speed * dt;
    }
    if (this.waveOn && !this.queue.length && !this.enemies.length) this.endWave();
  }

  private endWave() {
    const e = this.e;
    const p = this.keys[this.wave];
    for (let m = 2 * p; m <= this.N; m += p) this.crossed[m] = true;
    this.waveOn = false;
    sfx('win');
    e.parts.burst(new THREE.Vector3(0, 5.5, 0), 0x7df9ff, 30, 7, 4);
    if (this.wave >= this.keys.length - 1) {
      this.finished = true;
      this.doneT = 1;
      e.toast(`Gelombang kunci ${p} selesai! Semua kelipatan tersaring ✔`, 'good');
    } else {
      e.toast(`Kunci ${p} selesai! Kelipatan ${p} dicoret di papan saringan.`, 'good');
      this.wave++;
      this.waveDelay = 2.5;
    }
  }

  action() {
    const e = this.e;
    const R = 3 * e.char.reach;
    let best: Enemy | null = null;
    let bd = R;
    for (const en of this.enemies) {
      const d = Math.hypot(en.g.position.x - e.pos.x, en.g.position.z - e.pos.z);
      if (d < bd) { bd = d; best = en; }
    }
    if (!best) {
      if (this.tipT <= 0) { e.toast('Dekati angka yang mendekat, lalu tekan E untuk meredamnya.', 'info'); this.tipT = 2; }
      return;
    }
    const k = this.keys[this.wave];
    const pos = new THREE.Vector3(best.g.position.x, 1.3, best.g.position.z);
    const en = best;
    this.remove(en);
    if (en.threat) {
      sfx('good');
      e.parts.burst(pos, 0x7dff9a, 18, 5);
      e.toast(`${en.n} = ${k} × ${en.n / k}, kelipatan ${k}. Teredam ✔`, 'good');
    } else {
      e.parts.burst(pos, 0xff4d6d, 14, 4);
      e.loseLife(`${en.n} bukan kelipatan ${k} (sisa bagi ${en.n % k}). Menara terkena imbas!`, false);
    }
  }

  hint() {
    const k = this.keys[this.wave];
    const th = this.enemies.filter((x) => x.threat).sort((a, b) => Math.hypot(a.g.position.x, a.g.position.z) - Math.hypot(b.g.position.x, b.g.position.z))[0];
    if (th) th.hint = 4;
    this.e.toast(`Petunjuk: kelipatan ${k} adalah ${k}×2=${k * 2}, ${k}×3=${k * 3}, ${k}×4=${k * 4}, ... Cincin hijau menandai ancaman terdekat.`, 'info');
  }

  hud() {
    return {
      goal: `Redam KELIPATAN ${this.keys[Math.min(this.wave, this.keys.length - 1)]} (tekan E di dekat angka)`,
      lines: [`Gelombang ${Math.min(this.wave + 1, this.keys.length)}/${this.keys.length}`, 'Angka bukan kelipatan: biarkan lewat'],
      progress: this.finished ? 1 : this.wave / this.keys.length,
      sieve: { start: 2, end: this.N, crossed: [...this.crossed], key: this.keys[Math.min(this.wave, this.keys.length - 1)] },
    };
  }
}
