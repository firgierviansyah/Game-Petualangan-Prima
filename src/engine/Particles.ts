import * as THREE from 'three';

export class Particles {
  private n: number;
  private pos: Float32Array;
  private col: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private i = 0;
  private geo = new THREE.BufferGeometry();

  constructor(scene: THREE.Scene, n = 320) {
    this.n = n;
    this.pos = new Float32Array(n * 3).fill(-999);
    this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    const pa = new THREE.BufferAttribute(this.pos, 3);
    pa.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', pa);
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const pts = new THREE.Points(this.geo,
      new THREE.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, depthWrite: false }));
    pts.frustumCulled = false;
    scene.add(pts);
  }

  burst(p: THREE.Vector3, color: number, count = 18, speed = 4, up = 2) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const j = this.i;
      this.i = (this.i + 1) % this.n;
      this.pos[j * 3] = p.x;
      this.pos[j * 3 + 1] = p.y;
      this.pos[j * 3 + 2] = p.z;
      this.vel[j * 3] = (Math.random() - 0.5) * speed;
      this.vel[j * 3 + 1] = Math.random() * speed * 0.6 + up * 0.5;
      this.vel[j * 3 + 2] = (Math.random() - 0.5) * speed;
      this.col[j * 3] = c.r;
      this.col[j * 3 + 1] = c.g;
      this.col[j * 3 + 2] = c.b;
      this.life[j] = 0.7 + Math.random() * 0.5;
    }
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  update(dt: number) {
    for (let j = 0; j < this.n; j++) {
      if (this.life[j] <= 0) continue;
      this.life[j] -= dt;
      this.vel[j * 3 + 1] -= 9 * dt;
      this.pos[j * 3] += this.vel[j * 3] * dt;
      this.pos[j * 3 + 1] += this.vel[j * 3 + 1] * dt;
      this.pos[j * 3 + 2] += this.vel[j * 3 + 2] * dt;
      if (this.life[j] <= 0) this.pos[j * 3 + 1] = -999;
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
