import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import './style.css';

type Mode = 'solo' | 'duo';
type CarId = 'mercedes' | 'bmw' | 'ferrari' | 'x';
type TrackId = 'neon' | 'alpine' | 'desert';
type Settings = { quality: 'cinematic'|'ultra'|'high'|'custom'; shadows: boolean; volume: number; sensitivity: number; camera: 'chase'|'hood'|'cockpit'; transmission: 'auto'|'manual' };
const carNames: Record<CarId,string> = { mercedes:'MERCEDES F1', bmw:'BMW M4', ferrari:'FERRARI EXTREME', x:'F1R X HYPERCAR' };
const carColors: Record<CarId,number> = { mercedes:0x00d6bd, bmw:0x2477ff, ferrari:0xe62932, x:0xaaaeb7 };
const trackNames: Record<TrackId,string> = { neon:'NEON CITY GP', alpine:'ALPINE GP', desert:'DESERT GP' };
const defaultSettings: Settings = { quality:'cinematic', shadows:true, volume:70, sensitivity:1, camera:'chase', transmission:'auto' };
const savedSettings = (): Settings => { try { return { ...defaultSettings, ...JSON.parse(localStorage.getItem('f1r-settings')||'{}') }; } catch { return defaultSettings; } };
const settings = savedSettings();
const records: Record<string,number> = (()=>{ try{return JSON.parse(localStorage.getItem('f1r-records')||'{}')}catch{return {}} })();
const app = document.querySelector<HTMLDivElement>('#app')!;

