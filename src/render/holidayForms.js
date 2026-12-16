import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'
let compact=false
export function gameForm(build) {
 const prev=compact
 compact=true
 try { return build() } finally { compact=prev }
}
const pi=Math.PI,H=pi/2
const mat=(color,metalness=.05,roughness=.4,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra})
const brass=mat(0xe6ae51,.82,.24), steel=mat(0xc6d1d4,.83,.29), black=mat(0x203039,.5,.37), rubber=mat(0x18232b,.01,.72)
const ivory=mat(0xffefd1,.14,.3), red=mat(0xb31c31,.32,.23), pine=mat(0x0b6259,.32,.26), sky=mat(0x57a2ae,.28,.3), light=mat(0xffda89,.1,.23,{emissive:0xff9900,emissiveIntensity:1.6}), ice=mat(0xb6faff,.2,.18,{emissive:0x17bccc,emissiveIntensity:1.7})
function group(parent,x=0,y=0,z=0){
 const o=new T.Group();parent?.add(o);o.position.set(x,y,z);return o
}
function put(p,g,m,x,y,z,rx=0,ry=0,rz=0){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);p.add(o);return o
}
function ball(p,m,x,y,z,w,h=w,d=w){
 const o=put(p,new T.SphereGeometry(1,compact?12:32,compact?8:22),m,x,y,z);o.scale.set(w,h,d);return o
}
function box(p,m,x,y,z,w,h,d,r=.04){
 return put(p,compact && Math.min(w,h,d)<.09 ? new T.BoxGeometry(w,h,d) : new RoundedBoxGeometry(w,h,d,compact?1:3,Math.min(r,w*.48,h*.48,d*.48)),m,x,y,z)
}
function cyl(p,m,x,y,z,r,h,axis='y',r2=r,n=40){
 return put(p,new T.CylinderGeometry(r,r2,h,compact?Math.min(n,r>.4?22:10):n),m,x,y,z,axis==='z'?H:0,0,axis==='x'?H:0)
}
function ring(p,m,x,y,z,r,t,axis='y'){
 return put(p,new T.TorusGeometry(r,t,compact?6:10,compact?22:48),m,x,y,z,axis==='y'?H:0,axis==='x'?H:0)
}
function line(p,m,r,points,closed=false){
 const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)),closed)
 return put(p,new T.TubeGeometry(path,compact?Math.max(8,points.length*2):Math.max(18,points.length*6),r,compact?5:10,closed),m,0,0,0)
}
function lathe(p,m,x,y,z,profile){
 return put(p,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),compact?24:56),m,x,y,z)
}
function rod(p,m,a,b,r,t=r){
 const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u)
 const o=cyl(p,m,...u.lerp(v,.5).toArray(),t,dir.length(),'y',r)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return o
}
function label(p,str,x,y,z,w,h,bg='#123e39',fg='#ffe1a4'){
 if(compact||typeof document==='undefined')return
 const c=document.createElement('canvas');c.width=512;c.height=128
 const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(7,7,498,114)
 ctx.fillStyle=fg;ctx.font='bold 66px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(str,256,68,468)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 put(p,new T.PlaneGeometry(w,h),mat(0xffffff,.08,.5,{map}),x,y,z)
}
function dial(p,x,y,z,r){
 cyl(p,brass,x,y,z,r,.11,'z');cyl(p,ivory,x,y,z+.062,r*.84,.02,'z')
 for(let i=-5;i<=5;i++){
  const a=i*.45
  box(p,black,x+Math.sin(a)*r*.65,y+Math.cos(a)*r*.65,z+.078,.012,r*.16,.01).rotation.z=-a
 }
 rod(p,red,[x,y,z+.09],[x+.43*r,y+.4*r,z+.09],.016,.007)
 cyl(p,black,x,y,z+.09,.034,.02,'z')
}
function bolt(p,x,y,z){cyl(p,steel,x,y,z,.041,.038,'z',.041,6)}
function cloth(color){
 const a=new Uint8Array(128*128);let s=3
 for(let i=0;i<a.length;i++){s=(s*16807)%2147483647;a[i]=s%255}
 const t=new T.DataTexture(a,128,128,T.RedFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(4,3);t.needsUpdate=true
 return mat(color,0,.94,{bumpMap:t,bumpScale:.0025})
}
const fur=cloth(0xa85b2e), honey=cloth(0xcf8240), cream=cloth(0xffdfaf), knit=cloth(0xc21933), eye=mat(0x211215,.12,.12)
function eyes(p,x,y,z,r){
 for(const s of [-1,1]){
  ball(p,eye,s*x,y,z,r,r*1.16,r*.84)
  ball(p,ivory,s*x-r*.29,y+r*.44,z+r*.68,r*.21)
 }
}
function bow(p,m,x,y,z,size){
 const g=group(p,x,y,z);g.scale.setScalar(size)
 for(const s of [-1,1]){
  const curve=new T.CatmullRomCurve3([[0,.06,0],[s*.34,.35,0],[s*.62,.32,0],[s*.65,.17,0],[s*.4,.09,0],[0,.06,0]].map(v=>new T.Vector3(...v)))
  const pts=[],ids=[]
  for(let i=0;i<=36;i++){
   const v=curve.getPoint(i/36)
   for(const d of [-1,1])pts.push(v.x,v.y+d*.018,d*.135+v.x*.25*s)
   const j=i*2;if(i)ids.push(j-2,j-1,j,j,j-1,j+1)
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(ids);geo.computeVertexNormals()
  const ribbon=m.clone();ribbon.side=T.DoubleSide;put(g,geo,ribbon,0,0,0)
  if(!compact)for(const d of [-1,1])line(g,m,.012,curve.getPoints(16).map(v=>[v.x,v.y+d*.018,d*.135+v.x*.25*s]))
 }
 box(g,m,0,.13,0,.26,.23,.32,.09)
}
export function gift(parent,x,y,z,size=1,m=red){
 const p=group(parent,x,y,z);p.scale.setScalar(size)
 box(p,m,0,.41,0,1,.8,1,.08);box(p,m,0,.79,0,1.05,.18,1.05,.055)
 for(const s of [-1,1]){
  box(p,brass,0,.44,s*.507,.17,.86,.04)
  box(p,brass,s*.507,.44,0,.04,.86,.17)
  if(!compact)for(let i=-2;i<=2;i++)for(let j=0;j<3;j++)if(i){
   const star=box(p,brass,i*.188,.16+j*.19,s*.501,.04,.04,.008);star.rotation.z=pi/4
  }
 }
 box(p,brass,0,.885,0,.17,.024,1.03);box(p,brass,0,.885,0,1.03,.024,.17)
 bow(p,brass,0,.89,0,.68)
 return p
}
function scarf(p,y,r){
 for(let i=0;i<3;i++)ring(p,knit,0,y+i*.07,0,r,r<.3?.061:.085).scale.y=.88
 const flap=box(p,knit,.22,y-.18,r,.25,.7,.12,.06);flap.rotation.z=.31
 for(let i=0;i<2;i++)box(flap,cream,0,-.22+i*.08,.059,.25,.03,.012)
 for(let i=-2;i<=2;i++)cyl(flap,knit,i*.048,-.39,0,.018,.12)
}
// Smooth union of the chest, hips and neck. Only the lower legs pivot.
let torso
function deerTorso(){
 if(torso)return torso
 const n=48,field=new MarchingCubes(n,fur,false,false,24000)
 field.isolation=0
 const blend=(a,b,k)=>Math.max(a,b)+Math.max(0,k-Math.abs(a-b))**2/(4*k)
 for(let iz=0;iz<n;iz++)for(let iy=0;iy<n;iy++)for(let ix=0;ix<n;ix++){
  const x=(ix/n*2-1)*1.3,y=(iy/n*2-1)*1.3+1.46,z=(iz/n*2-1)*1.3
  const belly=1-(x/.52)**2-((y-1.28)/.55)**2-(z/.92)**2
  const neck=1-(x/.278)**2-((y-1.818)/.673)**2-((z-.594-(y-1.818)*.32)/.285)**2
  const hip=1-((Math.abs(x)-.246)/.171)**2-((y-1.048)/.386)**2-((Math.abs(z)-.486)/.198)**2
  field.field[ix+n*(iy+n*iz)]=blend(blend(belly,neck,.44),hip,.57)
 }
 field.update()
 torso=new T.BufferGeometry()
 for(const key of ['position','normal'])torso.setAttribute(key,new T.BufferAttribute(field.geometry.attributes[key].array.slice(0,field.count*3),3))
 torso.scale(1.3,1.3,1.3).translate(0,1.46,0)
 field.geometry.dispose()
 return torso
}
export function deer(p){
 const body=group(p,0,0,-.25)
 const legs=[]
 put(body,deerTorso(),fur,0,0,0)
 ball(body,cream,0,1.6,-.84,.15,.3,.17).rotation.x=-.7
 for(const s of [-1,1]){
  for(const front of [-1,1]){
   const limb=group(body,s*.246,.902,front*.486)
   legs.push(limb)
   lathe(limb,fur,0,0,0,[[0,-.704],[.094,-.704],[.104,-.45],[.118,-.3],[.112,-.19],[.128,-.1],[.13,.03],[.098,.127],[0,.152]])
   cyl(limb,cream,0,-.661,0,.102,.154)
   ball(limb,eye,0,-.784,.031,.128,.121,.169)
  }
  for(let i=0;i<6;i++){
   const y=1.44+.105*(i%2), z=-.51+i*.134
   const x=.52*Math.sqrt(1-((y-1.28)/.55)**2-(z/.92)**2)
   ball(body,cream,s*(x-.008),y,z,.022,.036,.041)
  }
 }
 const collar=group(body,0,1.912,.638);scarf(collar,0,.28)
 ball(collar,brass,-.05,-.113,.373,.105);ring(collar,brass,-.05,-.113,.373,.105,.012)
 const h=group(body,0,2.52,.83);h.rotation.y=-.14
 ball(h,honey,0,.01,0,.576,.554,.534)
 ball(h,cream,0,-.166,.402,.421,.287,.291)
 eyes(h,.249,.089,.461,.092)
 const nose=ball(h,mat(0xf21b2b,.22,.16,{emissive:0xbb0010,emissiveIntensity:.48}),0,-.052,.672,.206,.168,.172)
 line(h,eye,.012,[[-.14,-.227,.663],[0,-.264,.683],[.14,-.227,.663]])
 for(const s of [-1,1]){
  const ear=group(h,s*.53,.277,-.04);ear.rotation.z=-s*.93
  ball(ear,honey,0,.11,0,.145,.331,.105);ball(ear,mat(0xe99975),0,.12,.065,.095,.245,.052)
  const branch=(pts,r)=>{for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],q=r*(1-i/(pts.length+.35));rod(h,fur,a,b,r*(1-(i-1)/(pts.length+.35)),q);ball(h,fur,...b,q)
  }}
  branch([[s*.24,.4,-.09],[s*.37,.69,-.12],[s*.64,.83,-.14],[s*.79,1.04,-.18],[s*.81,1.23,-.14]],.104)
  branch([[s*.4,.68,-.12],[s*.37,.92,-.085],[s*.42,1.13,-.04]],.075)
  branch([[s*.64,.83,-.14],[s*.91,.89,-.06],[s*1.015,1.02,-.02]],.061)
  ring(h,brass,s*.29,.52,-.1,.104,.024)
  line(h,fur,.026,[[s*.17,.275,.446],[s*.24,.308,.393],[s*.315,.274,.359]])
 }
 p.userData.rig={body,head:h,nose,legs}
 return t=>{h.rotation.y=-.12+.15*Math.sin(t*1.4);h.rotation.x=.055*Math.sin(t*2);body.scale.y=1+.008*Math.sin(t*3)}
}
function bear(p,variant='bear'){
 const bunny=variant==='bunny', panda=variant==='panda'
 const honey=panda?cream:bunny?cloth(0xe1b498):cloth(0xcf8240)
 const limb=panda?eye:honey
 ball(p,honey,0,.96,0,.68,.82,.57);ball(p,cream,0,.92,.325,.49,.58,.29)
 const h=group(p,0,1.97,0);ball(h,honey,0,0,0,.85,.75,.69)
 for(const s of [-1,1]){
  if(bunny){
   const ear=group(h,s*.364,.76,0);ear.rotation.z=-s*.256
   ball(ear,honey,0,.187,0,.214,.672,.165)
   ball(ear,cloth(0xe6958c),0,.236,.071,.126,.512,.111)
  }else{
   ball(h,limb,s*.61,.51,0,.345,.34,.2)
   ball(h,panda?fur:cream,s*.61,.51,.125,.21,.211,.1)
   if(panda)ball(h,eye,s*.306,.068,.597,.183,.236,.091).rotation.z=s*.43
  }
  ball(p,limb,s*.67,1.06,.055,.27,.52,.295).rotation.z=.42*s
  ball(p,limb,s*.51,.38,.396,.398,.375,.436)
  ball(p,cream,s*.51,.37,.76,.24,.22,.075)
  for(let i=-1;i<=1;i++)ball(p,fur,s*.51+i*.1,.48,.827,.033)
 }
 eyes(h,.3,.067,panda?.677:.63,.078)
 ball(h,cream,0,-.176,.629,.38,.25,.19);ball(h,eye,0,-.099,.807,.135,.08,.055)
 for(const s of [-1,1])line(h,fur,.015,[[0,-.15,.82],[0,-.222,.82],[s*.104,-.25,.807],[s*.153,-.21,.79]])
 scarf(p,1.32,.544)
 h.userData.motion=true
 return t=>{h.rotation.z=.09*Math.sin(t*1.25)}
}

