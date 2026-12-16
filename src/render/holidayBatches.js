import * as T from 'three';
import { worldYaw } from '../world/factory.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { catalog, gameForm, gift, plush, bell } from './holidayForms.js';

const forms = new Map(catalog.map(([, , , key, build]) => [key, build]));
forms.set('bell',bell);
for (const animal of ['bunny', 'panda']) forms.set(animal, p => plush(p, animal));
export const wrapping = [0xc51e38, 0x18735a, 0x345cb7, 0x813bb2, 0xf09a29, 0x009ba5, 0xe04b84, 0xf8e7c6];
forms.set('giftPile', p => {
  for (let i = 0; i < 5; i++) {
    const top = i === 4;
    const paper = new T.MeshStandardMaterial({color: wrapping[i]});
    gift(p, top ? 0 : (i % 2 - .5) * 1.12, top ? 1 : 0, top ? 0 : (i < 2 ? -.56 : .56), 1, paper);
  }
});

// Bake the showroom parts to a single unit footprint. Parts which move together
// have a shared pivot and one instance buffer across the entire factory.
const finishes = {
  paint: new T.MeshStandardMaterial({vertexColors:true, metalness:.15, roughness:.38, side:T.DoubleSide}),
  trim: new T.MeshStandardMaterial({vertexColors:true, metalness:.66, roughness:.3, side:T.DoubleSide}),
  plush: new T.MeshStandardMaterial({vertexColors:true, roughness:.93}),
  glass: new T.MeshStandardMaterial({vertexColors:true, transparent:true, opacity:.26, depthWrite:false}),
  lamp: new T.MeshBasicMaterial({vertexColors:true, toneMapped:false}),
};
// One soft footprint per object, including when shadow maps are turned off.
export function contactShadows(scene, defs) {
  const pixels = new Uint8Array(64*64*4);
  for (let i=0;i<4096;i++) {
    const r2 = ((i%64-31.5)/32)**2 + ((Math.floor(i/64)-31.5)/32)**2;
    pixels.set([255,255,255,Math.round(255*Math.max(0,1-r2)**2)],i*4);
  }
  const map = new T.DataTexture(pixels,64,64);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map,color:0x281e1a,transparent:true,opacity:.35,depthWrite:false}),defs.length);
  mesh.frustumCulled=false;
  const indices=new Map(),hidden=new T.Matrix4().makeScale(0,0,0),matrix=new T.Matrix4(),rotation=new T.Matrix4();
  defs.forEach((def,i)=>{indices.set(def.id,i);mesh.setMatrixAt(i,hidden);});
  scene.add(mesh);
  return {
    place(def,x,z){
      const width=def.kind==='conveyor'?1.38:1.92;
      matrix.makeScale(def.nx*.5*width,1,def.nz*.92).premultiply(rotation.makeRotationY(worldYaw(def)));
      mesh.setMatrixAt(indices.get(def.id),matrix.setPosition(x,.013,z));
      mesh.instanceMatrix.needsUpdate=true;
    },
    hide(id){
      mesh.setMatrixAt(indices.get(id),hidden);
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}
function triangles(mesh, matrix) {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  for (const name of Object.keys(g.attributes)) if (!['position','normal'].includes(name)) g.deleteAttribute(name);
  return g.applyMatrix4(matrix);
}

function fitting(key, root) {
  // Rollers and jaws are constrained by the gameplay surfaces, not the decorative trim.
  if (key === 'conveyor') return new T.Matrix4().makeScale(1/4.95, .612, .428);
  if (key === 'robotArm') return new T.Matrix4().makeScale(1/3, 1/3, .5);
  const box = new T.Box3().setFromObject(root);
  const size = box.getSize(new T.Vector3()), center = box.getCenter(new T.Vector3());
  return new T.Matrix4().makeScale(1/size.x, 1/size.y, 1/size.z)
    .multiply(new T.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));
}

function compile(key) {
  const root = new T.Group();
  const animate = gameForm(() => forms.get(key)(root));
  root.updateMatrixWorld(true);
  const fit = fitting(key, root);
  const parts = new Map();
  function visit(node, pivot = null, joint = null) {
    if (node.userData.motion) pivot = node;
    joint = node.userData.joint ?? joint;
    if (node.isMesh) {
      const m = node.material;
      const finish = m.transparent ? 'glass' : m.emissiveIntensity > 1 ? 'lamp'
        : m.roughness > .9 ? 'plush' : !pivot && m.metalness > .55 ? 'trim' : 'paint';
      const id = [finish, pivot?.id, joint].join('/');
      if (!parts.has(id)) parts.set(id, {finish, joint, pivot, list:[]});
      const matrix = node.matrixWorld.clone();
      if (joint === 'boom') {
        matrix.premultiply(new T.Matrix4().makeScale(.53/2.17, 1/3, .5)
          .setPosition(-.26, .74 - 2.22/3, 0));
      } else if (joint) {
        matrix.premultiply(new T.Matrix4().makeScale(.25, 1/3, .5)
          .setPosition(.27 - 2.17*.25, .74 - 2.22/3, 0));
      } else matrix.premultiply(fit);
      const geo = triangles(node, matrix);
      const colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i=0;i<colors.length;i+=3) m.color.toArray(colors,i);
      geo.setAttribute('color', new T.BufferAttribute(colors,3));
      parts.get(id).list.push(geo);
    }
    for (const child of node.children) visit(child, pivot, joint);
  }
  visit(root);
  const batches = [];
  for (const {finish, joint, pivot, list} of parts.values()) {
    const geometry = mergeGeometries(list);
    const inverse = pivot && fit.clone().multiply(pivot.matrixWorld).invert();
    batches.push({geometry, material:finishes[finish], joint, pivot, inverse});
    for (const g of list) g.dispose();
  }
  // Keep only the transform hierarchy in the animation template.
  root.traverse(node => { if (node.isMesh) { node.geometry = null; node.material = null; } });
  return {batches, fit, root, animate};
}