app.innerHTML = `
<div class="boot"><div class="brand-mark">F1<span>R</span></div><div class="boot-line"></div><small>INITIALIZING RACE SYSTEMS</small></div>
<div class="game-shell">
  <canvas id="world"></canvas>
  <div class="vignette"></div>
  <header class="topbar"><a class="wordmark" href="#">F1<span>R</span></a><span class="top-tag">NEXT-GEN RACING SIMULATOR</span><button class="icon-btn" id="settings-open" aria-label="Settings">⚙</button></header>
  <main class="screen" id="menu-screen">
    <section class="hero"><div class="eyebrow"><i></i> BROWSER RACING EXPERIENCE</div><h1>OWN THE<br><em>APEX.</em></h1><p>Precision. Grip. Speed. Every millisecond matters.</p>
      <div class="hero-actions"><button class="primary" id="start-race">ENTER THE GRID <b>↗</b></button><button class="secondary" id="garage-open">GARAGE</button></div>
    </section>
    <section class="menu-panel">
      <div class="panel-heading"><span>RACE CONFIGURATION</span><span class="live-dot">SYSTEM READY</span></div>
      <div class="field"><label>GAME MODE</label><div class="segmented"><button class="selected" data-mode="solo">SOLO TIME TRIAL</button><button data-mode="duo">DUO VS AI</button></div></div>
      <div class="field"><label>SELECT VEHICLE</label><div class="choice-row" id="car-choices"></div></div>
      <div class="field"><label>SELECT CIRCUIT</label><div class="track-select" id="track-choices"></div></div>
      <div class="record-row"><span>PERSONAL BEST</span><strong id="menu-best">--:--.---</strong></div>
    </section>
  </main>
  <div class="garage hidden" id="garage"><div class="drawer-head"><div><small>F1R COLLECTION</small><h2>THE GARAGE</h2></div><button class="icon-btn close-garage">×</button></div><div id="garage-cars"></div><p class="muted">Vehicle models in this foundation build are procedural prototypes. Dedicated licensed high-detail vehicle assets are a later production milestone.</p></div>
  <div class="settings hidden" id="settings"><div class="drawer-head"><div><small>CONFIGURATION</small><h2>SETTINGS</h2></div><button class="icon-btn" id="settings-close">×</button></div>
    <label>GRAPHICS PRESET<select id="quality"><option value="cinematic">Cinematic</option><option value="ultra">Ultra</option><option value="high">High</option><option value="custom">Custom</option></select></label>
    <label class="switch-row">DYNAMIC SHADOWS<input id="shadows" type="checkbox"></label>
    <label>MASTER VOLUME <output id="volume-out"></output><input id="volume" type="range" min="0" max="100"></label>
    <label>STEERING SENSITIVITY <output id="sensitivity-out"></output><input id="sensitivity" type="range" min=".5" max="1.5" step=".05"></label>
    <label>CAMERA<select id="camera"><option value="chase">Chase camera</option><option value="hood">Hood camera</option><option value="cockpit">Cockpit camera</option></select></label>
    <label>TRANSMISSION<select id="transmission"><option value="auto">Automatic</option><option value="manual">Manual (Q / E)</option></select></label>
    <button class="primary full" id="settings-save">SAVE SETTINGS</button>
  </div>
  <div class="race-hud hidden" id="hud">
    <div class="hud-top"><div><small>SESSION</small><strong id="session-label">TIME TRIAL</strong></div><div class="race-clock"><small>SESSION TIME</small><strong id="timer">00:00.000</strong></div><div><small>LAP</small><strong id="lap">01 / 05</strong></div><button class="icon-btn" id="pause">Ⅱ</button></div>
    <div class="hud-bottom"><div class="speed"><strong id="speed">000</strong><span>KM/H</span></div><div class="gear"><small>GEAR</small><strong id="gear">1</strong></div><div class="rpm"><div class="rpm-label"><span>ENGINE RPM</span><span id="rpm-number">0</span></div><div class="rpm-track"><i id="rpm-bar"></i></div></div><div class="delta"><small>BEST LAP DELTA</small><strong id="delta">--</strong></div></div>
    <div class="touch-controls"><button id="touch-left">◀</button><button id="touch-right">▶</button><div><button id="touch-brake">BRAKE</button><button id="touch-gas">THROTTLE</button></div></div>
  </div>
  <div class="pause-modal hidden" id="pause-modal"><small>SESSION PAUSED</small><h2>TAKE A BREATH.</h2><button class="primary" id="resume">RESUME RACE</button><button class="secondary" id="restart">RESTART SESSION</button><button class="text-btn" id="exit-race">EXIT TO MENU</button></div>
  <div class="finish-modal hidden" id="finish-modal"><small>SESSION COMPLETE</small><h2 id="finish-title">PERSONAL BEST</h2><strong id="finish-time">00:00.000</strong><p id="finish-copy"></p><button class="primary" id="race-again">RACE AGAIN</button><button class="secondary" id="finish-menu">MAIN MENU</button></div>
  <div class="toast" id="toast"></div>
  <footer class="footer"><span>F1R / EARLY ACCESS FOUNDATION</span><span>WASD / ARROWS TO DRIVE · SPACE HANDBRAKE · ESC PAUSE</span></footer>
</div>`;

const $ = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const canvas = $('world') as HTMLCanvasElement;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080b10);
scene.fog = new THREE.FogExp2(0x080b10,0.008);
const camera = new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,1600);
camera.position.set(0,9,18);
let renderer: THREE.WebGLRenderer;
try {
 renderer = new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
} catch { app.querySelector('.boot')!.innerHTML='<h2>3D GRAPHICS UNAVAILABLE</h2><p>Enable WebGL2 and reload F1R.</p>'; throw new Error('WebGL2 unavailable'); }
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=settings.shadows;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
scene.add(new THREE.HemisphereLight(0xb7d8ff,0x20242b,2.0));
const keyLight=new THREE.DirectionalLight(0xfff0d9,3.2); keyLight.position.set(-45,70,25); keyLight.castShadow=true; keyLight.shadow.mapSize.set(2048,2048); scene.add(keyLight);
const fill=new THREE.DirectionalLight(0x5b8cff,1.1); fill.position.set(35,22,-40); scene.add(fill);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.MeshStandardMaterial({color:0x10151b,roughness:.96})); ground.rotation.x=-Math.PI/2; ground.position.y=-.08; ground.receiveShadow=true; scene.add(ground);

