import * as THREE from 'three';

// Painted service areas stay on the floor after their equipment is gone.
export function workshopMarkings(scene, zone) {
  const center = (zone.bounds.minX + zone.bounds.maxX) / 2;
  const gold = 0xefad34, white = 0xf5f2dc, slate = 0x416371;
  const strokes = [];
  function line(x1,z1,x2,z2,color=gold,width=0.09) {
    strokes.push({ x:(x1+x2)/2, z:(z1+z2)/2, length:Math.hypot(x2-x1,z2-z1),
      angle:-Math.atan2(z2-z1,x2-x1), color, width });
  }
  function outline(points, color) {
    for (let i=1;i<points.length;i++) line(...points[i-1],...points[i],color);
  }
  function ring(x,z,r,color,arc=2*Math.PI) {
    const n=Math.ceil(arc*7);
    const points=Array.from({length:n+1},(_,i)=>{
      const a=(i/n-.5)*arc;
      return [x+r*Math.cos(a),z+r*Math.sin(a)];
    });
    outline(points,color);
  }
  function corners(x,z,w,d,color) {
    for (const i of [-1,1]) for (const j of [-1,1]) {
      const a=x+w*i/2,b=z+d*j/2;
      outline([[a-i*1.1,b],[a,b],[a,b-j*.8]],color);
    }
  }
  function arrow(x,z) {
    line(x-.48,z-.52,x,z,white,.17);
    line(x,z,x-.48,z+.52,white,.17);
  }
  switch (zone.key) {
    case 'packing':
      // Feed material from the back and send wrapped parcels to the front belt.
      outline([[-19,-3.9],[-16,-3.9],[-16,-.45],[-11.3,-.45],[-11.3,-4.1],[-3.5,-4.1]],gold);
      outline([[-14,10],[-14,5.1],[-11.2,2.3],[-3.6,2.3],[-3.6,6.4],[-.65,6.4]],gold);
      corners(9.6,-5.15,11.2,5.4,slate);
      for(const x of [-14,-4,4,14]) arrow(x,1);
      break;
    case 'toys':
      for(const x of [-10,0,10]) ring(x,-6,2.24,white);
      corners(-11,0,7.8,8,slate);
      corners(13,8,10,4.4,gold);
      outline([[-7.6,5.5],[-2.1,5.5],[1.6,3.9],[5.2,3.9]],gold);
      break;
    case 'hangar':
      for (const z of [-.3,3.3]) line(-16,z,16,z,white,.14);
      for(let x=-15;x<16;x+=3)line(x,1.5,x+1.5,1.5,white,.16);
      for(const obj of zone.objects) if(obj.kind==='sleigh') corners(obj.x-center,obj.z,4.2,3.3,gold);
      break;
    case 'freezer':
      corners(-10.7,-.1,7.9,8.3,white);
      corners(9.2,5.8,8,9,white);
      for(const x of [-3.3,3.2])line(x,-7.8,x,10,slate,.12);
      for(const z of [-5,0,5])arrow(0,z);
      break;
    case 'dispatch':
      for(const [x,z,w,d] of [[-13.45,-5.1,8.7,6.2],[-12.8,7.3,7.2,6.3],[7.9,8.1,8,4.2],[7.8,-5.2,6.6,6.2]]) {
        corners(x,z,w,d,gold);
        for(let i=-2;i<=2;i++)line(x+i*.58-.14,z+d/2,x+i*.58+.14,z+d/2-.42,slate,.22);
      }
      for(const x of [-14,-6,0,8,14])arrow(x,1.18);
      break;
    case 'control':
      ring(0,1,3.23,gold);
      ring(0,1,3.53,slate,Math.PI*1.57);
      for(const [x,z] of [[-14,-6.2],[14.7,-6.1]])corners(x,z,9.7,3.7,white);
      for(const z of [.21,1.79])line(-16,z,-3.46,z,slate);
      break;
  }
  if (!strokes.length) return;
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new THREE.MeshStandardMaterial({roughness:.86}),strokes.length);
  const matrix=new THREE.Matrix4(),scale=new THREE.Vector3(),color=new THREE.Color();
  strokes.forEach(({x,z,length,width,angle,color:tint},i)=>{
    matrix.makeRotationY(angle).scale(scale.set(length+.025,1,width)).setPosition(x,.008,z);
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,color.setHex(tint));
  });
  mesh.position.x=center;
  mesh.receiveShadow=true;
  scene.add(mesh);
}