export function bell(p){
 lathe(p,brass,0,0,0,[[0,.076],[.391,.076],[.41,.129],[.289,.232],[.218,.562],[.149,.654],[0,.71]])
 ring(p,red,0,.229,0,.291,.022)
 ring(p,brass,0,.77,0,.097,.03,'z')
 ball(p,black,0,.084,0,.084)
}
function base(p,x,y,z,r){
 for(const [m,dy,w,h] of [[black,.06,1,.12],[brass,.145,.97,.05],[pine,.255,.91,.18],[brass,.365,.87,.045],[black,.426,.78,.08]])cyl(p,m,x,y+dy,z,w*r,h)
 for(let i=0;i<16;i++)cyl(p,steel,x+r*.825*Math.cos(i*pi/8),y+.36,z+r*.825*Math.sin(i*pi/8),.035,.05,'y',.035,6)
}
function basePad(p){
 box(p,black,.35,.45,0,1.27,.15,.75,.071)
}
function arm(p){
 base(p,0,0,0,1)
 const rig=group(p,0,.57,0)
 const pivot=(x,y,z,r)=>{
  cyl(rig,black,x,y,z,r,.62,'z')
  for(const s of [-1,1]){
   cyl(rig,brass,x,y,s*.32,r*.84,.08,'z')
   cyl(rig,red,x,y,s*.374,r*.7,.05,'z')
   cyl(rig,steel,x,y,s*.416,r*.38,.045,'z')
   for(let i=0;i<6;i++)bolt(rig,x+r*.55*Math.cos(i*pi/3),y+r*.55*Math.sin(i*pi/3),s*.408)
  }
 }
 pivot(0,.12,0,.435);pivot(-.62,1.79,0,.365)
 box(rig,red,-.31,.95,0,.6,1.83,.51,.18).rotation.z=.355
 rod(rig,black,[-.34,.09,.13],[-.773,1.17,.13],.099)
 rod(rig,steel,[-.773,1.17,.13],[-.91,1.7,.13],.061)
 for(const s of [-1,1]){
  rod(rig,ivory,[-.127,.48,s*.26],[-.45,1.39,s*.26],.086,.06)
  line(rig,rubber,.05,[[0,.12,s*.21],[.223,.87,s*.19],[-.12,1.63,s*.2],[-.58,1.96,s*.14]])
 }
 // In play the elbow is the world-space anchor for the transfer path.
 if(compact){rig.position.set(.62,.43,0);basePad(p)}
 const boom=group(rig,-.62,1.79)
 box(boom,red,1.05,0,0,2.21,.421,.41,.149)
 box(boom,ivory,1.11,0,0,1.12,.431,.425,.08)
 label(boom,'NP  /  03',1.1,0,.217,.87,.19)
 rod(boom,steel,[.12,.28,0],[2.02,.28,0],.055)
 line(boom,rubber,.041,[[0,0,-.1],[.34,.46,-.1],[1.3,.362,-.1],[2.19,.34,-.1],[2.28,-.1,-.1]])
 const wrist=group(boom,2.17,0)
 cyl(wrist,black,0,0,0,.264,.5,'z');cyl(wrist,brass,0,0,.27,.193,.06,'z');cyl(wrist,ice,0,0,.31,.108,.03,'z')
 cyl(wrist,steel,0,-.28,0,.12,.27);box(wrist,black,0,-.456,0,1.16,.16,.32)
 for(const s of [-1,1]){
  box(wrist,brass,s*.49,-.76,0,.11,.59,.25)
  box(wrist,rubber,s*.438,-.946,0,.105,.28,.28)
 }
 if(compact){
  // The live gripper uses the parcel and jaw transforms from giftTransfer.
  boom.userData.joint='boom'
  wrist.userData.joint='wrist'
  for(const o of wrist.children)if(Math.abs(o.position.x)>.4)o.userData.joint=o.position.x<0?'left':'right'
  return
 }
 gift(wrist,0,-1.316,0,.79,pine)
 return t=>{rig.rotation.y=.46*Math.sin(t*.92);boom.rotation.z=.05+.177*Math.cos(t*1.84);wrist.rotation.z=-boom.rotation.z}
}
function belt(p){
 for(const s of [-1,1]){
  for(const x of [-1.81,0,1.81]){
   cyl(p,rubber,x,.058,s*.73,.218,.116);cyl(p,steel,x,.287,s*.73,.1,.36)
   box(p,pine,x,.609,s*.73,.262,.697,.266)
   rod(p,pine,[x,.36,s*.73],[x+(x>0?-.42:.42),.855,s*.73],.066)
  }
  box(p,red,0,.982,s*.921,4.95,.48,.166,compact?.001:.081)
  box(p,brass,0,1.226,s*.925,compact?4.95:4.846,.047,.166)
  for(let i=0;i<21;i++)bolt(p,(i-10)*.23,1.07,s*1.008)
  for(let i=0;i<6;i++)box(p,ivory,-2.19+i*.146,.919,s*1.009,.075,.192,.018).rotation.z=-.42
 }
 const rollers=[]
 if(!compact)for(let i=-10;i<=10;i++)rollers.push(cyl(p,steel,i*.23,1.135,0,.108,1.704,'z'))
 box(p,pine,1.595,.842,1.026,.81,.5,.37,.087)
 for(let i=0;i<7;i++)box(p,black,1.35+i*.073,.844,1.216,.036,.266,.017)
 cyl(p,light,1.891,.907,1.222,.055,.043,'z')
 label(p,'NORTH   POLE',0,.961,1.011,1.39,.264)
 if(compact)return
 const items=[red,pine,sky].map((c,i)=>gift(p,0,1.247,0,.85,c))
 return t=>{items.forEach((o,i)=>{const x=(t*.57+i*1.66)%4.98-2.49;o.position.x=x;o.scale.setScalar(.85*Math.min(1,(2.49-Math.abs(x))*2.4))});rollers.forEach(o=>o.rotation.y=t*5)}
}
function press(p){
 base(p,0,0,0,1.23)
 cyl(p,red,0,.68,0,1.028,.46);ring(p,brass,0,.74,0,1.024,.044)
 cyl(p,black,0,.93,0,1.11,.115);cyl(p,steel,0,1.01,0,.886,.057)
 const head=group(p,0,0,0)
 for(const s of [-1,1]){
  cyl(p,brass,s*.856,1.91,-.175,.14,1.89)
  for(let i=0;i<5;i++)ring(p,black,s*.856,1.127+i*.064,-.175,.141,.022)
  line(p,brass,.055,[[s*.824,2.74,-.18],[s*1.17,2.39,-.22],[s*1.23,1.04,-.28],[s*.91,.71,-.28]])
 }
 cyl(head,steel,0,2.537,0,.263,.696);cyl(head,brass,0,2.209,0,.612,.128);cyl(head,rubber,0,2.127,0,.57,.052)
 lathe(p,pine,0,0,0,[[0,2.65],[1.02,2.65],[1.144,2.71],[1.155,2.87],[1.125,3.04],[.99,3.16],[.71,3.35],[.364,3.42],[0,3.42]])
 ring(p,brass,0,2.74,0,1.15,.035);ring(p,brass,0,3.081,0,1.084,.037)
 for(let i=0;i<24;i++)ball(p,light,1.148*Math.cos(i*pi/12),2.903,1.148*Math.sin(i*pi/12),.046)
 dial(p,0,3.124,1.091,.31)
 cyl(p,brass,0,3.48,0,.25,.14);ball(p,light,0,3.65,0,.179,.24,.179)
 gift(p,0,1.039,0,.817,red)
 head.userData.motion=true
 return t=>{head.position.y=.144+.157*Math.sin(t*2.4)}
}
function sleigh(p){
 const wood=mat(0x6c2c1b,.05,.46)
 for(const s of [-1,1]){
  const z=s*.794
  line(p,brass,.081,[[-2.06,.263,z],[-1.72,.105,z],[1.49,.105,z],[2,.284,z],[2.334,.767,z],[2.288,1.031,z],[2.081,1.062,z],[2.026,.886,z]])
  for(const x of [-1.32,1.25]){
   rod(p,brass,[x,.117,z],[x*.76,.932,z],.083)
   line(p,brass,.041,[[x,.117,z],[x*.69,.316,z],[x*.53,.725,z]])
  }
  const shape=new T.Shape()
  shape.moveTo(-1.634,.701);shape.bezierCurveTo(-1.62,1.27,-1.825,1.91,-2,2.128)
  shape.bezierCurveTo(-1,2.25,-.873,1.09,.203,1.085)
  shape.bezierCurveTo(1.12,1.07,1.179,1.72,1.766,1.612)
  shape.quadraticCurveTo(1.63,1.133,1.591,.699);shape.closePath()
  put(p,new T.ExtrudeGeometry(shape,{depth:.08,bevelSize:.049,bevelThickness:.04,bevelSegments:4}),red,0,0,z-.04)
  const curve=shape.getPoints(32);line(p,brass,.047,curve.slice(0,-1).map(v=>[v.x,v.y,z+s*.062]),true)
  for(let i=0;i<11;i++)ball(p,brass,-1.42+i*.272,.856,z+s*.094,.032)
  for(let i=0;i<7;i++)box(p,ivory,-1.424+i*.052,1.455,z+s*.09,.037,.44,.025).rotation.z=i*pi/7
 }
 box(p,wood,0,.763,0,3.27,.139,1.58);box(p,pine,-1.122,1,0,.949,.313,1.5,.12)
 box(p,pine,-1.587,1.534,0,.25,1.156,1.5,.11).rotation.z=.25
 for(let i=0;i<4;i++)gift(p,-.44+Math.floor(i/2)*.819,.832,i%2?.34:-.34,.652,[sky,red,red,pine][i])
 gift(p,.11,1.46,0,.656,ivory)
}
function freezer(p){
 const shell=mat(0xb0dcd9,.21,.29)
 for(const x of [-.99,.99])for(const z of [-.55,.55])cyl(p,rubber,x,.119,z,.118,.22)
 box(p,shell,0,1.235,0,2.542,2.19,1.641,.28)
 box(p,pine,0,1.26,.778,2.349,1.895,.18,.16)
 const fans=[]
 for(const x of [-.537,.537]){
  cyl(p,black,x,1.366,.888,.5,.08,'z');ring(p,steel,x,1.366,.942,.49,.039,'z')
  const fan=group(p,x,1.366,.959);fans.push(fan)
  for(let i=0;i<7;i++){
   const f=group(fan);f.rotation.z=i*2*pi/7
   ball(f,steel,.044,.264,0,.113,.217,.034).rotation.z=.324
  }
  cyl(fan,brass,0,0,.02,.113,.1,'z')
  for(let i=1;i<=5;i++)ring(p,black,x,1.366,1.03,.093*i,.011,'z')
  for(let i=0;i<4;i++)box(p,black,x,1.366,1.048,.021,.948,.021).rotation.z=i*pi/4
 }
 for(let i=0;i<11;i++)box(p,black,1.277,1.222,-.55+i*.108,.06,1.38,.054)
 for(let i=0;i<9;i++)box(p,steel,-.88+i*.135,.573,.913,.075,.24,.04)
 box(p,black,.682,.564,.922,.63,.27,.094);for(let i=0;i<4;i++)ball(p,i===3?light:ice,.47+i*.135,.56,.981,.039)
 label(p,'FROST  04',0,2.026,.877,1.307,.229)
 for(let i=0;i<6;i++)box(p,steel,0,2.341,-.375+i*.15,1.673,.044,.077)
 fans.forEach(f=>f.userData.motion=true)
 return t=>fans.forEach(f=>f.rotation.z=t*3)
}
function core(p){
 base(p,0,0,0,1.265)
 cyl(p,pine,0,.614,0,.956,.361);ring(p,brass,0,.805,0,.979,.057)
 for(let i=0;i<16;i++){
  const a=i*pi/8
  cyl(p,ice,Math.cos(a)*.966,.613,Math.sin(a)*.966,.036,.222)
 }
 const orb=group(p,0,1.936)
 ball(orb,ice,0,0,0,.511)
 for(let i=0;i<3;i++){
  const t=ring(orb,i===1?steel:brass,0,0,0,.703+i*.15,.047)
  t.rotation.set(i*.81,.1+i*.4,.51)
 }
 for(const s of [-1,1]){
  line(p,brass,.093,[[s*.854,.372,0],[s*1.301,1.269,-.18],[s*1.24,2.617,-.21],[s*.51,3.133,0]])
  line(p,pine,.061,[[s*.731,.473,-.4],[s*1.09,1.26,-.56],[s*1.04,2.527,-.615],[s*.255,3.14,0]])
 }
 cyl(p,pine,0,3.161,0,.663,.24);ring(p,brass,0,3.064,0,.648,.043);ball(p,brass,0,3.268,0,.431,.251,.431)
 dial(p,0,.547,1,.253)
 orb.userData.motion=true
 return t=>{orb.rotation.y=t*.77;orb.rotation.z=t*.32}
}
function guard(p){
 const arms=[]
 for(const s of [-1,1]){
  const arm=group(p,s*.835,1.107,0);arms.push(arm)
  ball(arm,brass,0,0,0,.184)
  rod(arm,red,[0,0,0],[s*.256,-.305,.104],.14,.11)
  cyl(arm,black,s*.256,-.305,.104,.159,.264,'x')
  rod(arm,steel,[s*.256,-.305,.104],[s*.256,-.22,.546],.108)
  cyl(arm,brass,s*.256,-.22,.56,.15,.154,'z')
  for(const k of [-1,1])line(arm,black,.051,[[s*.256,-.22+k*.079,.58],[s*.256,-.22+k*.171,.741],[s*.256,-.22+k*.09,.892]])
  box(p,rubber,s*.644,.338,0,.434,.676,1.55,.209)
  for(let i=0;i<10;i++)box(p,black,s*.643,.076,-.611+i*.136,.486,.085,.082)
  for(const z of [-.43,0,.43]){
   cyl(p,steel,s*.858,.341,z,.213,.056,'x');cyl(p,brass,s*.894,.341,z,.118,.044,'x')
  }
 }
 cyl(p,black,0,.596,0,.598,.392)
 box(p,red,0,.957,0,1.617,.736,1.242,.285)
 for(let i=-2;i<=2;i++)box(p,black,i*.145,.876,.627,.077,.239,.059)
 for(const s of [-1,1])ball(p,light,s*.551,1,.588,.112)
 const h=group(p,0,1.797)
 cyl(h,brass,0,-.46,0,.462,.153)
 box(h,ivory,0,0,0,1.871,.992,1.3,.413)
 box(h,black,0,.018,.511,1.584,.684,.41,.201)
 for(const s of [-1,1]){
  cyl(h,red,s*.909,0,0,.307,.208,'x');cyl(h,brass,s*1.029,0,0,.187,.065,'x')
  box(h,ice,s*.326,.02,.721,.117,.294,.061,.055)
 }
 rod(h,black,[.52,.365,0],[.678,.861,0],.035);ball(h,light,.678,.861,0,.092)
 for(const node of [h,...arms])node.userData.motion=true
 return t=>{h.rotation.y=.58*Math.sin(t*1.46);arms.forEach((a,i)=>a.rotation.x=-.31+.36*Math.sin(t*2.4+i*pi))}
}
function train(p){
 box(p,black,0,.53,0,3.94,.27,1.28,.09)
 box(p,red,0,.727,0,4.12,.14,1.43)
 cyl(p,pine,.53,1.38,0,.62,2.48,'x')
 for(const x of [-.64,-.19,.79,1.6])ring(p,brass,x,1.38,0,.622,.044,'x')
 cyl(p,black,1.79,1.38,0,.59,.13,'x')
 ring(p,brass,1.866,1.38,0,.49,.039,'x')
 cyl(p,brass,1.893,1.38,0,.287,.1,'x')
 ball(p,light,1.946,1.38,0,.079,.22,.22)
 lathe(p,black,1.19,1.914,0,[[0,0],[.203,0],[.135,.37],[.317,.68],[.317,.77],[.25,.77],[.174,.57]])
 ring(p,brass,1.19,2.62,0,.317,.036)
 ball(p,brass,.21,2.016,0,.227,.34,.227)
 box(p,red,-1.284,1.257,0,1.196,1,1.344,.092)
 for(const s of [-1,1]){
  for(const x of [-1.796,-1.286,-.773])cyl(p,brass,x,2.09,s*.589,.066,.83)
  label(p,'POLAR  11',-1.29,1.273,s*.682,.984,.285)
 }
 box(p,pine,-1.283,2.529,0,1.526,.203,1.685,.1)
 box(p,brass,-1.283,2.418,0,1.508,.053,1.65)
 const wheels=[],bars=[]
 for(const s of [-1,1]){
  for(const x of [-1.36,-.416,.529,1.47]){
   const w=group(p,x,.44,s*.697);wheels.push(w)
   cyl(w,black,0,0,0,.427,.178,'z')
   ring(w,red,0,0,s*.107,.322,.061,'z')
   for(let j=0;j<6;j++)box(w,red,0,0,s*.106,.055,.62,.05).rotation.z=pi*j/6
   cyl(w,brass,0,0,s*.143,.111,.086,'z')
  }
  const bar=group(p,0,0,s*.923);bars.push(bar)
  box(bar,steel,.055,0,0,2.93,.09,.061)
  for(const x of [-1.36,-.416,.529,1.47])cyl(bar,brass,x,0,0,.063,.087,'z')
 }
 for(const node of [...bars,...wheels])node.userData.motion=true
 return t=>{const a=-t*2.6;wheels.forEach(w=>w.rotation.z=a);bars.forEach(b=>{b.position.x=.192*Math.cos(a);b.position.y=.44+.192*Math.sin(a)})}
}
function windup(p){
 const limbs=[]
 for(const s of [-1,1]){
  box(p,red,s*.384,.171,.098,.611,.34,.894,.159)
  cyl(p,steel,s*.384,.546,0,.18,.56)
  for(let i=0;i<4;i++)ring(p,black,s*.384,.39+i*.092,0,.187,.024)
  const a=group(p,s*.749,1.571,0);limbs.push(a)
  ball(a,brass,0,0,0,.235);cyl(a,steel,0,-.34,0,.146,.456)
  ball(a,pine,0,-.653,0,.245,.282,.245)
  ball(a,pine,0,-.63,.21,.11,.128,.101)
 }
 box(p,pine,0,1.246,0,1.287,1.176,.88,.208)
 box(p,ivory,0,1.272,.444,.923,.799,.119,.081)
 dial(p,0,1.396,.534,.239)
 for(let i=-1;i<=1;i++)ball(p,[red,light,pine][i+1],i*.191,1.025,.512,.058)
 cyl(p,brass,0,1.873,0,.329,.207)
 const h=group(p,0,2.469)
 box(h,red,0,0,0,1.482,1.041,1.016,.281)
 for(const s of [-1,1]){
  cyl(h,brass,s*.75,0,0,.214,.183,'x')
  cyl(h,ivory,s*.328,.086,.49,.206,.134,'z')
  ball(h,eye,s*.328,.085,.569,.109)
  ball(h,ivory,s*.328-.036,.117,.659,.026)
 }
 box(h,black,0,-.258,.495,.588,.142,.073)
 for(let i=-2;i<=2;i++)box(h,steel,i*.095,-.258,.536,.032,.083,.02)
 const key=group(h,0,.504)
 cyl(key,brass,0,.115,0,.044,.253)
 for(const s of [-1,1])ring(key,brass,s*.137,.29,0,.139,.04,'z')
 for(const node of [h,key,...limbs])node.userData.motion=true
 return t=>{key.rotation.y=t*1.64;h.rotation.y=.29*Math.sin(t*1.7);limbs.forEach((o,i)=>o.rotation.z=(i?1:-1)*(.46+.37*Math.sin(t*2+i*pi)))}
}
function castle(p){
 box(p,pine,0,.135,0,3.28,.266,2.39,.12)
 box(p,brass,0,.279,0,3.153,.078,2.28)
 box(p,ivory,0,.894,0,2.63,1.223,1.72,.095)
 for(let j=-3;j<=3;j++)box(p,ivory,j*.31,1.582,.744,.185,.244,.209)
 for(const [m,r,z] of [[brass,.459,.88],[pine,.383,.932]]){
  box(p,m,0,.644,z,r*2,.651,.11)
  cyl(p,m,0,.962,z,r,.11,'z')
 }
 for(const s of [-1,1])ball(p,brass,s*.091,.688,1,.052)
 function tower(x,z,y,r,m){
  cyl(p,ivory,x,y/2+.15,z,r,y-.3)
  for(const h of [.438,y-.086])ring(p,brass,x,h,z,r,.042)
  for(let i=0;i<4;i++){
   const a=group(p,x,y-.432,z);a.rotation.y=pi*i/2
   box(a,pine,0,0,r,.165,.315,.047)
   cyl(a,pine,0,.153,r,.083,.049,'z')
  }
  cyl(p,m,x,y+r*1.19,z,.025,r*2.38,'y',r*1.27)
  ring(p,brass,x,y,z,r*1.25,.034)
  ball(p,brass,x,y+r*2.38,z,.076)
 }
 for(const s of [-1,1]){tower(s*1.226,.833,1.966,.34,red);tower(s*1.226,-.833,2.19,.34,pine)}
 tower(0,-.236,2.56,.543,red)
 const flag=group(p,0,3.84,-.236)
 cyl(flag,brass,0,.237,0,.018,.55)
 const shape=new T.Shape();shape.moveTo(0,.183);shape.lineTo(.53,.346);shape.lineTo(0,.492);shape.closePath()
 put(flag,new T.ExtrudeGeometry(shape,{depth:.023,bevelEnabled:false}),pine,0,0,0)
 flag.userData.motion=true
 return t=>flag.rotation.y=.42*Math.sin(t*1.3)
}
function crane(p){
 base(p,0,0,0,.918)
 for(const s of [-1,1])for(const d of [-1,1])cyl(p,pine,s*.357,1.728,d*.357,.075,2.626)
 for(let i=0;i<4;i++){
  const face=group(p);face.rotation.y=i*H
  for(let j=0;j<4;j++)rod(face,brass,[j%2?.357:-.357,.48+j*.635,.357],[j%2?-.357:.357,1.115+j*.635,.357],.048)
 }
 cyl(p,black,0,3.058,0,.639,.21);ring(p,brass,0,3.084,0,.643,.038)
 const boom=group(p,0,3.184)
 box(boom,red,.784,.103,0,3.89,.221,.684)
 box(boom,pine,-.924,-.111,0,.68,.572,.849,.112)
 box(boom,ivory,0,.372,0,.804,.893,.813,.09)
 box(boom,black,0,.456,0,.837,.452,.847,.082)
 ball(boom,light,0,.902,0,.106)
 for(const s of [-1,1])rod(boom,steel,[0,.787,s*.24],[2.51,.207,s*.24],.027)
 const carriage=group(boom,2.086,0,0)
 box(carriage,black,0,-.048,0,.519,.329,.845)
 cyl(carriage,brass,0,-.044,0,.14,.91,'z')
 const rope=cyl(carriage,rubber,0,-.66,0,.024,1)
 const load=group(carriage)
 line(load,brass,.034,[[0,0,0],[0,-.173,0],[.118,-.263,0],[0,-.339,0],[-.112,-.235,0]])
 for(const s of [-1,1])rod(load,black,[0,-.318,0],[s*.481,-.88,0],.018)
 gift(load,0,-1.654,0,.913,red)
 for(const node of [boom,carriage,rope,load])node.userData.motion=true
 return t=>{const l=.71+.41*Math.cos(t*1.51);rope.scale.y=l;rope.position.y=-l/2;load.position.y=-l;carriage.position.x=1.94+.346*Math.sin(t);boom.rotation.y=.2*Math.sin(.82*t)}
}
function ribbon(p){
 box(p,pine,0,.332,0,3.3,.66,1.86,.185)
 box(p,brass,0,.644,0,3.27,.087,1.87)
 label(p,'RIBBON  15',0,.35,.945,1.46,.325)
 for(const s of [-1,1]){
  box(p,ivory,s*1.424,1.396,-.28,.215,1.55,.61,.095)
  cyl(p,brass,s*1.424,1.975,-.27,.267,.32,'x')
  bolt(p,s*1.376,.342,.934)
 }
 cyl(p,steel,0,1.97,-.27,.082,3.32,'x')
 cyl(p,steel,0,1.114,.635,.092,2.766,'x')
 const spools=[]
 for(let j=-1;j<=1;j++){
  const m=[red,brass,pine][j+1], x=j*.838,spool=group(p,x,1.97,-.27)
  spools.push(spool);cyl(spool,m,0,0,0,.536,.61,'x')
  for(const s of [-1,1]){
   cyl(spool,ivory,s*.334,0,0,.594,.057,'x')
   ring(spool,brass,s*.365,0,0,.549,.024,'x')
   for(let k=0;k<6;k++)cyl(spool,black,s*.364,.405*Math.cos(k*pi/3),.405*Math.sin(k*pi/3),.074,.023,'x')
  }
  box(p,m,x,1.579,.517,.586,1.054,.028).rotation.x=-.461
  box(p,m,x,.947,.757,.586,.452,.021).rotation.x=-.085
 }
 spools.forEach(s=>s.userData.motion=true)
 return t=>spools.forEach(o=>o.rotation.x=t)
}
function cold(p){
 const shell=mat(0x94bacb,.42,.28)
 box(p,black,0,.114,0,2.814,.225,1.448)
 box(p,shell,0,1.836,0,2.989,3.47,1.685,.234)
 box(p,pine,0,3.168,.83,2.729,.497,.105,.051)
 label(p,'COLD STORAGE',0,3.178,.89,1.79,.363)
 for(const s of [-1,1]){
  const x=s*.673
  box(p,steel,x,1.584,.869,1.308,2.588,.12,.099)
  box(p,black,x,1.584,.931,1.174,2.447,.076,.068)
  box(p,sky,x,1.584,.972,1.052,2.309,.047)
  for(let i=0;i<3;i++){
   const y=.538+i*.697
   box(p,ivory,x,y,1.021,1.027,.049,.11)
   for(let j=-1;j<=1;j++){
    const color=[red,pine,ivory][(j+i+1)%3]
    if(compact)box(p,color,x+j*.314,y+.144,1.04,.263,.237,.25)
    else gift(p,x+j*.314,y+.024,1.04,.266,color)
   }
  }
  const glass=mat(0x98dcfa,.18,.137,{transparent:true,opacity:.28})
  box(p,glass,x,1.584,1.196,1.084,2.34,.028)
  line(p,brass,.045,[[s*.191,1.062,1.206],[s*.191,1.142,1.317],[s*.191,2.046,1.317],[s*.191,2.123,1.206]])
  box(p,ice,s*1.174,1.615,1.171,.029,2.19,.028)
  for(let j=0;j<9;j++)box(p,black,s*1.498,.414+j*.072,0,.032,.032,.98)
 }
}
function desk(p){
 for(const s of [-1,1]){
  box(p,pine,s*1.253,.58,0,.657,1.156,1.413,.114)
  for(let i=0;i<3;i++){
   box(p,black,s*1.253,.285+i*.305,.698,.549,.247,.061)
   box(p,brass,s*1.253,.301+i*.305,.75,.248,.045,.07)
  }
 }
 box(p,ivory,0,1.221,0,3.681,.213,1.844,.099)
 box(p,brass,0,1.115,0,3.602,.049,1.786)
 const bars=[]
 for(let j=-1;j<=1;j++){
  const panel=group(p,j*1.145,1.32,-.518+.192*Math.abs(j));panel.rotation.y=-j*.331
  cyl(panel,steel,0,.304,0,.074,.605)
  box(panel,black,0,.734,0,1.112,.874,.184,.091)
  box(panel,pine,0,.734,.092,.974,.708,.031)
  for(let k=-5;k<=5;k++){
   const bar=box(panel,k%3===0?light:ice,k*.077,.529,.122,.046,1,.019)
   bars.push(bar)
  }
  box(panel,ice,0,1.011,.13,.831,.018,.014)
 }
 box(p,black,0,1.37,.468,1.624,.09,.56)
 for(let i=-6;i<=6;i++)for(let j=0;j<4;j++)box(p,ivory,i*.113,1.439,.291+.115*j,.094,.052,.086,.014)
 for(const s of [-1,1])for(let i=0;i<3;i++)cyl(p,[red,light,pine][i],s*(1.023+i*.203),1.378,.513,.082,.105)
 return t=>bars.forEach((b,i)=>{b.scale.y=.215+.147*Math.cos(i*.71+t*2.5);b.position.y=.452+b.scale.y/2})
}
function server(p){
 box(p,black,0,1.831,0,1.874,3.568,1.417,.108)
 for(const s of [-1,1]){
  box(p,pine,s*.887,1.817,.727,.126,3.54,.144,.051)
  for(let i=0;i<11;i++)bolt(p,s*.89,.218+i*.321,.802)
  for(let i=0;i<4;i++)line(p,i%2?red:brass,.029,[[s*.866,3.129,-.41+i*.231],[s*1.122,2.941,-.41+i*.231],[s*1.085,.692,-.41+i*.231],[s*.905,.422,-.41+i*.231]])
 }
 label(p,'NORTH  /  18',0,3.342,.72,1.23,.289)
 const leds=[]
 for(let i=0;i<8;i++){
  const y=.342+i*.365
  box(p,steel,0,y,.735,1.59,.313,.091,.029)
  box(p,black,-.166,y,.781,1.141,.225,.052)
  for(let j=0;j<12;j++)box(p,pine,-.643+j*.086,y,.816,.041,.164,.017)
  for(let j=0;j<3;j++)leds.push(ball(p,j===0?light:ice,.466+.106*j,y,.792,.035))
 }
 return t=>leds.forEach((o,i)=>o.visible=Math.cos(i*7+t*(4+i%3))>-.56)
}
export function plush(p,type){return bear(p,type)}
export const catalog=[
 ['01','루돌프','주인공','deer',deer,'가지뿔 · 니트 목도리 · 방울'],
 ['02','선물 컨베이어','포장 라인','conveyor',belt,'금속 롤러 · 도장 프레임 · 구동부'],
 ['03','산업용 로봇팔','장난감 조립실','robotArm',arm,'회전축 · 유압 실린더 · 집게'],
 ['04','포장 프레스','포장 라인','wrapPress',press,'돔형 헤드 · 압력계 · 황동 배관'],
 ['05','리본 선물','포장 라인','gift',p=>{gift(p,0,0,0,1.8)},'입체 리본 · 금박 패턴 · 분리형 뚜껑'],
 ['06','봉제 인형','장난감 조립실','teddy',bear,'곰 · 토끼 · 판다'],
 ['07','산타의 썰매','썰매 격납고','sleigh',sleigh,'곡선 러너 · 금속 테두리 · 가죽 좌석'],
 ['08','냉각 장치','냉동 창고','coolingUnit',freezer,'이중 팬 · 보호망 · 방열판'],
 ['09','경비 로봇','선물 출하장','guard',guard,'집게팔 · 무한궤도 · 회전 헤드'],
 ['10','메인 코어','중앙 제어실','core',core,'회전 링 · 발광 구체 · 전력 배관'],
 ['11','북극 특급 열차','장난감 조립실','train',train,'증기 보일러 · 구동 바퀴 · 연결봉'],
 ['12','태엽 로봇','장난감 조립실','robot',windup,'회전 태엽 · 압력계 · 관절 팔'],
 ['13','겨울 궁전','장난감 조립실','castle',castle,'원형 탑 · 아치문 · 회전 깃발'],
 ['14','선물 크레인','선물 출하장','crane',crane,'가로 이동 대차 · 승강 후크 · 선물 화물'],
 ['15','리본 공급기','포장 라인','ribbonStation',ribbon,'삼색 리본 · 회전 스풀 · 가이드 롤러'],
 ['16','선물 냉동고','냉동 창고','freezer',cold,'반투명 유리문 · 조명 선반 · 황동 손잡이'],
 ['17','생산 제어대','중앙 제어실','controlDesk',desk,'곡면 배치 모니터 · 실시간 그래프 · 조작 패널'],
 ['18','공장 서버 랙','중앙 제어실','server',server,'케이블 배관 · 상태 표시등 · 모듈식 섀시']
]
