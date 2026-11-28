import * as THREE from 'three';
import type { Engine, GameMode, Solid } from '../Engine';
import { factorize, isPrime, pick, rnd, shuffle } from '../../mathx';
import { Label, decor, labelTex } from '../world';
import { sfx } from '../../audio';

interface Pad extends Solid {
  kind: 'start' | 'check' | 'row' | 'finish';
  n: number; prime: boolean; state: 0 | 1 | 2; timer: number; vy: number;
  baseX: number; amp: number; spd: number; phase: number; seen: boolean;
  mat: THREE.MeshStandardMaterial;
}

/** Tahap Lompat & Lari: pilih pijakan bilangan prima menuju portal. */
export class RunMode implements GameMode {
  private pads: Pad[] = [];
  private coinList: THREE.Mesh[] = [];
  private finish!: Pad;
  private finishZ = -30;
  private portal = new THREE.Group();
  private hintT = 0;
  private v = new THREE.Vector3();

  constructor(private e: Engine) {}

  private addPad(kind: Pad['kind'], x: number, z: number, w: number, d: number, n = 0, amp = 0, spd = 1, phase = 0): Pad {
    const e = this.e;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const mat = new THREE.MeshStandardMaterial({ color: kind === 'row' ? 0xf6efe0 : 0xcfe8ff, flatShading: true, roughness: 0.6 });
    const h = 1.2;
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    top.position.y = -h / 2;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.5, d * 0.9), new THREE.MeshStandardMaterial({ color: e.theme.accent, flatShading: true }));
    base.position.y = -h - 0.2;
    g.add(base);
    if (kind === 'row') {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: labelTex(String(n)), transparent: true }));
      pl.rotation.x = -Math.PI / 2;
      pl.position.y = 0.02;
      g.add(pl);
    }
    e.scene.add(g);
    const pad: Pad = { obj: g, w, d, solid: true, dx: 0, dz: 0, kind, n, prime: isPrime(n), state: 0, timer: 0, vy: 0, baseX: x, amp, spd, phase, seen: false, mat };
    this.pads.push(pad);
    e.solids.push(pad);
    return pad;
  }

  private addCoin(p: Pad) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffa800, emissiveIntensity: 0.5, flatShading: true }));
    c.rotation.x = Math.PI / 2;
    c.position.y = 1.3;
    c.castShadow = true;
    p.obj.add(c);
    this.coinList.push(c);
  }

  private tag(p: Pad, text: string, y: number) {
    const l = new Label(text, 3, '#ffffff');
    l.sprite.position.set(0, y, 0);
    p.obj.add(l.sprite);
  }

  build() {
    const e = this.e;
    const c = e.cfg;
    const rows = c.rows ?? 6;
    const maxN = c.maxN ?? 30;
    const egap = (c.gap ?? 4.4) - 2.4;
    const move = c.move ?? 0;
    const lanes = [-3.5, 0, 3.5];

    const start = this.addPad('start', 0, 0, 7, 6);
    this.tag(start, 'START', 2.6);

    const primes: number[] = [];
    const comps: number[] = [];
    for (let n = 2; n <= maxN; n++) (isPrime(n) ? primes : comps).push(n);
    const odd = comps.filter((n) => n % 2 === 1);

    let edge = -3;
    const place = (d: number, g: number) => { const zc = edge - g - d / 2; edge = zc - d / 2; return zc; };
    const mid = Math.ceil(rows / 2);
    let prev = [1];

    for (let i = 1; i <= rows; i++) {
      if (i === mid + 1) {
        const cp = this.addPad('check', 0, place(4, 2.2), 9, 4);
        this.tag(cp, 'CHECKPOINT', 3.2);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), new THREE.MeshStandardMaterial({ color: 0x555555 }));
        pole.position.set(3.6, 1.2, 0);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.05), new THREE.MeshStandardMaterial({ color: e.theme.accent, emissive: e.theme.accent, emissiveIntensity: 0.4 }));
        flag.position.set(4.05, 2.1, 0);
        cp.obj.add(pole, flag);
      }
      const zc = place(2.4, egap);
      const pc = rnd(1, c.d >= 3 ? 1 : 2);
      const ok = [0, 1, 2].filter((l) => prev.some((p) => Math.abs(l - p) <= 1));
      const first = pick(ok);
      const pl = [first];
      if (pc === 2) pl.push(pick([0, 1, 2].filter((l) => l !== first)));
      const sp = shuffle(primes);
      let pi = 0;
      const amp = move > 0 && i % 2 === 1 ? move : 0;
      const spd = 1 + c.d * 0.08;
      for (let l = 0; l < 3; l++) {
        const n = pl.includes(l) ? sp[pi++] : (c.d >= 2 && Math.random() < 0.7 && odd.length ? pick(odd) : pick(comps));
        const pad = this.addPad('row', lanes[l], zc, 2.4, 2.4, n, amp, spd, i * 1.7);
        if (pad.prime && Math.random() < 0.55) this.addCoin(pad);
      }
      prev = pl;
    }

    const zf = place(6, 2.2);
    this.finish = this.addPad('finish', 0, zf, 8, 6);
    this.finishZ = zf;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.22, 8, 24), new THREE.MeshStandardMaterial({ color: e.theme.accent, emissive: e.theme.accent, emissiveIntensity: 0.8 }));
    ring.position.y = 2.2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({ color: e.theme.accent, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    disc.position.y = 2.2;
    this.portal.add(ring, disc);
    this.finish.obj.add(this.portal);
    this.tag(this.finish, 'PORTAL', 5);

    // lembah di bawah + hiasan
    const valley = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: e.theme.ground, flatShading: true }));
    valley.rotation.x = -Math.PI / 2;
    valley.position.set(0, -16, zf / 2);
    valley.receiveShadow = true;
    e.scene.add(valley);
    const len = -zf;
    for (let i = 0; i < 70; i++) {
      const d = decor(c.region, 3);
      d.position.set((Math.random() < 0.5 ? -1 : 1) * rnd(10, 40), -16, -Math.random() * (len + 30) + 15);
      d.rotation.y = Math.random() * 6;
      e.scene.add(d);
    }
    for (let i = 0; i < 24; i++) {
      const r = 0.8 + Math.random() * 1.2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r), new THREE.MeshStandardMaterial({ color: 0x9a8f86, flatShading: true }));
      rock.position.set((Math.random() < 0.5 ? -1 : 1) * rnd(8, 24), -2 - Math.random() * 7, -Math.random() * len);
      rock.castShadow = true;
      const d = decor(c.region, 0.6);
      d.position.y = r * 0.8;
      rock.add(d);
      e.scene.add(rock);
    }
    e.spawn.set(0, 0.3, 0);
  }

  onLand(s: Solid) {
    const e = this.e;
    const p = s as Pad;
    if (p.kind === 'check') {
      if (!p.seen) {
        p.seen = true;
        e.spawn.set(p.obj.position.x, 0.3, p.obj.position.z);
        e.toast('Checkpoint tersimpan! ✔', 'good');
        sfx('good');
        e.parts.burst(e.pos, 0xffffff, 18, 5);
      }
      return;
    }
    if (p.kind !== 'row' || p.seen) return;
    p.seen = true;
    if (p.prime) {
      e.toast(`${p.n} adalah bilangan prima ✔`, 'good');
      sfx('good');
      e.parts.burst(e.pos, 0x2ecc71, 14, 4);
    } else {
      p.state = 1;
      p.timer = e.cfg.crumble ?? 1.6;
      e.toast(`${p.n} = ${factorize(p.n).join(' × ')}, bukan prima! Cepat pindah!`, 'bad');
      sfx('bad');
    }
  }

  onFall() {
    this.e.toast('Jatuh! Kembali ke checkpoint terakhir.', 'bad');
    sfx('bad');
  }

  update(dt: number, t: number) {
    const e = this.e;
    this.hintT = Math.max(0, this.hintT - dt);
    for (const p of this.pads) {
      p.dx = 0;
      if (p.amp > 0 && p.state !== 2) {
        const nx = p.baseX + Math.sin(t * p.spd + p.phase) * p.amp;
        p.dx = nx - p.obj.position.x;
        p.obj.position.x = nx;
      }
      if (p.state === 1) {
        p.timer -= dt;
        p.obj.position.y = -Math.abs(Math.sin(t * 45)) * 0.06;
        if (p.timer <= 0) {
          p.state = 2;
          p.solid = false;
          sfx('crumble');
          e.parts.burst(p.obj.position, 0xd9a066, 14, 3);
        }
      } else if (p.state === 2) {
        p.vy -= 22 * dt;
        p.obj.position.y += p.vy * dt;
        p.obj.rotation.x += dt * 1.2;
        if (p.obj.position.y < -25) p.obj.visible = false;
      }
      const ahead = this.hintT > 0 && p.kind === 'row' && p.prime && p.obj.position.z < e.pos.z + 2 && p.obj.position.z > e.pos.z - 16;
      if (p.state > 0) { p.mat.emissive.setHex(0xff5533); p.mat.emissiveIntensity = 0.55; }
      else if (ahead) { p.mat.emissive.setHex(0x2ecc71); p.mat.emissiveIntensity = 0.35 + 0.3 * Math.sin(t * 9); }
      else if (p.seen && p.prime && p.kind === 'row') { p.mat.emissive.setHex(0x2ecc71); p.mat.emissiveIntensity = 0.35; }
      else p.mat.emissiveIntensity = 0;
    }
    for (const c of this.coinList) {
      if (!c.visible) continue;
      c.rotation.z += dt * 3;
      c.getWorldPosition(this.v);
      if (Math.hypot(this.v.x - e.pos.x, this.v.z - e.pos.z) < 1 && Math.abs(this.v.y - (e.pos.y + 1)) < 1.3) {
        c.visible = false;
        e.coins++;
        sfx('coin');
        e.parts.burst(this.v, 0xffd23f, 10, 3);
      }
    }
    this.portal.rotation.y += dt * 1.5;
    if (e.grounded && e.support === this.finish && Math.hypot(e.pos.x, e.pos.z - this.finishZ) < 2.8) {
      const f = e.falls;
      e.finish(true, f <= 1 ? 3 : f <= 4 ? 2 : 1, `Jatuh ${f} kali`);
    }
  }

  action() {
    const e = this.e;
    const p = e.support as Pad | null;
    if (p && p.kind === 'row') {
      e.toast(p.prime ? `${p.n}: hanya habis dibagi 1 dan ${p.n}, jadi PRIMA ✔` : `${p.n} = ${factorize(p.n).join(' × ')}, jadi BUKAN prima`, p.prime ? 'good' : 'info');
    } else {
      e.toast('Berdiri di pijakan bernomor lalu tekan E untuk mengecek angkanya.', 'info');
    }
  }

  hint() {
    this.hintT = 6;
    this.e.toast('Petunjuk: pijakan prima di depanmu berkedip hijau. Prima hanya habis dibagi 1 dan dirinya sendiri.', 'info');
  }

  hud() {
    return {
      goal: 'Lompati pijakan BILANGAN PRIMA menuju portal',
      lines: [`Jatuh: ${this.e.falls}x`, 'E: cek angka pijakan'],
      progress: Math.max(0, Math.min(1, this.e.pos.z / this.finishZ)),
    };
  }
}
