import * as THREE from 'three';
import type { CharDef } from '../types';
import { animateRig, createCharacter } from './character';
import type { Rig } from './character';

/** Panggung 3D kecil untuk pratinjau karakter di Lobby. */
export class LobbyScene {
  private r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  private rig: Rig | null = null;
  private ring: THREE.Mesh;
  private spark: THREE.Points;
  private raf = 0;
  private t = 0;
  private pop = 0;
  private clock = new THREE.Clock();
  private ro: ResizeObserver;
  private dead = false;

  constructor(private host: HTMLElement, c: CharDef) {
    this.r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.r.setClearColor(0x000000, 0);
    this.r.domElement.style.cssText = 'display:block;width:100%;height:100%';
    host.prepend(this.r.domElement);
    this.cam.position.set(0, 1.7, 6);
    this.cam.lookAt(0, 1.05, 0);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8899cc, 1.1));
    const d = new THREE.DirectionalLight(0xffffff, 1.6);
    d.position.set(3, 5, 4);
    this.scene.add(d);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.3, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true }));
    pod.position.y = -0.15;
    this.scene.add(pod);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.05, 6, 40), new THREE.MeshBasicMaterial({ color: c.accent }));
    this.ring.rotation.x = Math.PI / 2;
    this.scene.add(this.ring);
    const n = 70;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (Math.random() - 0.5) * 7;
      p[i * 3 + 1] = Math.random() * 4;
      p[i * 3 + 2] = (Math.random() - 0.5) * 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.spark = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff3b0, size: 0.09 }));
    this.scene.add(this.spark);
    this.setChar(c);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.loop();
  }

  setChar(c: CharDef) {
    if (this.rig) this.scene.remove(this.rig.group);
    this.rig = createCharacter(c);
    this.scene.add(this.rig.group);
    (this.ring.material as THREE.MeshBasicMaterial).color.setHex(c.accent);
    this.pop = 1;
  }

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.r.setSize(w, h);
    this.cam.aspect = w / h;
    this.cam.position.z = w / h < 0.9 ? 7.2 : 6;
    this.cam.updateProjectionMatrix();
  }

  private loop = () => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.t += dt;
    this.pop = Math.max(0, this.pop - dt * 2.5);
    if (this.rig) {
      this.rig.group.rotation.y = this.t * 0.9;
      this.rig.group.position.y = Math.abs(Math.sin(this.t * 2.2)) * 0.12 + this.pop * 0.4;
      this.rig.group.scale.setScalar(1 + this.pop * 0.15);
      animateRig(this.rig, this.t, 0.15, false);
    }
    this.spark.rotation.y += dt * 0.2;
    this.r.render(this.scene, this.cam);
  };

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.r.dispose();
    this.r.domElement.remove();
  }
}
