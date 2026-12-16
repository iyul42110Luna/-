import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { catalog } from './forms.js'
import { plush, gift } from '../src/render/holidayForms.js'
import { wrapping } from '../src/render/holidayBatches.js'
import { MODELS, MATERIALS, partGeometry } from '../src/render/machineModels.js'
import { createRudolph } from './previousDeer.js'
import { makeGift } from './previousGift.js'
const $=id=>document.getElementById(id)
const state={picks:[],notes:{},index:0}
try{Object.assign(state,JSON.parse(localStorage.getItem('rudolph.studio.v1')||'{}'))}catch{}
const save=()=>{try{localStorage.setItem('rudolph.studio.v1',JSON.stringify(state))}catch{$('status').textContent='저장이 제한되어 있어요. 닫기 전에 복사해 주세요.'}}
const summary=()=>['루돌프의 반란 / 3D 에셋 검토',...catalog.flatMap(([id,name])=>{
 const selected=state.picks.includes(id),note=state.notes[id]?.trim()
 return selected||note?[id+' '+name+' · '+(selected?'새 디자인 선택':'의견만 남김')+(note?' — '+note:'')]:[]
})].join('\n')
function openSummary(){
 $('text').value=summary();$('dialog').showModal();$('text').select()
}
async function copy(){
 if(!state.picks.length&&!Object.values(state.notes).some(n=>n.trim())){
  $('status').textContent='에셋을 고르거나 의견을 입력해 주세요.';return
 }
 try{await navigator.clipboard.writeText(summary());$('dialog').close();$('status').textContent='복사했어요. 채팅에 붙여넣어 주세요.'}
 catch{if(!$('dialog').open)openSummary();$('text').select();if(document.execCommand('copy')){$('dialog').close();$('status').textContent='복사했어요.'}else $('clip').textContent='Ctrl + C로 복사'}
}
$('copy').onclick=$('clip').onclick=copy;$('summary').onclick=openSummary;$('close').onclick=()=>$('dialog').close()
function setup(){
 const canvas=$('stage'),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.04,80)
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
 scene.environment=pmrem.fromScene(room,.045).texture;scene.environmentIntensity=.86;room.dispose();pmrem.dispose()
 const key=new T.DirectionalLight(0xffeed7,2.08)
 key.position.set(3.6,7,4.5);key.castShadow=true;key.shadow.mapSize.set(1024,1024)
 Object.assign(key.shadow.camera,{left:-3.3,right:3.3,top:3.3,bottom:-3.3,near:.5,far:21})
 key.shadow.normalBias=.009;key.shadow.bias=-.00025
 const fill=new T.DirectionalLight(0xcfe9ff,1.92);fill.position.set(-4,3,-4)
 scene.add(key,fill,new T.HemisphereLight(0xfff6eb,0xb8c4d0,.68))
 const ground=new T.Mesh(new T.PlaneGeometry(24,24),new T.ShadowMaterial({opacity:.19}))
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground)
 const c=document.createElement('canvas');c.width=c.height=256
 const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(128,128,0,128,128,128)
 grad.addColorStop(0,'rgba(26,20,15,.33)');grad.addColorStop(.48,'rgba(34,26,19,.18)');grad.addColorStop(1,'rgba(30,20,10,0)')
 ctx.fillStyle=grad;ctx.fillRect(0,0,256,256)
 const contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))
 contact.rotation.x=-Math.PI/2;contact.position.y=.003;scene.add(contact)
 const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.enablePan=false;controls.minDistance=2;controls.maxDistance=24;controls.maxPolarAngle=Math.PI*.493;controls.autoRotateSpeed=1.3
 const cache=new Map()
 const variants={gift:0,teddy:0}
 const variantNames={gift:['빨강','초록','파랑','보라','귤색','청록','분홍','아이보리'],teddy:['곰','토끼','판다']}
 const options=document.createElement('div')
 options.id='options'
 $('desc').after(options)
 function model(i,original=false){
  const [id,,,kind,make]=catalog[i],k=id+original+(original?'':variants[kind]??'')
  if(cache.has(k))return cache.get(k)
  const root=new T.Group(),p=new T.Group();root.add(p);let animate
  if(!original&&kind==='teddy')animate=plush(p,['bear','bunny','panda'][variants.teddy])
  else if(!original&&kind==='gift')gift(p,0,0,0,1.8,new T.MeshStandardMaterial({color:wrapping[variants.gift],metalness:.25,roughness:.27}))
  else if(!original)animate=make(p)
  else if(kind==='deer'){createRudolph(p);p.rotation.y=-Math.PI/2}
  else if(kind==='gift')makeGift(p,1,0xbf2136)
  else{
   for(const part of MODELS[kind]){
    const m=MATERIALS[part.m]
    const material=m.glow?new T.MeshBasicMaterial({color:m.color}):new T.MeshStandardMaterial({color:part.m==='accent'?0xc62828:m.color,metalness:m.metalness,roughness:m.roughness})
    p.add(new T.Mesh(partGeometry(part),material))
   }
   const dims={conveyor:[4.5,1.5,2],robotArm:[3,3,2],wrapPress:[2,2.5,1.5],teddy:[2.5,3.5,2],sleigh:[3,1.5,2],guard:[2,2.5,1.5],core:[3,4,3],coolingUnit:[2.5,3,2]}
   const more={train:[3.5,2,1.5],robot:[2,3,1.5],castle:[2.5,2.5,2.5],crane:[1.5,3.5,1.5],ribbonStation:[2.5,2,1.5],freezer:[2.5,3,2],controlDesk:[3,2,1],server:[1.5,3,1]}
   p.scale.set(...(dims[kind]??more[kind]))
  }
  p.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
  const box=new T.Box3().setFromObject(p),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
  p.position.set(-center.x,-box.min.y,-center.z)
  const s=3.2/Math.max(size.x,size.y,size.z);root.scale.setScalar(s);size.multiplyScalar(s)
  const entry={root,size,animate};cache.set(k,entry);return entry
 }
 const defaultAngle=[.45,.57,.47,.56,.74,.32,.56,.61,.47,.43,.67,.43,.47,.36,.67,.46,.44,.56]
 let active,old=false,play=true,time=0,dirty=true
 function show(i,original){
  if(active)scene.remove(active.root)
  active=model(i,original);scene.add(active.root)
  const {size}=active
  contact.scale.set(size.x*1.38,Math.max(size.z*1.65,1.5),1)
  const direction=camera.position.clone().sub(controls.target).normalize()
  controls.target.set(0,size.y*.5,0)
  camera.position.copy(controls.target).addScaledVector(direction,dist())
  controls.update();dirty=true
 }
 function dist(){
  const {x,y,z}=active.size
  return Math.max(6.2,(y+z*.37+x*.15)*2.04,Math.hypot(x,z)*2.32/camera.aspect)
 }
 function frame(game=false){
  const a=defaultAngle[state.index]??.52
  const dir=game?new T.Vector3(15,13,16):new T.Vector3(Math.sin(a),state.index===0?.16:.37,Math.cos(a))
  camera.position.copy(controls.target).addScaledVector(dir.normalize(),dist());controls.update();dirty=true
 }
 function resize(){
  const {clientWidth:w,clientHeight:h}=$('view')
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(w,h,false)
  camera.aspect=w/h;camera.updateProjectionMatrix();if(active)frame()
 }
 const firstNew=10
 let start=0
 $('all').textContent='전체 '+catalog.length
 $('recent').textContent='새 에셋 '+(catalog.length-firstNew)
 function filter(newOnly){
  start=newOnly?firstNew:0
  buttons.forEach((b,i)=>b.hidden=i<start)
  $('all').classList.toggle('on',!newOnly)
  $('recent').classList.toggle('on',newOnly)
 }
 $('all').onclick=()=>{filter(false);select(0)}
 $('recent').onclick=()=>{filter(true);select(firstNew)}
 const buttons=catalog.map(([id,name],i)=>{
  const b=document.createElement('button')
  b.innerHTML='<img alt=""><span><em>'+id+'</em>'+name+'</span><strong></strong>'
  if(i>=firstNew)b.querySelector('em').insertAdjacentHTML('beforeend','<small class="badge">NEW</small>')
  b.onclick=()=>select(i);$('list').append(b);return b
 })
 function choices(){
  $('picks').replaceChildren()
  const picked=state.picks.includes(catalog[state.index][0])
  $('choose').classList.toggle('on',picked);$('choose').textContent=picked?'✓ 선택됨 · 해제하기':'+ 새 디자인 선택'
  $('summary').textContent='선택 목록 · '+state.picks.length
  catalog.forEach(([id,name],i)=>{
   const ok=state.picks.includes(id)
   buttons[i].querySelector('strong').textContent=ok?'✓':state.notes[id]?.trim()?'●':''
   if(ok){const b=document.createElement('button');b.textContent=id+' '+name;b.onclick=()=>select(i);$('picks').append(b)}
  })
  if(!state.picks.length)$('picks').innerHTML='<p class="muted">아직 고른 에셋이 없어요.</p>'
 }
 function compare(value){
  old=value;show(state.index,old)
  const kind=catalog[state.index][3]
  options.replaceChildren()
  options.hidden=!variantNames[kind]||old
  if(!options.hidden)variantNames[kind].forEach((name,j)=>{
   const button=document.createElement('button')
   button.textContent=name
   button.classList.toggle('on',variants[kind]===j)
   if(kind==='gift')button.style.borderBottom='4px solid #'+wrapping[j].toString(16).padStart(6,'0')
   button.onclick=()=>{variants[kind]=j;compare(false)}
   options.append(button)
  })
  $('old').classList.toggle('on',old);$('new').classList.toggle('on',!old)
  $('anim').disabled=!active.animate;$('anim').classList.toggle('on',!!active.animate&&play)
  $('anim').textContent=active.animate?'동작 재생':'정지 모델'
 }
 function select(i){
  if(i<start)filter(false)
  state.index=(i+catalog.length)%catalog.length
  const [id,name,zone,,,desc]=catalog[state.index]
  $('name').textContent=name;$('idx').textContent='OBJECT  '+id+'   /   '+catalog.length;$('zone').textContent=zone;$('desc').textContent=desc
  $('note').value=state.notes[id]||'';$('status').textContent=''
  buttons.forEach((b,j)=>b.classList.toggle('on',j===state.index))
  buttons[state.index].scrollIntoView({block:'nearest',inline:'nearest'})
  compare(false);frame();choices();save()
 }
 $('note').oninput=e=>{state.notes[catalog[state.index][0]]=e.target.value;save();choices();$('status').textContent=''}
 $('choose').onclick=()=>{
  const id=catalog[state.index][0]
  state.picks=state.picks.includes(id)?state.picks.filter(n=>n!==id):[...state.picks,id]
  $('status').textContent='';choices();save()
 }
 $('old').onclick=()=>compare(true);$('new').onclick=()=>compare(false)
 function step(dir){
  const n=catalog.length-start
  select(start+(state.index-start+dir+n)%n)
 }
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1)
 $('reset').onclick=()=>frame();$('game').onclick=()=>frame(true)
 $('night').onclick=()=>$('view').classList.toggle('night')
 $('spin').onclick=()=>{$('spin').classList.toggle('on',controls.autoRotate=!controls.autoRotate)}
 $('anim').onclick=()=>{$('anim').classList.toggle('on',play=!play)}
 addEventListener('keydown',e=>{if(e.target.tagName==='TEXTAREA'||$('dialog').open)return
  if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)})
 controls.addEventListener('change',()=>dirty=true)
 // Render the catalog with the same materials as the full-size turntable.
 renderer.setSize(144,144,false)
 for(let i=0;i<catalog.length;i++){
  const {root,size}=model(i);scene.add(root);contact.visible=false
  camera.position.set(3.8,2.6+size.y*.5,6.8);camera.lookAt(0,size.y*.5,0)
  renderer.render(scene,camera);buttons[i].querySelector('img').src=canvas.toDataURL();scene.remove(root)
 }
 contact.visible=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 resize();select(state.index);new ResizeObserver(resize).observe($('view'))
 let last=performance.now()
 function tick(now){
  requestAnimationFrame(tick);if(document.hidden)return
  const dt=Math.min((now-last)/1000,.08);if(dt<.022)return;last=now
  controls.update(dt)
  if(active.animate&&play){time+=dt;active.animate(time);dirty=true}
  if(dirty){renderer.render(scene,camera);dirty=false}
 }
 requestAnimationFrame(tick)
}
try{setup()}catch(e){$('error').style.display='block';$('error').textContent='3D 화면을 열지 못했어요. 하드웨어 가속이 켜진 Chrome 또는 Edge에서 열어주세요. '+e.message;console.error(e)}
