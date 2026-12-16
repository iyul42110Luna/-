import * as T from 'three';

// Bend in batch space after joint animation, so panels sharing a seam stay together.
// The base remains planted. Keep the transfer claw and the belt's load path aligned.
const bend = `
attribute vec4 damageAnchor; // batch x,z, height, half width
attribute vec4 damageState;  // crushed fraction, recoil, signed seed, mechanism
varying vec4 vDent;
vec4 buckle(vec4 p) {
  float wear = damageState.x;
  vDent = vec4(0.);
  if (wear <= 0.) return p;
  float kick = damageState.y;
  float seed = damageState.z;
  vec2 local = p.xz - damageAnchor.xy;
  float h = p.y / damageAnchor.z;
  float u = local.x / damageAnchor.w * sign(seed);
  float w = local.y / damageAnchor.w;
  vDent = vec4(local.x * sign(seed), p.y, local.y + seed, wear);
  float flex = smoothstep(.01,.65,h);
  if (damageState.w == 1.) flex *= smoothstep(.14,.86,abs(local.y));
  if (damageState.w == 2.) flex *= 1. - smoothstep(.55,1.75,length(local));
  float crease = abs(h - .51 + .14*u - .06*w);
  float fold = 1. - smoothstep(.01,.23,crease);
  float crush = wear * (.16 + .21*smoothstep(-.7,.8,u)) + .12*kick;
  p.y *= 1. - flex * crush;
  p.x += flex * sign(seed) * damageAnchor.w *
    (wear * (.29*h - .25*fold*u) + .13*kick);
  p.z += flex * damageAnchor.w * (wear * (.10*h + .14*fold*w) - .07*kick);
  return p;
}
`;

// Fractures are fixed to the model, including on moving guards. Cut through the
// middle of the split at high damage and retain a bright exposed edge.
const cracks = `
if (vDent.w > 0.) {
  vec3 p = vDent.xyz;
  float s = p.x + .61*p.z;
  float y = p.y + .13*p.z;
  float jag = abs(fract(2.3*y)-.5)*.25 + abs(fract(6.7*y)-.5)*.105;
  float seam = abs(fract(.81*s + .38*y + jag) - .5);
  float branch = abs(fract(y - .42*s + .6*jag) - .45);
  float cut = min(seam, branch + .21*(1.-vDent.w));
  float depth = vDent.w * (.73 + .27*sin(5.*s + 3.*y));
  if (cut < .059*(depth-.54)) discard;
  diffuseColor.rgb *= 1. - .36*vDent.w;
  if (cut < .092*depth) diffuseColor.rgb = vec3(.49,.32,.19);
  if (cut < .068*depth) diffuseColor.rgb = vec3(.028,.013,.011);
}
`;

function patch(shader) {
  let vertex = shader.vertexShader;
  for (const [chunk, variable] of [['project_vertex','mvPosition'], ['worldpos_vertex','worldPosition']]) {
    const source = T.ShaderChunk[chunk].replace('instanceMatrix * ' + variable,
      'buckle(instanceMatrix * ' + variable + ')');
    vertex = vertex.replace('#include <' + chunk + '>', source);
  }
  shader.vertexShader = bend + vertex;
  shader.fragmentShader = 'varying vec4 vDent;\n' + shader.fragmentShader
    .replace('#include <alphatest_fragment>', cracks + '\n#include <alphatest_fragment>');
}

export function createImpactDamage(meshes) {
  const materials = new Map();
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = patch;
  for (const mesh of meshes) {
    // Geometry buffers are shared across zones and mirrored batches. Only the
    // instance attributes belong to this draw, so never duplicate the vertices.
    const source = mesh.geometry;
    const geometry = new T.BufferGeometry();
    geometry.index = source.index;
    geometry.attributes = { ...source.attributes };
    for (const name of ['damageAnchor','damageState']) {
      geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(mesh.count*4),4)
        .setUsage(T.DynamicDrawUsage));
    }
    mesh.geometry = geometry;
    if (!materials.has(mesh.material)) {
      const material = mesh.material.clone();
      material.onBeforeCompile = patch;
      materials.set(mesh.material, material);
    }
    mesh.material = materials.get(mesh.material);
    mesh.customDepthMaterial = depth;
  }

  const active = new Set();
  function write(slot, kick) {
    const { def, wear, x, z } = slot;
    const type = def.kind === 'conveyor' ? 1 : def.kind === 'robotArm' ? 2 : 0;
    const seed = Math.sin(def.x*78.23 + def.z*21.4) || 1;
    function set(mesh, index) {
      const { damageAnchor, damageState } = mesh.geometry.attributes;
      damageAnchor.setXYZW(index, mesh.scale.x*x, z, def.ny*.5, def.nx*.25);
      damageState.setXYZW(index, wear, kick, seed, type);
      damageAnchor.needsUpdate = damageState.needsUpdate = true;
    }
    for (const mesh of slot.meshes) set(mesh, slot.index);
    slot.driveParts?.(set);
  }
  function set(slot, hp, maxHp, animate = false) {
    const previous = slot.wear ?? 0;
    const target = maxHp > 1 ? (maxHp-hp)/(maxHp-1) : 0;
    active.delete(slot);
    if (animate) {
      slot.start = previous;
      slot.target = target;
      slot.elapsed = 0;
      active.add(slot);
      return;
    }
    slot.wear = target;
    slot.kick = 0;
    if (previous || target) write(slot, 0);
  }
  function update(dt) {
    for (const slot of active) {
      const t = slot.elapsed += dt;
      // Compress for 65 ms, then rebound around the new permanent crease.
      const phase = Math.min(1, t / .065);
      slot.wear = T.MathUtils.lerp(slot.start, slot.target, phase * (2 - phase));
      const rebound = Math.max(0, t - .065);
      slot.kick = t >= .46 ? 0 : phase * Math.exp(-10*rebound)*Math.cos(34*rebound);
      write(slot, slot.kick);
      if (t >= .46) active.delete(slot);
    }
  }
  return { set, update, move(slot) { if (slot.wear) write(slot, slot.kick ?? 0); } };
}
