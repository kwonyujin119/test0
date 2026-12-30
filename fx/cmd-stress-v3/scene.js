// 3D brain scene. Coordinates in the data are MNI millimetres (x right, y front, z up).
import * as THREE from 'three';
import {person,POSE} from './people.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export const COL={pfc:'#3aa0ff',amy:'#ff4a38',cau:'#f2d14a',put:'#ff8a14',hip:'#b592ff',hyp:'#ffe9c9',lc:'#ffffff',ne:'#fff3d6'};
const W=1600,H=900,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const P=(x,y,z)=>new THREE.Vector3(-(y+18),z-10,-x);
const dec=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};

export function createScene(canvas){
  const R=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
  R.toneMapping=THREE.LinearToneMapping;R.toneMappingExposure=.74;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
  const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(24,W/H,10,2000);
  S.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(R),.04).texture;
  const rig=new THREE.Group();S.add(cam);cam.add(rig);
  const light=(c,i,x,y,z)=>{const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);rig.add(l,l.target);l.target.position.set(0,0,-400)};
  light('#fff0dd',2.5,-260,330,60);light('#8fd8d8',2.4,420,80,-640);light('#ffd9c4',.5,200,-200,0);

  const geo=k=>{const d=window.BRAIN[k],q=dec(d.p,Uint16Array),n=q.length/3,p=new Float32Array(n*3);
    for(let i=0;i<n;i++){const v=P(q[i*3]/65535*d.sp+d.lo[0],q[i*3+1]/65535*d.sp+d.lo[1],q[i*3+2]/65535*d.sp+d.lo[2]);p.set([v.x,v.y,v.z],i*3)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setIndex(new THREE.BufferAttribute(dec(d.i,Uint16Array),1));g.computeVertexNormals();return [g,d,n]};

  const U={uGlass:{value:0},uDl:{value:0},uVm:{value:0},uPfc:{value:new THREE.Color(COL.pfc)}};
  const fade={cxl:{value:1},cxr:{value:1},cer:{value:1},stem:{value:1}};
  const NOISE=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const tissue=(f,vein)=>{const m=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.5,clearcoat:.45,clearcoatRoughness:.32,transparent:true,depthWrite:false,depthFunc:THREE.LessEqualDepth,envMapIntensity:.55});
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,{uFade:f});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 reg;varying vec2 vReg;varying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvReg=reg;vO=position;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uGlass,uDl,uVm,uFade;uniform vec3 uPfc;varying vec2 vReg;varying vec3 vO;'+NOISE)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float rg=clamp(smoothstep(.25,.6,vReg.x)*uDl+smoothstep(.25,.6,vReg.y)*uVm,0.,1.);
        float ao=dot(diffuseColor.rgb,vec3(.33));
        float w1=n3(vO*.055+n3(vO*.12)*1.6),ve=${vein}*(1.-smoothstep(.0,.022,abs(w1-.5)))*smoothstep(.4,.6,n3(vO*.04+9.));
        float w2=n3(vO*.13+4.+n3(vO*.3));ve+=${vein}*.55*(1.-smoothstep(.0,.03,abs(w2-.5)))*smoothstep(.45,.65,n3(vO*.05+3.));
        diffuseColor.rgb*=.93+.14*n3(vO*.45);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.05,.06),clamp(ve,0.,1.)*.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,uPfc*(ao*1.5+.05),rg*.8);`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uPfc*rg*ao*.28;')
      .replace('#include <opaque_fragment>',`float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),1.7);
        diffuseColor.a=mix(1.,clamp(.07+fr*.62+rg*.38,0.,1.),uGlass)*uFade;
        #include <opaque_fragment>`)};return m};
  const c1=new THREE.Color('#db9a8d'),c2=new THREE.Color('#6e2527'),tmp=new THREE.Color();
  const shell={};
  for(const [k,vein] of [['cxl','1.'],['cxr','1.'],['cer','.35'],['stem','.3']]){
    const [g,d,n]=geo(k),a=dec(d.a,Uint8Array),c=new Float32Array(n*3),r=new Float32Array(n*2);
    const dl=d.d&&dec(d.d,Uint8Array),vm=d.m&&dec(d.m,Uint8Array),su=d.s&&dec(d.s,Uint8Array);
    for(let i=0;i<n;i++){const ao=a[i]/255,t=su?Math.min(1,Math.max(0,(su[i]/255-.42)*3.2)):1-ao;
      if(k==='stem')tmp.set('#e6cdb6');else if(k==='cer')tmp.set('#d99c8c').lerp(c2,Math.pow(1-ao,1.3)*.7);else tmp.copy(c1).lerp(c2,t*.8);
      tmp.multiplyScalar(.16+.84*Math.pow(ao,.85));c.set([tmp.r,tmp.g,tmp.b],i*3);if(dl){r[i*2]=dl[i]/255;r[i*2+1]=vm[i]/255}}
    g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('reg',new THREE.BufferAttribute(r,2));
    const pre=new THREE.Mesh(g,new THREE.MeshBasicMaterial({colorWrite:false,transparent:true}));pre.renderOrder=1;
    const m=new THREE.Mesh(g,tissue(fade[k],vein));m.renderOrder=2;S.add(pre,m);shell[k]={pre,m}}

  const deep={},hl={};
  const add=(name,ids,col,rough=.42)=>{const mt=new THREE.MeshPhysicalMaterial({color:'#c9a898',roughness:rough,clearcoat:.6,clearcoatRoughness:.3,envMapIntensity:.7});
    deep[name]=ids.map(i=>{const g=geo(i)[0];g.computeBoundingBox();const c=g.boundingBox.getCenter(new THREE.Vector3());g.translate(-c.x,-c.y,-c.z);const m=new THREE.Mesh(g,mt);m.position.copy(c);m.userData.k=name;S.add(m);return m});
    deep[name].mt=mt;deep[name].col=new THREE.Color(col)};
  add('amy',['amyL','amyR'],COL.amy);add('cau',['cauL','cauR'],COL.cau);add('put',['putL','putR'],COL.put);add('hip',['hipL','hipR'],COL.hip);
  add('hyp',['hypL','hypR'],COL.hyp);add('lc',['lcL','lcR'],COL.lc);add('oth',['thaL','thaR','palL','palR','accL','accR'],'#c9a898');
  const bone=new THREE.Color('#b58f82');

  // soft glow behind lit nuclei
  const gc=document.createElement('canvas');gc.width=gc.height=128;const x=gc.getContext('2d'),gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,.85)');gr.addColorStop(.35,'rgba(255,255,255,.28)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);
  const gt=new THREE.CanvasTexture(gc),glow={};
  for(const [k,s] of [['amy',62],['put',74],['hyp',30],['lc',30]])glow[k]=deep[k].map(m=>{const q=new THREE.Sprite(new THREE.SpriteMaterial({map:gt,color:COL[k],transparent:true,opacity:0,depthWrite:false,depthTest:false,blending:THREE.NormalBlending}));q.scale.setScalar(s);q.position.copy(m.position);q.renderOrder=0;S.add(q);return q});

  const PATH={brake:[COL.pfc,1.3,[[-9,44,-12],[-14,26,-19],[-22,6,-20],[-22,-1,-19]]],plan:[COL.pfc,1.3,[[-34,38,32],[-28,34,24],[-20,26,16],[-14,17,10]]],
    hyp:[COL.amy,1.4,[[-21,-6,-18],[-13,-7,-19],[-5,-3,-12]]],lc:[COL.amy,1.4,[[-22,-8,-20],[-19,-22,-27],[-11,-33,-29],[-5,-37,-25]]],
    n1:[COL.ne,.9,[[-5,-37,-20],[-5,-32,8],[-9,-8,38],[-20,24,42],[-33,38,33]]],n2:[COL.ne,.9,[[-5,-37,-20],[-7,-22,-4],[-7,10,-4],[-8,42,-10]]],n3:[COL.ne,.9,[[-5,-37,-22],[-14,-25,-12],[-21,-8,-12]]],
    n4:[COL.ne,.9,[[-5,-37,-20],[-9,-48,14],[-26,-58,40]]],n5:[COL.ne,.9,[[-5,-37,-20],[-9,-56,4],[-18,-80,10]]],n6:[COL.ne,.9,[[-5,-37,-20],[-8,-32,20],[-26,-24,58]]],
    hpa:[COL.hyp,1.3,[[-3,-3,-13],[0,6,-26],[0,6,-44],[0,2,-66]]],habit:[COL.put,1.4,[[-27,0,6],[-31,-6,22],[-34,-16,40],[-37,-20,55]]]};
  const paths={};for(const k in PATH){const [c,r,p]=PATH[k],cv=new THREE.CatmullRomCurve3(p.map(a=>P(...a)));
    const m=new THREE.Mesh(new THREE.TubeGeometry(cv,80,r,12),new THREE.ShaderMaterial({transparent:true,uniforms:{c:{value:new THREE.Color(c)},t:{value:0},o:{value:0}},
      vertexShader:'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;}',
      fragmentShader:`uniform vec3 c;uniform float t,o;varying vec2 u;varying vec3 n,v;void main(){float f=fract(u.x*${(cv.getLength()/16).toFixed(2)}-t),p=smoothstep(0.,.75,f)*(1.-smoothstep(.9,1.,f));float l=.55+.45*max(dot(n,v),0.);gl_FragColor=vec4(mix(c*.62,mix(c,vec3(1.),.45),p)*l,o);
      #include <colorspace_fragment>
      }`}));
    const e=new THREE.Mesh(new THREE.ConeGeometry(r*2.7,r*6,24),new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.5,transparent:true,roughness:.5}));
    e.position.copy(cv.getPoint(1));e.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),cv.getTangent(1).normalize());m.visible=e.visible=false;m.renderOrder=e.renderOrder=0;S.add(m,e);paths[k]={m,e,o:0,w:0}}


  // cutaway three-storey building used on the size-up and case slides
  const site=new THREE.Group();S.add(site);site.visible=false;
  const mat=(c,r=.8,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:r,envMapIntensity:.6},o));
  const M={wall:mat('#d8cfc0'),slab:mat('#8f8a82'),in:mat('#efe6d6'),brick:mat('#a4543c'),wood:mat('#8a5a36'),glass:mat('#24444a',.15),grey:mat('#4c5557'),asph:mat('#2b3436',.95),red:mat('#c8261b',.35),white:mat('#f4f1e8',.4),coat:mat('#d79a2b',.7),helm:mat('#f7f3e6',.35),kid:mat('#3aa0ff',.6),skin:mat('#e4b393',.7),dark:mat('#1b2224',.6),bed:mat('#7fa6a8'),cap:mat('#ffffff',.4)};
  const bx=(w,h,d,x,y,z,m,g=site)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=q.receiveShadow=true;g.add(q);return q};
  bx(330,5,190,14,-79,14,M.asph);bx(150,3,74,-14,-75.5,-10,M.slab);
  const F=[-74,-28,18],WX=-14;
  for(let i=0;i<3;i++){const y=F[i];bx(140,4,66,WX,y,-10,M.slab);bx(140,42,3,WX,y+23,-41.5,M.in);bx(3,42,63,WX-68.5,y+23,-10,M.brick);bx(3,42,63,WX+68.5,y+23,-10,M.brick);
    bx(2.5,42,60,WX-14,y+23,-11,M.wall);bx(2.5,42,60,WX+32,y+23,-11,M.wall);
    for(const wx of [-48,8]){bx(20,16,1,WX+wx,y+26,-39.6,M.white);bx(17,13,1.4,WX+wx,y+26,-39.3,M.glass)}
    if(i<2)for(let k=0;k<11;k++)bx(12,2.2,6.2,WX+44+(k<6?-4:10),y+4+k*4.1,k<6?14-k*7:-28+(k-6)*7,M.wall)}
  bx(146,5,72,WX,66,-10,M.slab);bx(146,8,2,WX,71,-45,M.wall);bx(2,8,72,WX-72,71,-10,M.wall);bx(2,8,72,WX+72,71,-10,M.wall);
  bx(28,7,18,WX-50,24,-28,M.bed);bx(28,9,3,WX-50,27,-38,M.wood);bx(9,3,14,WX-58,29,-28,M.white);bx(20,18,8,WX-24,29,-35,M.wood);
  bx(30,9,13,WX+8,26,-30,M.bed);bx(30,8,4,WX+8,33,-37,M.bed);bx(22,2,12,WX-46,-16,-22,M.wood);for(const a of [-9,9])bx(2,10,2,WX-46+a,-21,-22,M.wood);
  bx(34,9,13,WX+7,-21,-30,M.dark);bx(34,9,4,WX+7,-14,-37,M.dark);bx(30,8,14,WX-48,-68,-28,M.wood);bx(26,18,9,WX+6,-63,-34,M.wood);
  const man=(o,x,y,z,s,ry,to=site)=>{const g=person(o);g.position.set(x,y,z);g.scale.setScalar(s);g.rotation.y=ry;to.add(g);return g};
  man({kit:'kid',pose:POSE.wave},WX-34,20,2,.8,.3);man({helmet:'black',scba:1,mask:1,pose:POSE.climb},WX+39,-72,19,1.08,2.45);man({helmet:'black',scba:1,mask:1,nozzle:1,pose:POSE.advance},WX+20,-26,6,1.08,-1.05);
  man({helmet:'blue',radio:1,board:1,back:'현장지휘',pose:POSE.command},96,-76.5,72,1.25,-2.35);
  const tr=new THREE.Group();site.add(tr);tr.position.set(112,-76.5,10);tr.rotation.y=-.5;
  bx(26,26,24,-27,17,0,M.red,tr);bx(62,24,24,18,16,0,M.red,tr);bx(63,3,24.6,18,12,0,M.white,tr);bx(2,10,20,-40.2,22,0,M.glass,tr);bx(14,9,24.6,-29,22,0,M.glass,tr);for(let i=0;i<3;i++)bx(16,11,24.5,0+i*18,21,0,M.grey,tr);bx(18,3,6,-27,31.5,0,M.kid,tr);
  bx(66,1.4,1.4,16,31,-5,M.white,tr);bx(66,1.4,1.4,16,31,5,M.white,tr);for(let i=0;i<9;i++)bx(1.2,1.2,10,-12+i*7,31,0,M.white,tr);
  for(const X of [-26,14,34])for(const Z of [-11,11]){const w=new THREE.Mesh(new THREE.CylinderGeometry(6,6,5,28),M.dark);w.rotation.x=Math.PI/2;w.position.set(X,5,Z);w.castShadow=true;tr.add(w);const c=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,5.4,20),M.grey);c.rotation.x=Math.PI/2;c.position.copy(w.position);tr.add(c)}
  const sun=new THREE.DirectionalLight('#cfe6ff',2.1);sun.position.set(130,230,260);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.6;Object.assign(sun.shadow.camera,{left:-200,right:200,top:160,bottom:-160,near:50,far:700});site.add(sun);
  const fl=new THREE.PointLight('#ff7a1c',16000,150,1.9);fl.position.set(WX-46,-6,-8);site.add(fl);
  const puff=document.createElement('canvas');puff.width=puff.height=256;{const c=puff.getContext('2d');let sd=7;const rn=()=>(sd=sd*16807%2147483647)/2147483647;for(let i=0;i<46;i++){const a=rn()*6.28,d=rn()*64,X=128+Math.cos(a)*d,Y=128+Math.sin(a)*d,q=22+rn()*38,g=c.createRadialGradient(X,Y,0,X,Y,q);g.addColorStop(0,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,256,256)}}
  const pt=new THREE.CanvasTexture(puff),fx=[];let sd=11;const rn=()=>(sd=sd*16807%2147483647)/2147483647;
  const sp=(k,x,y,z,s,rise,c,o)=>{const q=new THREE.Sprite(new THREE.SpriteMaterial({map:k==='f'?gt:pt,color:c,transparent:true,depthWrite:false,blending:THREE.NormalBlending}));site.add(q);fx.push({q,k,x,y,z,s,rise,o,ph:rn(),dx:(rn()-.5)})};
  for(let i=0;i<34;i++){const r=rn();sp('f',WX-46+(rn()-.5)*24,-25,-20+(rn()-.5)*8,24+rn()*12,30*(1-Math.abs(r-.5)*.6),['#ff4a10','#ff7d14','#ffd050'][i%3],1.7)}
  for(let i=0;i<26;i++)sp('s',WX-42+(rn()-.5)*36,2,-20+rn()*14,30+rn()*14,9,'#2a2b2c',.9);
  for(let i=0;i<24;i++)sp('s',WX+36+(rn()-.5)*10,-10,-6+rn()*14,24+rn()*12,68,'#5b5f5f',.6);
  for(let i=0;i<30;i++)sp('s',WX-72,8,-6,34+rn()*24,120,'#8d9492',.95);
  const fire=()=>{for(const f of fx){const u=((calm?0:time*(f.k==='f'?1.1:.13))+f.ph)%1,e=f.k==='f';const s=f.s*(e?1.1-u*.85:.6+u*1.1);f.q.scale.set(s,e?s*1.35:s,1);f.q.position.set(f.x+f.dx*(e?6:u*34)-(f.rise>100?u*46:0),f.y+u*f.rise,f.z);f.q.material.opacity=f.o*Math.max(cur.site,cur.room)*Math.sin(Math.PI*Math.min(1,u*(e?1:1)+.08))*(e?.55:.6)}
    fl.intensity=calm?16000:16000*(.85+.15*Math.sin(time*13)*Math.sin(time*7.3))};

  // training room: a commander faces a three-panel screen that shows the live fire scene
  const room=new THREE.Group();S.add(room);room.visible=false;
  const far=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000),mat('#3a4446',1));far.rotation.x=-Math.PI/2;far.position.y=-82;far.visible=false;S.add(far);
  const hs=[];for(let i=0;i<9;i++){const q=bx(60+i%3*22,70+(i*37)%60,50,-330+i*84,-46+((i*37)%60)/2,-190-(i%2)*50,mat('#59666a'),S);q.visible=q.castShadow=false;hs.push(q)}
  const RT=new THREE.WebGLRenderTarget(1536,400,{type:THREE.HalfFloatType,samples:4}),rc=new THREE.PerspectiveCamera(30,1536/400,5,1500);rc.position.set(50,-28,350);rc.lookAt(28,2,0);
  const rf=(w,h,d,x,y,z,m,g=room)=>bx(w,h,d,x,y,z,m,g),fr=mat('#11191b',.4);
  rf(262,4,150,14,-62,6,mat('#5c6f70',.75));
  const PW=88,PH=70,an=.56;
  [-1,0,1].forEach(k=>{const g=new THREE.Group();g.rotation.y=-k*an;g.position.set(k*(PW/2+PW/2*Math.cos(an)),-8,-52+Math.abs(k)*PW/2*Math.sin(an));room.add(g);
    const pg=new THREE.PlaneGeometry(PW-1.5,PH-2),uv=pg.attributes.uv;for(let i=0;i<4;i++)uv.setX(i,(uv.getX(i)+k+1)/3);
    const p=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({map:RT.texture}));p.position.z=1.7;g.add(p);rf(PW,PH,3,0,0,0,fr,g);rf(5,18,5,0,-PH/2-9,-2,fr,g);rf(30,2,16,0,-51,-2,fr,g)});
  const tm=man({helmet:'blue',radio:1,board:1,back:'현장지휘',pose:POSE.command},-16,-60,20,1.9,Math.PI-.35,room);
  const dk=new THREE.Group();dk.position.set(92,-60,48);dk.rotation.y=-.75;room.add(dk);rf(58,2.4,26,0,23,0,M.wood,dk);for(const x of [-26,26])rf(2.4,23,22,x,11.5,0,fr,dk);
  for(const x of [-13,13]){rf(23,14,1.4,x,34,-6,fr,dk);const q=new THREE.Mesh(new THREE.PlaneGeometry(21,12),new THREE.MeshBasicMaterial({map:RT.texture}));q.position.set(x,34,-5.2);dk.add(q);rf(2,5,2,x,26,-6,fr,dk)}rf(24,.8,8,0,24.6,6,M.grey,dk);
  man({kit:'staff',headset:1,pose:POSE.desk},0,0,23,1.8,Math.PI-.15,dk);
  const rk=new THREE.DirectionalLight('#ffe9d2',1.5);rk.position.set(-90,220,170);rk.castShadow=true;rk.shadow.mapSize.set(1024,1024);rk.shadow.bias=-.0008;rk.shadow.normalBias=.6;Object.assign(rk.shadow.camera,{left:-190,right:190,top:150,bottom:-150,near:20,far:600});room.add(rk);
  const rg=new THREE.PointLight('#ff9a55',5200,220,1.7);rg.position.set(-12,0,-22);room.add(rg);const sky=new THREE.Color('#22343c');let rn2=0;
  const screen=()=>{if(calm&&rn2)return;if(rn2++%3)return;fire();room.visible=false;site.visible=far.visible=true;hs.forEach(q=>q.visible=true);S.background=sky;S.fog=new THREE.Fog('#22343c',420,900);R.setRenderTarget(RT);R.render(S,rc);R.setRenderTarget(null);S.background=null;S.fog=null;site.visible=far.visible=false;hs.forEach(q=>q.visible=false)};

  // state: cur eases toward goal
  const base={az:0,el:0,d:560,ox:0,oy:0,glass:0,left:1,right:1,back:1,dl:0,vm:0,amy:0,cau:0,put:0,hip:0,hyp:0,lc:0,amyS:1,hipS:1,oth:1,site:0,room:0};
  const cur={...base},goal={...base};let want={},time=0,last=0,first=true,flat=false;
  function set(v,jump){Object.assign(goal,base,v);want=v.paths||{};if(jump||calm||first){Object.assign(cur,goal);for(const k in paths)paths[k].o=want[k]||0;first=false}wake()}
  function patch(v,p){Object.assign(goal,v);if(p)want=p;wake()}
  const proj=(a,raw)=>{const v=(raw?new THREE.Vector3(...a):P(...a)).project(cam);return [(v.x+1)/2*W,(1-v.y)/2*H]};
  let onframe=()=>{},busy=0;
  function draw(){
    const a=cur.az*Math.PI/180,e=cur.el*Math.PI/180;cam.position.set(Math.sin(a)*Math.cos(e)*cur.d,Math.sin(e)*cur.d,Math.cos(a)*Math.cos(e)*cur.d);cam.lookAt(0,0,0);
    cam.setViewOffset(W,H,-cur.ox,-cur.oy,W,H);cam.updateMatrixWorld();
    U.uGlass.value=cur.glass;U.uDl.value=cur.dl;U.uVm.value=cur.vm;
    for(const [k,v] of [['cxl',cur.left],['cxr',cur.right],['cer',cur.back],['stem',cur.back]]){fade[k].value=v;shell[k].m.visible=v>.01;shell[k].pre.visible=v>.5}
    const pulse=calm?1:1+.05*Math.sin(time*5.5)*cur.amy;
    for(const k of ['amy','cau','put','hip','hyp','lc','oth']){const d=deep[k],v=k==='oth'?0:cur[k];d.mt.color.copy(bone).lerp(d.col,Math.min(1,v*1.3));d.mt.emissive.copy(d.col);d.mt.emissiveIntensity=k==='oth'?0:v*.22;
      d.forEach(m=>{m.visible=k!=='oth'||cur.oth>.5;m.scale.setScalar(k==='amy'?cur.amyS*pulse:k==='hip'?cur.hipS:1)});if(glow[k])glow[k].forEach((g,i)=>{g.material.opacity=Math.max(0,v-.45)*.42*(cur.glass>.3||cur.left<.5?1:0);g.visible=g.material.opacity>.01&&!(i&&cur.left<.5&&cur.glass<.3)})}
    for(const k in paths){const p=paths[k];p.m.visible=p.e.visible=p.o>.02;p.m.material.uniforms.o.value=p.o;p.e.material.opacity=p.o;p.m.material.uniforms.t.value=calm?.4:time*.75}
    const rm=cur.room>.5,on=cur.site>.5||rm;site.visible=on&&!rm;room.visible=rm;if(on){if(!rm)fire();for(const k in shell){shell[k].m.visible=shell[k].pre.visible=false}for(const k in deep)deep[k].forEach(m=>m.visible=false);for(const k in glow)glow[k].forEach(m=>m.visible=false);for(const k in paths)paths[k].m.visible=paths[k].e.visible=false}
    rig.visible=!on;if(rm){screen();room.visible=true}R.render(S,cam);onframe(proj)}
  function tick(t){const dt=Math.min(.05,(t-last)/1000||.016);last=t;time+=dt;const f=1-Math.exp(-dt*4.2);let mv=0;
    for(const k in goal){const q=goal[k]-cur[k];if(Math.abs(q)>.0015){cur[k]+=q*f;mv=1}else cur[k]=goal[k]}cur.site=goal.site;cur.room=goal.room;
    let flow=0;for(const k in paths){const w=want[k]||0,q=w-paths[k].o;if(Math.abs(q)>.004){paths[k].o+=q*f;mv=1}else paths[k].o=w;if(paths[k].o>.02)flow=1}
    draw();if(mv||(!calm&&(flow||cur.amy>.6||cur.site>.5||cur.room>.5)))busy=requestAnimationFrame(tick);else busy=0}
  function wake(){if(!busy){last=performance.now();busy=requestAnimationFrame(tick)}}
  const ray=new THREE.Raycaster();
  function pick(px,py){cam.updateMatrixWorld();ray.setFromCamera(new THREE.Vector2(px/W*2-1,1-py/H*2),cam);
    const h=ray.intersectObjects(['amy','cau','put','hip'].flatMap(k=>deep[k]))[0];if(h)return h.object.userData.k;
    const c=ray.intersectObjects([shell.cxl.m,shell.cxr.m].filter(m=>m.visible))[0];if(!c)return null;const r=c.object.geometry.attributes.reg;return r.getX(c.face.a)>.3?'dl':r.getY(c.face.a)>.3?'vm':'cx'}
  function size(k){R.setPixelRatio(Math.min(2.5,Math.max(.5,k)));R.setSize(W,H,false);wake()}
  return {set,patch,pick,size,wake,cur,goal,draw,frame:f=>onframe=f}}
