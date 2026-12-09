import * as THREE from 'three';

const CONFETTI_MAX = 600;
const CONFETTI_PER_BURST = 110;
const CONFETTI_COLORS = [0xff3b3b, 0x2ecc71, 0xffd54f, 0xffffff];
const PICKUP_MAX = 80;
const rand = (a, b) => a + Math.random() * (b - a);

/** Explosion flash, confetti, screen shake and currency pickups flying into Rudolph. */
export function createEffects(scene, game) {
  // --- flash
  const flash = new THREE.PointLight(0xffb74d, 0, 18, 1.5);
  scene.add(flash);

  // --- confetti (one InstancedMesh, ring buffer)
  const confGeo = new THREE.PlaneGeometry(0.14, 0.24);
  const confMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const confMesh = new THREE.InstancedMesh(confGeo, confMat, CONFETTI_MAX);
  confMesh.frustumCulled = false;
  confMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.Color();
  for (let i = 0; i < CONFETTI_MAX; i++) confMesh.setColorAt(i, col.setHex(CONFETTI_COLORS[i % 4]));
  scene.add(confMesh);
  const conf = Array.from({ length: CONFETTI_MAX }, () => ({
    life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(),
  }));
  let confNext = 0;
  const dummy = new THREE.Object3D();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CONFETTI_MAX; i++) confMesh.setMatrixAt(i, zero);

  // --- shake
  let shakeT = 0;
  let shakeAmp = 0;

  // --- pickups: small blocks that fly to Rudolph
  const pickGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const pickMats = {
    gear: new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.4, roughness: 0.4 }),
    star: new THREE.MeshStandardMaterial({ color: 0xffb300, emissive: 0xffb300, emissiveIntensity: 0.8 }),
  };
  const pickups = [];
  for (let i = 0; i < PICKUP_MAX; i++) {
    const m = new THREE.Mesh(pickGeo, pickMats.gear);
    m.visible = false;
    scene.add(m);
    pickups.push({ mesh: m, t: 0, delay: 0, from: new THREE.Vector3(), mid: new THREE.Vector3(), active: false });
  }

  let confettiScale = 1;
  let shakeOn = true;
  /** Low-spec mode trims confetti; the player can turn screen shake off. */
  function setQuality({ confettiScale: c = 1, shake: s = true } = {}) {
    confettiScale = c;
    shakeOn = s;
    if (!s) { shakeT = 0; shakeAmp = 0; game.shakeOffset?.set(0, 0, 0); }
  }

  function explode(at, scale = 1) {
    flash.position.set(at.x, at.y + 1.5, at.z + 1);
    flash.intensity = Math.max(flash.intensity, 70 + 40 * scale);
    const n = Math.round(CONFETTI_PER_BURST * Math.min(scale, 1.5) * confettiScale);
    for (let k = 0; k < n; k++) {
      const c = conf[confNext];
      confNext = (confNext + 1) % CONFETTI_MAX;
      c.life = rand(2.2, 3.4);
      c.p.set(at.x, at.y + 0.5, at.z);
      c.v.set(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(4, 11));
      c.r.set(rand(0, 6), rand(0, 6), 0);
      c.w.set(rand(-8, 8), rand(-8, 8), 0);
    }
  }

  function shake(amount = 0.4) {
    if (!shakeOn) return;
    shakeT = Math.max(shakeT, 0.4);
    shakeAmp = Math.max(shakeAmp, amount);
  }

  function spawnPickups(from, kind, n) {
    let made = 0;
    for (const p of pickups) {
      if (made >= n) break;
      if (p.active) continue;
      p.active = true;
      p.t = 0;
      p.delay = made * 0.04;
      p.mesh.material = pickMats[kind];
      p.from.set(from.x + rand(-0.8, 0.8), from.y + rand(0, 1), from.z + rand(-0.8, 0.8));
      p.mid.set(p.from.x + rand(-2, 2), p.from.y + rand(2, 4), p.from.z + rand(-2, 2));
      p.mesh.position.copy(p.from);
      p.mesh.visible = true;
      made++;
    }
  }

  const target = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  function update(dt) {
    flash.intensity *= Math.pow(0.02, dt);

    for (let i = 0; i < CONFETTI_MAX; i++) {
      const c = conf[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      c.v.y -= 7 * dt;
      c.v.multiplyScalar(Math.max(0, 1 - 1.6 * dt));
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < 0.03) { c.p.y = 0.03; c.v.set(0, 0, 0); c.w.set(0, 0, 0); }
      c.r.x += c.w.x * dt;
      c.r.y += c.w.y * dt;
      if (c.life <= 0) { confMesh.setMatrixAt(i, zero); continue; }
      dummy.position.copy(c.p);
      dummy.rotation.copy(c.r);
      dummy.scale.setScalar(Math.min(1, c.life * 2));
      dummy.updateMatrix();
      confMesh.setMatrixAt(i, dummy.matrix);
    }
    confMesh.instanceMatrix.needsUpdate = true;

    if (shakeT > 0) {
      shakeT -= dt;
      const s = Math.max(shakeT, 0) * shakeAmp * 1.5;
      game.shakeOffset.set(rand(-s, s), rand(-s, s), rand(-s, s));
      if (shakeT <= 0) { shakeAmp = 0; game.shakeOffset.set(0, 0, 0); }
    }

    const r = game.rudolph.group.position;
    target.set(r.x, 1.5, r.z);
    for (const p of pickups) {
      if (!p.active) continue;
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.t += dt / 0.6;
      const k = Math.min(p.t, 1);
      a.lerpVectors(p.from, p.mid, k);
      b.lerpVectors(p.mid, target, k);
      p.mesh.position.lerpVectors(a, b, k);
      p.mesh.rotation.x += dt * 8;
      p.mesh.rotation.y += dt * 6;
      if (k >= 1) { p.active = false; p.mesh.visible = false; }
    }
  }

  return { explode, shake, pickups: spawnPickups, update, setQuality };
}
