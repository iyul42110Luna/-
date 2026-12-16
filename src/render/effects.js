import * as THREE from 'three';

const CONFETTI_MAX = 600;
const DEFAULT_PARTICLES = {
  colors: [0xff3b3b, 0x2ecc71, 0xffd54f, 0xffffff], count: 110,
  size: [1, 1], rise: 1, spread: 1, gravity: 7, drag: 1.6, life: 2.8,
};
const PICKUP_MAX = 80;
const rand = (a, b) => a + Math.random() * (b - a);

function hazeTexture() {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const radius = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
    const i = (y * size + x) * 4;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
    pixels[i + 3] = Math.round(132 * Math.max(0, 1 - radius * radius) ** 3);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Explosion flash, confetti, screen shake and currency pickups flying into Rudolph. */
export function createEffects(scene, game) {
  // --- flash
  const flash = new THREE.PointLight(0xffb74d, 0, 18, 1.5);
  scene.add(flash);

  const col = new THREE.Color();
  const dummy = new THREE.Object3D();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();

  function particlePool(width, height, material, capacity, cloud = false) {
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(width, height), material, capacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    const particles = Array.from({ length: capacity }, () => ({
      life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(),
    }));
    return { mesh, particles, next: 0, live: 0, cloud };
  }
  const confetti = particlePool(0.14, 0.24, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETTI_MAX);
  const haze = particlePool(1.7, 1.25, new THREE.MeshBasicMaterial({
    map: hazeTexture(), transparent: true, opacity: 0.64, depthWrite: false, side: THREE.DoubleSide,
  }), 72, true);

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

  function emit(pool, at, scale, recipe) {
    const { mesh, particles, cloud } = pool;
    const n = Math.round(recipe.count * Math.min(scale, 1.5) * confettiScale);
    for (let k = 0; k < n; k++) {
      const i = pool.next;
      const p = particles[i];
      pool.next = (i + 1) % particles.length;
      if (p.life <= 0) pool.live++;
      p.maxLife = p.life = recipe.life * rand(0.8, 1.2);
      p.recipe = recipe;
      p.size = rand(0.7, 1.25);
      p.p.set(at.x, at.y * (cloud ? 0.65 : 1) + (cloud ? 0.05 : 0.5), at.z);
      p.v.set(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(4, 11));
      p.v.set(p.v.x * recipe.spread, p.v.y * recipe.rise, p.v.z * recipe.spread);
      p.r.set(rand(0, 6), rand(0, 6), 0);
      p.w.set(rand(-8, 8), rand(-8, 8), 0);
      mesh.setColorAt(i, col.setHex(recipe.colors[Math.floor(Math.random() * recipe.colors.length)]));
      mesh.setMatrixAt(i, zero);
      mesh.count = Math.max(mesh.count, i + 1);
    }
    if (n) {
      mesh.instanceColor.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function explode(at, scale = 1, style) {
    flash.color.setHex(style?.flash ?? 0xffb74d);
    flash.position.set(at.x, at.y + 1.5, at.z + 1);
    flash.intensity = Math.max(flash.intensity, 70 + 40 * scale);
    emit(confetti, at, scale, style?.particles ?? DEFAULT_PARTICLES);
    if (style?.haze) emit(haze, at, scale, style.haze);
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

  function moveParticles(pool, dt) {
    if (!pool.live) return;
    const { mesh, particles, cloud } = pool;
    for (let i = 0; i < mesh.count; i++) {
      const p = particles[i];
      if (p.life <= 0) continue;
      const { gravity, drag, size, streak } = p.recipe;
      p.life -= dt;
      p.v.y -= gravity * dt;
      p.v.multiplyScalar(Math.max(0, 1 - drag * dt));
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < 0.03) {
        p.p.y = 0.03;
        p.v.set(0, 0, 0);
        p.w.set(0, 0, 0);
        if (streak) p.life = 0;
      }
      if (p.life <= 0) {
        pool.live--;
        mesh.setMatrixAt(i, zero);
        continue;
      }
      dummy.position.copy(p.p);
      let scale = p.size * Math.min(1, p.life * 2);
      if (cloud) {
        dummy.quaternion.copy(game.camera.quaternion);
        scale = p.size * (1.4 - p.life / p.maxLife) * Math.min(1, 5 * p.life / p.maxLife);
      } else if (streak) {
        dummy.quaternion.setFromUnitVectors(up, direction.copy(p.v).normalize());
      } else {
        p.r.x += p.w.x * dt;
        p.r.y += p.w.y * dt;
        dummy.rotation.copy(p.r);
      }
      dummy.scale.set(scale * size[0], scale * size[1], scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    if (!pool.live) { mesh.count = 0; pool.next = 0; }
    mesh.instanceMatrix.needsUpdate = true;
  }

  function resetBursts() {
    for (const pool of [confetti, haze]) {
      for (let i = 0; i < pool.mesh.count; i++) {
        pool.particles[i].life = 0;
        pool.mesh.setMatrixAt(i, zero);
      }
      pool.mesh.instanceMatrix.needsUpdate = true;
      pool.mesh.count = pool.next = pool.live = 0;
    }
    flash.intensity = shakeT = shakeAmp = 0;
    game.shakeOffset?.set(0, 0, 0);
  }

  function update(dt) {
    flash.intensity *= Math.pow(0.02, dt);
    moveParticles(confetti, dt);
    moveParticles(haze, dt);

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

  return { explode, shake, pickups: spawnPickups, update, setQuality, resetBursts };
}
