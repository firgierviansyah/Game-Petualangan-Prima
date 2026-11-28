import * as THREE from 'three';
import type { CharDef, HudState, StageCfg, StageResult } from '../types';
import { animateRig, createCharacter } from './character';
import type { Rig } from './character';
import { THEMES, skyDeco } from './world';
import type { Theme } from './world';
import { Particles } from './Particles';
import { RunMode } from './modes/run';
import { SealMode } from './modes/seal';
import { SieveMode } from './modes/sieve';
import { sfx } from '../audio';

/** Permukaan yang bisa diinjak. Posisi y objek = tinggi permukaan atas. */
export interface Solid { obj: THREE.Object3D; w: number; d: number; solid: boolean; dx: number; dz: number }

export interface GameMode {
  build(): void;
  update(dt: number, t: number): void;
  action(): void;
  hint(): void;
  hud(): Partial<HudState>;
  onLand?(s: Solid): void;
  onFall?(): void;
}

export interface Events {
  onHud(h: HudState): void;
  onToast(m: string, k: 'good' | 'bad' | 'info'): void;
  onEnd(r: StageResult): void;
}

const SPEED = 7;
const GRAV = 28;
const JUMP = 11;
const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export class Engine {
  readonly scene = new THREE.Scene();
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  readonly theme: Theme;
  readonly parts: Particles;
  readonly rig: Rig;

  solids: Solid[] = [];
  pos = new THREE.Vector3(0, 0.2, 0);
  vel = new THREE.Vector3();
  spawn = new THREE.Vector3(0, 0.2, 0);
  grounded = false;
  support: Solid | null = null;
  clampR = 0;
  minR = 0;
  inv = 0;
  coins = 0;
  lives = 0;
  maxLives = 0;
  time = 0;
  falls = 0;
  paused = true;
  over = false;

  private mode: GameMode;
  private sun: THREE.DirectionalLight;
  private motes: THREE.Points;
  private moteBase: Float32Array;
  private keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private jumpBuf = 0;
  private coyote = 0;
  private yaw = 0;
  private pitch = 0.5;
  private dist = 9;
  private camY = 1.5;
  private resetting = false;
  private t = 0;
  private hudT = 0;
  private raf = 0;
  private endTimer = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private ro: ResizeObserver;
  private drag: { x: number; y: number; sx: number; sy: number; t: number; id: number } | null = null;

  constructor(private host: HTMLElement, readonly cfg: StageCfg, readonly char: CharDef, private ev: Events) {
    this.theme = THEMES[cfg.region];
    const th = this.theme;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const cv = this.renderer.domElement;
    cv.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    host.appendChild(cv);

    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 250);
    this.scene.background = new THREE.Color(th.sky);
    this.scene.fog = new THREE.Fog(th.fog, 35, 115);
    this.scene.add(new THREE.HemisphereLight(th.hemiTop, th.hemiBot, 0.95));
    this.sun = new THREE.DirectionalLight(th.sun, 1.7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 100;
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun, this.sun.target);

    this.rig = createCharacter(char);
    this.scene.add(this.rig.group);
    this.parts = new Particles(this.scene);
    skyDeco(this.scene, cfg.region);

    const n = 80;
    this.moteBase = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      this.moteBase[i * 3] = Math.random() * 40;
      this.moteBase[i * 3 + 1] = 0.6 + Math.random() * 10;
      this.moteBase[i * 3 + 2] = Math.random() * 40;
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: th.accent, size: 0.2, transparent: true, opacity: 0.8, depthWrite: false }));
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);

    this.mode = cfg.mode === 'run' ? new RunMode(this) : cfg.mode === 'seal' ? new SealMode(this) : new SieveMode(this);
    this.mode.build();
    this.resetPlayer();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    cv.addEventListener('pointerdown', this.onDown);
    cv.addEventListener('pointermove', this.onMove);
    cv.addEventListener('pointerup', this.onUp);
    cv.addEventListener('pointercancel', this.onUp);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    cv.addEventListener('contextmenu', this.onCtx);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.emitHud();
    this.loop();
  }

  // ---------- API publik ----------
  setPaused(p: boolean) { this.paused = p; if (p) { this.stick.x = 0; this.stick.y = 0; this.keys.clear(); } }
  setStick(x: number, y: number) { this.stick.x = x; this.stick.y = y; }
  pressJump() { if (!this.paused && !this.over) this.jumpBuf = 0.15; }
  pressAction() { if (!this.paused && !this.over) this.mode.action(); }
  useHint() { if (!this.over) this.mode.hint(); }
  resetCamera() { this.resetting = true; }
  toast(m: string, k: 'good' | 'bad' | 'info' = 'info') { this.ev.onToast(m, k); }

  loseLife(msg: string, knock: boolean) {
    this.lives--;
    this.toast(msg, 'bad');
    sfx(knock ? 'hit' : 'bad');
    this.parts.burst(this.pos.clone().setY(this.pos.y + 1), 0xff4d6d, 14, 5);
    if (knock) { this.resetPlayer(); this.inv = 1.6; }
    if (this.lives <= 0) this.finish(false, 0, 'Kesempatan habis');
    else this.emitHud();
  }

  finish(win: boolean, stars: number, note: string) {
    if (this.over) return;
    this.over = true;
    sfx(win ? 'win' : 'lose');
    if (win) {
      const cols = [0xffd166, 0x7df9ff, 0xff6fae, 0x7bed9f, 0xffffff];
      cols.forEach((c) => this.parts.burst(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2)), c, 24, 6, 4));
    }
    this.endTimer = window.setTimeout(() => this.ev.onEnd({ win, stars, coins: this.coins, time: this.time, note }), win ? 1100 : 600);
  }

  resetPlayer() {
    this.pos.copy(this.spawn);
    this.vel.set(0, 0, 0);
    this.rig.group.position.copy(this.pos);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.endTimer);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.ro.disconnect();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mt = m.material as THREE.Material | THREE.Material[] | undefined;
      if (mt) (Array.isArray(mt) ? mt : [mt]).forEach((x) => {
        const map = (x as THREE.MeshBasicMaterial).map;
        if (map) map.dispose();
        x.dispose();
      });
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------- input ----------
  private onKeyDown = (ev: KeyboardEvent) => {
    if ((ev.target as HTMLElement | null)?.tagName === 'INPUT') return;
    const k = ev.key.toLowerCase();
    if (k === ' ' || k === 'spacebar') { ev.preventDefault(); if (!ev.repeat) this.pressJump(); return; }
    if (k === 'e') { if (!ev.repeat) this.pressAction(); return; }
    if (k === 'r') { this.resetCamera(); return; }
    this.keys.add(k);
    if (k.startsWith('arrow')) ev.preventDefault();
  };
  private onKeyUp = (ev: KeyboardEvent) => { this.keys.delete(ev.key.toLowerCase()); };
  private onBlur = () => { this.keys.clear(); };
  private onCtx = (ev: Event) => ev.preventDefault();
  private onWheel = (ev: WheelEvent) => { this.dist = Math.min(18, Math.max(5, this.dist + ev.deltaY * 0.01)); };
  private onDown = (ev: PointerEvent) => {
    this.drag = { x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, t: performance.now(), id: ev.pointerId };
    this.renderer.domElement.setPointerCapture(ev.pointerId);
    this.resetting = false;
  };
  private onMove = (ev: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== ev.pointerId) return;
    this.yaw -= (ev.clientX - d.x) * 0.006;
    this.pitch = Math.min(1.35, Math.max(0.12, this.pitch + (ev.clientY - d.y) * 0.005));
    d.x = ev.clientX;
    d.y = ev.clientY;
  };
  private onUp = (ev: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== ev.pointerId) return;
    this.drag = null;
    if (Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 6 && performance.now() - d.t < 350) this.pressAction();
  };

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------- loop ----------
  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.paused && !this.over) this.step(dt);
    this.parts.update(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private step(dt: number) {
    this.time += dt;
    this.t += dt;
    this.inv = Math.max(0, this.inv - dt);
    this.mode.update(dt, this.t);
    if (this.over) return;
    this.movePlayer(dt);
    this.updateMotes();
    this.hudT -= dt;
    if (this.hudT <= 0) { this.hudT = 0.15; this.emitHud(); }
  }

  private movePlayer(dt: number) {
    const k = this.keys;
    let ix = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0) + this.stick.x;
    let iy = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0) + this.stick.y;
    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    const tx = (cy * ix - sy * iy) * SPEED * this.char.speed;
    const tz = (-sy * ix - cy * iy) * SPEED * this.char.speed;
    const a = Math.min(1, dt * (this.grounded ? 14 : 5));
    this.vel.x += (tx - this.vel.x) * a;
    this.vel.z += (tz - this.vel.z) * a;
    this.vel.y = Math.max(-30, this.vel.y - GRAV * dt);

    this.coyote = this.grounded ? 0.12 : this.coyote - dt;
    this.jumpBuf -= dt;
    if (this.jumpBuf > 0 && this.coyote > 0) {
      this.vel.y = JUMP * this.char.jump;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuf = 0;
      sfx('jump');
      this.parts.burst(this.pos, this.char.trail, 6, 2);
    }

    if (this.grounded && this.support) { this.pos.x += this.support.dx; this.pos.z += this.support.dz; }
    const prevY = this.pos.y;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += this.vel.z * dt;

    const wasG = this.grounded;
    this.grounded = false;
    this.support = null;
    if (this.vel.y <= 0) {
      let best: Solid | null = null;
      for (const s of this.solids) {
        if (!s.solid) continue;
        const o = s.obj.position;
        if (Math.abs(this.pos.x - o.x) <= s.w / 2 + 0.2 && Math.abs(this.pos.z - o.z) <= s.d / 2 + 0.2 &&
            prevY >= o.y - 0.25 && this.pos.y <= o.y) {
          if (!best || o.y > best.obj.position.y) best = s;
        }
      }
      if (best) {
        const impact = this.vel.y;
        this.pos.y = best.obj.position.y;
        this.vel.y = 0;
        this.grounded = true;
        this.support = best;
        if (!wasG) {
          if (impact < -5) { sfx('land'); this.parts.burst(this.pos, 0xffffff, 6, 2); }
          if (this.mode.onLand) this.mode.onLand(best);
        }
      }
    }

    if (this.clampR > 0) {
      const r = Math.hypot(this.pos.x, this.pos.z);
      if (r > this.clampR) { this.pos.x *= this.clampR / r; this.pos.z *= this.clampR / r; }
      if (this.minR > 0 && r < this.minR && this.pos.y < 4) {
        const rr = Math.max(r, 0.001);
        this.pos.x *= this.minR / rr;
        this.pos.z *= this.minR / rr;
      }
    }

    if (this.pos.y < -14) {
      this.falls++;
      if (this.mode.onFall) this.mode.onFall();
      this.resetPlayer();
    }

    const sp = Math.hypot(this.vel.x, this.vel.z);
    const g = this.rig.group;
    if (sp > 0.8) g.rotation.y += wrap(Math.atan2(this.vel.x, this.vel.z) - g.rotation.y) * Math.min(1, dt * 14);
    g.position.copy(this.pos);
    g.visible = this.inv > 0 ? Math.floor(this.t * 20) % 2 === 0 : true;
    animateRig(this.rig, this.t, Math.min(1, sp / SPEED), !this.grounded);
    if (this.grounded && sp > 3 && Math.random() < dt * 14) this.parts.burst(this.pos, this.char.trail, 1, 0.6, 0.6);

    this.sun.position.set(this.pos.x + 18, this.pos.y + 30, this.pos.z + 10);
    this.sun.target.position.copy(this.pos);
  }

  private updateMotes() {
    const arr = (this.motes.geometry.attributes.position as THREE.BufferAttribute);
    const b = this.moteBase;
    for (let i = 0; i < b.length / 3; i++) {
      arr.setXYZ(
        i,
        this.pos.x + ((((b[i * 3] - this.pos.x + this.t * 0.3) % 40) + 40) % 40) - 20,
        b[i * 3 + 1] + Math.sin(this.t + i) * 0.4,
        this.pos.z + ((((b[i * 3 + 2] - this.pos.z) % 40) + 40) % 40) - 20,
      );
    }
    arr.needsUpdate = true;
  }

  private updateCamera(dt: number) {
    if (this.resetting) {
      const k = Math.min(1, dt * 8);
      this.yaw += wrap(0 - this.yaw) * k;
      this.pitch += (0.5 - this.pitch) * k;
      this.dist += (9 - this.dist) * k;
      if (Math.abs(wrap(this.yaw)) < 0.02 && Math.abs(this.pitch - 0.5) < 0.02 && Math.abs(this.dist - 9) < 0.05) this.resetting = false;
    }
    this.camY += (this.pos.y + 1.5 - this.camY) * Math.min(1, dt * 6);
    const cp = Math.cos(this.pitch);
    this.camera.position.set(
      this.pos.x + Math.sin(this.yaw) * cp * this.dist,
      this.camY + Math.sin(this.pitch) * this.dist,
      this.pos.z + Math.cos(this.yaw) * cp * this.dist,
    );
    if (this.clampR > 0) this.camera.position.y = Math.max(this.camera.position.y, 0.6);
    this.camera.lookAt(this.pos.x, this.camY, this.pos.z);
  }

  private emitHud() {
    const m = this.mode.hud();
    this.ev.onHud({
      title: this.cfg.title, goal: '', lines: [], progress: 0,
      lives: this.lives, maxLives: this.maxLives, coins: this.coins, time: this.time, ...m,
    });
  }
}