// Three.js sets triangle winding per draw. Mirror a whole batch so its instances
// keep positive scales, including the moving wheels, spools and control panels.
export function facingGroups(list) {
  return [list.filter(d => !d.mirrorX), list.filter(d => d.mirrorX)].filter(group => group.length);
}

export function facingMesh(geometry, material, defs, sphere) {
  const mesh = new T.InstancedMesh(geometry, material, defs.length);
  mesh.boundingSphere = sphere;
  if (defs[0].mirrorX) {
    mesh.scale.x = -1;
    if (sphere) {
      mesh.boundingSphere = sphere.clone();
      mesh.boundingSphere.center.x *= -1;
    }
  }
  return mesh;
}

export function holidayBatches(key, list, scene, slots, meshes, animations) {
  if (!forms.has(key)) return false;
  const model = compile(key);
  for (const group of facingGroups(list)) addFacing(key, group, scene, slots, meshes, animations, model);
  return true;
}

function addFacing(key, list, scene, slots, meshes, animations, {batches, root, fit, animate}) {
  const modelMeshes = [];
  const dynamic = [];
  const bounds = new T.Box3();
  for (const d of list) {
    const radius = key === 'robotArm' ? 4 : Math.max(d.nx,d.ny,d.nz)*.5;
    bounds.expandByPoint(new T.Vector3(d.x-radius,0,d.z-radius));
    bounds.expandByPoint(new T.Vector3(d.x+radius,radius+1,d.z+radius));
  }
  const sphere = bounds.getBoundingSphere(new T.Sphere());
  const zero = new T.Matrix4().makeScale(0,0,0);
  for (const batch of batches) {
    const mesh = facingMesh(batch.geometry, batch.material, list, sphere);
    mesh.userData.joint = batch.joint;
    mesh.userData.design = key;
    mesh.castShadow = !batch.material.transparent && !batch.material.isMeshBasicMaterial;
    mesh.receiveShadow = true;
    mesh.frustumCulled = key !== 'guard';
    for (let i=0;i<list.length;i++) mesh.setMatrixAt(i,zero);
    if (batch.pivot) dynamic.push({...batch,mesh});
    scene.add(mesh);
    meshes.push(mesh);
    modelMeshes.push(mesh);
  }
  const instances = list.map((def,index) => {
    const slot = {def,index,meshes:modelMeshes,base:zero.clone(),visible:false};
    slots.set(def.id,slot);
    return slot;
  });
  if (dynamic.length) {
    const delta = new T.Matrix4(), world = new T.Matrix4();
    animations.push(time => {
      animate(time);
      root.updateMatrixWorld(true);
      for (const {mesh,pivot,inverse} of dynamic) {
        delta.multiplyMatrices(fit,pivot.matrixWorld).multiply(inverse);
        for (const slot of instances) {
          if (slot.visible) mesh.setMatrixAt(slot.index,world.multiplyMatrices(slot.base,delta));
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    });
  }
}

// Cargo rides on the belt and can tumble separately, so share geometry rather than transforms.
const miniatures = new Map();
export function miniature(parent, key) {
  if (!miniatures.has(key)) miniatures.set(key, compile(key).batches);
  const group = new T.Group();
  for (const {geometry,material} of miniatures.get(key)) {
    const mesh = new T.Mesh(geometry,material);
    mesh.scale.set(.62,.82,.56);
    mesh.position.y = -.41;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  parent.add(group);
  return group;
}

let parcelParts;
const ribbon = new T.MeshStandardMaterial({color:0xf3bd54,metalness:.57,roughness:.29,side:T.DoubleSide});
export function parcel(parent, size, paper) {
  if (!parcelParts) {
    const root = new T.Group();
    gameForm(() => gift(root,0,0,0,1,paper));
    root.updateMatrixWorld(true);
    const bins=[[],[],[]];
    root.traverse(o=>{
      if(!o.isMesh)return;
      const bin=o.material===paper?0:o.parent===root.children[0]?1:2;
      bins[bin].push(triangles(o,o.matrixWorld));
    });
    parcelParts=bins.map(bin=>mergeGeometries(bin));
    const bounds = new T.Box3();
    for(const geo of parcelParts){geo.computeBoundingBox();bounds.union(geo.boundingBox);}
    const height=bounds.max.y-bounds.min.y;
    for(const geo of parcelParts)geo.translate(0,-bounds.min.y,0).scale(.91,1.02/height,.91).translate(0,-.51,0);
  }
  const group=new T.Group();
  parcelParts.forEach((g,i)=>{
    const mesh=new T.Mesh(g,i===0?paper:ribbon);
    mesh.scale.setScalar(size);
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  });
  parent.add(group);
  return group;
}