let mode:Mode='solo', carId:CarId='mercedes', trackId:TrackId='neon', racing=false, paused=false, elapsed=0, lap=1, lastProgress=0, lapStart=0, bestLap=Infinity, currentSpeed=0, gear=1;
let rapierWorld:RAPIER.World, playerBody:RAPIER.RigidBody, playerCollider:RAPIER.Collider;
let trackCollisionBody:RAPIER.RigidBody|null=null;
let physicsAccumulator=0;
let playerMesh:THREE.Group, aiMesh:THREE.Group|null=null, aiBody:RAPIER.RigidBody|null=null;
let roadCurve:THREE.CatmullRomCurve3, roadSamples:THREE.Vector3[]=[], roadWidth=15;
const clock=new THREE.Clock();
const keys=new Set<string>();
const touch={left:false,right:false,gas:false,brake:false};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const formatTime=(t:number)=>{if(!Number.isFinite(t))return '--:--.---';const m=Math.floor(t/60),s=(t%60).toFixed(3).padStart(6,'0');return String(m).padStart(2,'0')+':'+s;};
function toast(message:string){const el=$('toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2400);}
function makeCar(color:number):THREE.Group{
 const g=new THREE.Group(); const paint=new THREE.MeshStandardMaterial({color,metalness:.72,roughness:.24}); const dark=new THREE.MeshStandardMaterial({color:0x10151b,metalness:.45,roughness:.38}); const glass=new THREE.MeshPhysicalMaterial({color:0x142433,metalness:.45,roughness:.12,clearcoat:1});
 const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.48,4.5),paint); body.position.y=.78; body.castShadow=true;g.add(body);
 const nose=new THREE.Mesh(new THREE.ConeGeometry(.62,2.1,4),paint);nose.rotation.x=Math.PI/2;nose.position.set(0,.72,-2.65);nose.scale.set(1,.55,1);g.add(nose);
 const cockpit=new THREE.Mesh(new THREE.SphereGeometry(.72,18,12),glass);cockpit.scale.set(.72,.48,1.15);cockpit.position.set(0,1.18,-.15);g.add(cockpit);
 const wing=new THREE.Mesh(new THREE.BoxGeometry(2.65,.12,.5),dark);wing.position.set(0,.83,2.25);g.add(wing);
 const frontWing=new THREE.Mesh(new THREE.BoxGeometry(2.3,.1,.42),dark);frontWing.position.set(0,.48,-3.45);g.add(frontWing);
 for(const x of [-1.12,1.12])for(const z of [-1.55,1.55]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.32,24),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.48,z);wheel.castShadow=true;g.add(wheel);}
 for(const x of [-.65,.65]){const lamp=new THREE.Mesh(new THREE.BoxGeometry(.22,.08,.08),new THREE.MeshBasicMaterial({color:0x9cecff}));lamp.position.set(x,.75,-3.56);g.add(lamp);}
 return g;
}
function trackPath(id:TrackId):THREE.CatmullRomCurve3{
 const pts:THREE.Vector3[] = id==='neon'?
 [new THREE.Vector3(-65,0,-35),new THREE.Vector3(-28,0,-53),new THREE.Vector3(28,0,-50),new THREE.Vector3(63,0,-20),new THREE.Vector3(55,0,28),new THREE.Vector3(20,0,52),new THREE.Vector3(-30,0,48),new THREE.Vector3(-67,0,17)]:
 id==='alpine'?
 [new THREE.Vector3(-75,0,-10),new THREE.Vector3(-50,0,-55),new THREE.Vector3(0,0,-68),new THREE.Vector3(48,0,-40),new THREE.Vector3(72,0,0),new THREE.Vector3(45,0,55),new THREE.Vector3(-5,0,66),new THREE.Vector3(-62,0,40)]:
 [new THREE.Vector3(-80,0,-22),new THREE.Vector3(-35,0,-58),new THREE.Vector3(25,0,-56),new THREE.Vector3(78,0,-22),new THREE.Vector3(66,0,38),new THREE.Vector3(12,0,57),new THREE.Vector3(-48,0,43),new THREE.Vector3(-82,0,10)];
 return new THREE.CatmullRomCurve3(pts,true,'catmullrom',.22);
}
function clearTrack(){const old=scene.getObjectByName('track-root');if(old)scene.remove(old);if(trackCollisionBody){rapierWorld.removeRigidBody(trackCollisionBody);trackCollisionBody=null;}}
function buildTrack(){
 clearTrack(); roadCurve=trackPath(trackId); const root=new THREE.Group();root.name='track-root'; roadSamples=roadCurve.getSpacedPoints(900);
 const verts:number[]=[],uv:number[]=[],indices:number[]=[];
 for(let i=0;i<roadSamples.length;i++){const p=roadSamples[i],t=roadCurve.getTangentAt(i/(roadSamples.length-1)).normalize(),side=new THREE.Vector3(-t.z,0,t.x);for(const s of [-1,1]){const v=p.clone().addScaledVector(side,s*roadWidth/2);verts.push(v.x,.015,v.z);uv.push(i/20,(s+1)/2);}}
 for(let i=0;i<roadSamples.length-1;i++){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
 const road=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x242a31,roughness:.86,metalness:.05,side:THREE.DoubleSide}));road.receiveShadow=true;root.add(road);
 trackCollisionBody=rapierWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed());
 rapierWorld.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(verts),new Uint32Array(indices)).setFriction(1.18).setRestitution(.02),trackCollisionBody);
 const edgeMat=new THREE.MeshStandardMaterial({color:0xd7e3e8,roughness:.7});
 for(const side of [-1,1]){const points=roadSamples.map((p,i)=>{const t=roadCurve.getTangentAt(i/(roadSamples.length-1));return p.clone().add(new THREE.Vector3(-t.z,0,t.x).multiplyScalar(side*(roadWidth/2+.5))).setY(.16);});const line=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),900,.16,6,false),edgeMat);root.add(line);}
 const barrierMat=new THREE.MeshStandardMaterial({color:0x555d67,metalness:.65,roughness:.45});
 for(let i=0;i<roadSamples.length;i+=9){const p=roadSamples[i],t=roadCurve.getTangentAt(i/(roadSamples.length-1)),side=new THREE.Vector3(-t.z,0,t.x),yaw=Math.atan2(t.x,t.z);for(const s of [-1,1]){const x=p.x+side.x*s*(roadWidth/2+1.5),z=p.z+side.z*s*(roadWidth/2+1.5);const b=new THREE.Mesh(new THREE.BoxGeometry(.35,1.05,1.1),barrierMat);b.position.set(x,.55,z);b.rotation.y=yaw;b.castShadow=true;root.add(b);const rotation={x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};const barrier=RAPIER.ColliderDesc.cuboid(.175,.525,.55).setTranslation(x,.55,z).setRotation(rotation).setFriction(.85).setRestitution(.08);rapierWorld.createCollider(barrier,trackCollisionBody!);}}
 const stripeMat=new THREE.MeshStandardMaterial({color:0xf2f4f5,emissive:0x303030});
 const start=roadSamples[0];const stripe=new THREE.Mesh(new THREE.BoxGeometry(roadWidth,.035,.65),stripeMat);stripe.position.set(start.x,.055,start.z);stripe.rotation.y=Math.atan2(roadCurve.getTangentAt(0).x,roadCurve.getTangentAt(0).z);root.add(stripe);
 // Procedural skyline / trackside scenery.
 const buildingMat=new THREE.MeshStandardMaterial({color:trackId==='desert'?0x9c7654:trackId==='alpine'?0x35483f:0x202c3d,roughness:.8});
 for(let i=0;i<85;i++){const p=roadSamples[(i*11+23)%roadSamples.length],t=roadCurve.getTangentAt(((i*11+23)%roadSamples.length)/(roadSamples.length-1)),side=new THREE.Vector3(-t.z,0,t.x),sign=i%2?1:-1;const h=trackId==='alpine'?4+Math.random()*15:trackId==='desert'?3+Math.random()*12:8+Math.random()*32;const b=new THREE.Mesh(new THREE.BoxGeometry(5+Math.random()*7,h,5+Math.random()*7),buildingMat);b.position.copy(p).addScaledVector(side,sign*(roadWidth/2+13+Math.random()*25));b.position.y=h/2;b.castShadow=true;b.receiveShadow=true;root.add(b);}
 scene.add(root);
}
function nearestProgress(position:THREE.Vector3){let best=Infinity,index=0;for(let i=0;i<roadSamples.length;i+=3){const d=position.distanceToSquared(roadSamples[i]);if(d<best){best=d;index=i;}}return index/roadSamples.length;}
function createWorld(){
 const start=roadCurve.getPointAt(.015);const tangent=roadCurve.getTangentAt(.015);const angle=Math.atan2(-tangent.x,-tangent.z);
 const desc=RAPIER.RigidBodyDesc.dynamic().setTranslation(start.x,.015,start.z).setRotation({x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)}).setCanSleep(false).setLinearDamping(.08).setAngularDamping(1.4);
 playerBody=rapierWorld.createRigidBody(desc);
 playerCollider=rapierWorld.createCollider(RAPIER.ColliderDesc.cuboid(1.05,.42,2.25).setTranslation(0,.42,0).setMass(1150).setFriction(.9),playerBody);
 playerMesh=makeCar(carColors[carId]);scene.add(playerMesh);
}
function destroyWorld(){if(playerBody)rapierWorld.removeRigidBody(playerBody);if(aiBody){rapierWorld.removeRigidBody(aiBody);aiBody=null;}if(playerMesh)scene.remove(playerMesh);if(aiMesh){scene.remove(aiMesh);aiMesh=null;}}
function createAI(){
 const p=roadCurve.getPointAt(.975),t=roadCurve.getTangentAt(.975),angle=Math.atan2(-t.x,-t.z);
 aiBody=rapierWorld.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,.015,p.z).setRotation({x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)}).setCanSleep(false).setLinearDamping(.08).setAngularDamping(1.4));
 rapierWorld.createCollider(RAPIER.ColliderDesc.cuboid(1.05,.42,2.25).setTranslation(0,.42,0).setMass(1150).setFriction(.9),aiBody);
 aiMesh=makeCar(0xf04a4a);scene.add(aiMesh);
}
function vehicleForces(body:RAPIER.RigidBody,throttle:number,brake:number,steer:number,handbrake:boolean){
 const q=body.rotation(),rot=new THREE.Quaternion(q.x,q.y,q.z,q.w);
 const forward=new THREE.Vector3(0,0,-1).applyQuaternion(rot),right=new THREE.Vector3(1,0,0).applyQuaternion(rot),up=new THREE.Vector3(0,1,0).applyQuaternion(rot);
 const p=body.translation(),center=new THREE.Vector3(p.x,p.y,p.z),v=body.linvel(),vel=new THREE.Vector3(v.x,v.y,v.z),av=body.angvel(),omega=new THREE.Vector3(av.x,av.y,av.z);
 const mass=1150,normalLoad=mass*9.81/4,grip=handbrake?.62:1.22;
 const drive=(carId==='ferrari'?17500:carId==='x'?19000:carId==='bmw'?12500:14500)*throttle;
 const braking=brake*18500/4;
 const speed=Math.abs(vel.dot(forward));
 const wheelPositions=[[-.92,-1.55],[.92,-1.55],[-.92,1.55],[.92,1.55]];
 for(const [x,z] of wheelPositions){
  const wheelCenter=center.clone().add(new THREE.Vector3(x,.48,z).applyQuaternion(rot));
  const contact=wheelCenter.clone().add(new THREE.Vector3(0,-.48,0));
  const pointVelocity=vel.clone().add(omega.clone().cross(contact.clone().sub(center)));
  const longitudinalSpeed=pointVelocity.dot(forward),lateralSpeed=pointVelocity.dot(right);
  const driven=z>0;
  const engineForce=driven?drive/2:0;
  let longitudinalForce=engineForce-Math.sign(longitudinalSpeed)*braking-Math.sign(longitudinalSpeed)*longitudinalSpeed*longitudinalSpeed*.105;
  let lateralForce=clamp(-lateralSpeed*mass*1.8/4,-normalLoad*grip,normalLoad*grip);
  const frictionLimit=normalLoad*grip,combined=Math.hypot(longitudinalForce,lateralForce);
  if(combined>frictionLimit){const scale=frictionLimit/combined;longitudinalForce*=scale;lateralForce*=scale;}
  const compression=.015-(wheelCenter.y-.48);
  const suspensionForce=clamp(compression*32000-pointVelocity.y*2600,0,16000);
  const force=forward.clone().multiplyScalar(longitudinalForce).addScaledVector(right,lateralForce).addScaledVector(up,suspensionForce);
  body.addForceAtPoint({x:force.x,y:force.y,z:force.z},{x:contact.x,y:contact.y,z:contact.z},true);
 }
 body.addForce({x:0,y:-speed*speed*.18,z:0},true);
 const speedFactor=clamp(speed/9,0,1);
 const yaw=clamp(steer,-1,1)*2.25*clamp(1-speed/105,.28,1);
 body.addTorque({x:0,y:yaw*mass*speedFactor,z:0},true);
}
function resetRace(){
 destroyWorld();createWorld();if(mode==='duo')createAI();elapsed=0;lap=1;lapStart=0;lastProgress=nearestProgress(new THREE.Vector3(playerBody.translation().x,0,playerBody.translation().z));currentSpeed=0;gear=1;bestLap=records[trackId+'-'+carId]??Infinity;paused=false;racing=true;
 $('pause-modal').classList.add('hidden');$('finish-modal').classList.add('hidden');$('hud').classList.remove('hidden');$('menu-screen').classList.add('hidden');$('garage').classList.add('hidden');$('session-label').textContent=mode==='solo'?'TIME TRIAL':'VS COMPUTER';toast('LIGHTS OUT — GO GO GO');
}
function finishRace(){racing=false;$('hud').classList.add('hidden');$('finish-modal').classList.remove('hidden');const total=elapsed;const key=trackId+'-'+carId;const old=records[key]??Infinity;const isBest=total<old;if(isBest){records[key]=total;localStorage.setItem('f1r-records',JSON.stringify(records));}$('finish-title').textContent=mode==='solo'?(isBest?'NEW PERSONAL BEST':'SESSION COMPLETE'):'CHEQUERED FLAG';$('finish-time').textContent=formatTime(total);$('finish-copy').textContent=mode==='duo'?'Race complete. Review your lap and challenge the AI again.':(isBest?'Your fastest session has been saved on this device.':'Keep pushing — your best time is still waiting.');}
function updateAI(dt:number){if(!aiBody)return;const p=aiBody.translation(),pos=new THREE.Vector3(p.x,0,p.z),progress=nearestProgress(pos),target=roadCurve.getPointAt((progress+.014)%1),t=roadCurve.getTangentAt((progress+.014)%1),q=aiBody.rotation(),forward=new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion(q.x,q.y,q.z,q.w)),desired=target.clone().sub(pos).normalize(),cross=forward.x*desired.z-forward.z*desired.x,dot=forward.dot(desired),steer=clamp(Math.atan2(cross,dot)*1.8,-1,1);vehicleForces(aiBody,.72,.04,steer,false);}
function update(dt:number){
 if(racing&&!paused){
  elapsed+=dt;
  const steer=(keys.has('a')||keys.has('arrowleft')||touch.left?-1:0)+(keys.has('d')||keys.has('arrowright')||touch.right?1:0);
  const throttle=keys.has('w')||keys.has('arrowup')||touch.gas?1:0;
  const brake=keys.has('s')||keys.has('arrowdown')||touch.brake?1:0;
  vehicleForces(playerBody,throttle,brake,clamp(steer,-1,1),keys.has(' '));
  if(mode==='duo')updateAI(dt);
  physicsAccumulator+=dt;rapierWorld.timestep=1/120;while(physicsAccumulator>=1/120){rapierWorld.step();physicsAccumulator-=1/120;}
  const p=playerBody.translation(),q=playerBody.rotation();playerMesh.position.set(p.x,p.y,p.z);playerMesh.quaternion.set(q.x,q.y,q.z,q.w);
  if(aiBody&&aiMesh){const a=aiBody.translation(),aq=aiBody.rotation();aiMesh.position.set(a.x,a.y,a.z);aiMesh.quaternion.set(aq.x,aq.y,aq.z,aq.w);}
  const vel=playerBody.linvel();currentSpeed=Math.sqrt(vel.x*vel.x+vel.z*vel.z)*3.6;
  gear=settings.transmission==='auto'?clamp(Math.floor(currentSpeed/48)+1,1,8):gear;
  const progress=nearestProgress(new THREE.Vector3(p.x,0,p.z));
  if(lastProgress>.88&&progress<.12&&elapsed-lapStart>8){const lapTime=elapsed-lapStart;bestLap=Math.min(bestLap,lapTime);lapStart=elapsed;lap++;toast('LAP '+(lap-1)+' — '+formatTime(lapTime));if(lap>5)finishRace();}
  lastProgress=progress;
  $('timer').textContent=formatTime(elapsed);$('lap').textContent=String(Math.min(lap,5)).padStart(2,'0')+' / 05';$('speed').textContent=String(Math.round(currentSpeed)).padStart(3,'0');$('gear').textContent=String(gear);const rpm=clamp((currentSpeed%48)/48*7800+1200,1000,9500);$('rpm-number').textContent=Math.round(rpm).toLocaleString();$('rpm-bar').style.width=(rpm/9500*100)+'%';$('delta').textContent=Number.isFinite(bestLap)?formatTime(elapsed-lapStart-(bestLap)): '--';
 }
 const target=playerMesh&&racing?playerMesh.position:new THREE.Vector3(0,0,0);
 if(racing&&playerMesh){const forward=new THREE.Vector3(0,0,-1).applyQuaternion(playerMesh.quaternion);let offset=settings.camera==='chase'?new THREE.Vector3(0,5.8,12):settings.camera==='hood'?new THREE.Vector3(0,1.6,-1.2):new THREE.Vector3(0,1.25,.15);if(settings.camera==='chase')offset.applyQuaternion(playerMesh.quaternion);const desired=target.clone().add(offset);camera.position.lerp(desired,.09);const look=target.clone().addScaledVector(forward,settings.camera==='chase'?7:12);camera.lookAt(look);}
 else {const t=clock.elapsedTime*.035;camera.position.set(Math.sin(t)*155,76,Math.cos(t)*155);camera.lookAt(0,0,0);}
}
function render(){requestAnimationFrame(render);const dt=Math.min(clock.getDelta(),.04);update(dt);renderer.render(scene,camera);}
function buildChoices(){
 $('car-choices').innerHTML=(Object.keys(carNames) as CarId[]).map(id=>`<button class="car-chip ${id===carId?'active':''}" data-car="${id}"><i style="--paint:#${carColors[id].toString(16).padStart(6,'0')}"></i><span>${carNames[id]}</span></button>`).join('');
 $('track-choices').innerHTML=(Object.keys(trackNames) as TrackId[]).map(id=>`<button class="track-chip ${id===trackId?'active':''}" data-track="${id}"><span>${trackNames[id]}</span><b>↗</b></button>`).join('');
 $('garage-cars').innerHTML=(Object.keys(carNames) as CarId[]).map(id=>`<button class="garage-car ${id===carId?'active':''}" data-garage-car="${id}"><span class="car-swatch" style="--paint:#${carColors[id].toString(16).padStart(6,'0')}"></span><strong>${carNames[id]}</strong><small>SELECT VEHICLE →</small></button>`).join('');
 const best=records[trackId+'-'+carId]??Infinity;$('menu-best').textContent=formatTime(best);
}
function applySettings(){renderer.shadowMap.enabled=settings.shadows;renderer.setPixelRatio(Math.min(devicePixelRatio,settings.quality==='cinematic'?2:settings.quality==='ultra'?1.7:1.35));}
function openSettings(){ $('settings').classList.remove('hidden');($('quality') as HTMLSelectElement).value=settings.quality;($('shadows') as HTMLInputElement).checked=settings.shadows;($('volume') as HTMLInputElement).value=String(settings.volume);($('sensitivity') as HTMLInputElement).value=String(settings.sensitivity);($('camera') as HTMLSelectElement).value=settings.camera;($('transmission') as HTMLSelectElement).value=settings.transmission;$('volume-out').textContent=settings.volume+'%';$('sensitivity-out').textContent=settings.sensitivity.toFixed(2);}
function bind(){
 document.addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key==='Escape'&&racing){paused=!paused;$('pause-modal').classList.toggle('hidden',!paused);}});
 document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 $('settings-open').onclick=openSettings;$('settings-close').onclick=()=>$('settings').classList.add('hidden');
 $('settings-save').onclick=()=>{settings.quality=($('quality') as HTMLSelectElement).value as Settings['quality'];settings.shadows=($('shadows') as HTMLInputElement).checked;settings.volume=Number(($('volume') as HTMLInputElement).value);settings.sensitivity=Number(($('sensitivity') as HTMLInputElement).value);settings.camera=($('camera') as HTMLSelectElement).value as Settings['camera'];settings.transmission=($('transmission') as HTMLSelectElement).value as Settings['transmission'];localStorage.setItem('f1r-settings',JSON.stringify(settings));applySettings();$('settings').classList.add('hidden');toast('SETTINGS SAVED');};
 $('volume').oninput=()=> $('volume-out').textContent=($('volume') as HTMLInputElement).value+'%';$('sensitivity').oninput=()=> $('sensitivity-out').textContent=Number(($('sensitivity') as HTMLInputElement).value).toFixed(2);
 document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode as Mode;document.querySelectorAll('[data-mode]').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');$('session-label').textContent=mode==='solo'?'TIME TRIAL':'VS COMPUTER';});
 $('car-choices').onclick=e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-car]');if(b){carId=b.dataset.car as CarId;buildChoices();}};
 $('track-choices').onclick=e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-track]');if(b){trackId=b.dataset.track as TrackId;buildChoices();buildTrack();}};
 $('garage-open').onclick=()=> $('garage').classList.remove('hidden');document.querySelectorAll('.close-garage').forEach(b=>b.addEventListener('click',()=>$('garage').classList.add('hidden')));
 $('garage-cars').onclick=e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-garage-car]');if(b){carId=b.dataset.garageCar as CarId;buildChoices();$('garage').classList.add('hidden');}};
 $('start-race').onclick=resetRace;$('pause').onclick=()=>{paused=true;$('pause-modal').classList.remove('hidden');};$('resume').onclick=()=>{paused=false;$('pause-modal').classList.add('hidden');};$('restart').onclick=resetRace;$('exit-race').onclick=()=>{racing=false;$('hud').classList.add('hidden');$('pause-modal').classList.add('hidden');$('menu-screen').classList.remove('hidden');};
 $('race-again').onclick=resetRace;$('finish-menu').onclick=()=>{$('finish-modal').classList.add('hidden');$('menu-screen').classList.remove('hidden');buildChoices();};
 const bindTouch=(id:string,key:keyof typeof touch)=>{const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();touch[key]=true;el.setPointerCapture((e as PointerEvent).pointerId);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,()=>touch[key]=false);};
 bindTouch('touch-left','left');bindTouch('touch-right','right');bindTouch('touch-gas','gas');bindTouch('touch-brake','brake');
 window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
}
async function boot(){
 await RAPIER.init();rapierWorld=new RAPIER.World({x:0,y:-9.81,z:0});rapierWorld.timestep=1/120;
 const floorBody=rapierWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,-.22,0));
 rapierWorld.createCollider(RAPIER.ColliderDesc.cuboid(900,.2,900).setFriction(1.15),floorBody);
 buildTrack();buildChoices();bind();applySettings();
 document.querySelector('.boot')?.classList.add('done');
 render();
}
boot().catch(err=>{console.error(err);toast('GAME ENGINE FAILED TO INITIALIZE — CHECK WEBGL SUPPORT');});
