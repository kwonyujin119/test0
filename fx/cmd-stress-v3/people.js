// Jointed figures: lofted clothing with folds, reflective trim, helmet, breathing set, face and hands.
import * as THREE from 'three';
const v=(x,y,z)=>new THREE.Vector3(x,y,z);
const fabric=(()=>{let t;return()=>{if(t)return t;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),d=g.createImageData(128,128);let s=5;for(let i=0;i<16384;i++){s=s*16807%2147483647;const x=i%128,y=i>>7,k=(x%4<2)!==(y%4<2)?150:105,n=k+(s%40);d.data.set([n,n,n,255],i*4)}g.putImageData(d,0,0);t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);return t}})();
const S=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.85,envMapIntensity:.5,...o});
let L;const lib=()=>L||(L={
  coat:S('#b98a45',{bumpMap:fabric(),bumpScale:.6}),navy:S('#26324a',{bumpMap:fabric(),bumpScale:.5}),kid:S('#4aa3f0',{bumpMap:fabric(),bumpScale:.4}),kidp:S('#dfe9f5',{bumpMap:fabric(),bumpScale:.4}),pants:S('#2a2e36',{bumpMap:fabric(),bumpScale:.5}),
  yel:S('#d9ee3a',{roughness:.5,emissive:'#7d8c10',emissiveIntensity:.35}),sil:S('#e3e8ea',{roughness:.3,metalness:.35,emissive:'#8a9194',emissiveIntensity:.3}),
  boot:S('#16181a',{roughness:.5}),sole:S('#4b4a45'),glove:S('#23262a',{roughness:.75}),cuff:S('#8d6a35'),skin:S('#dba883',{roughness:.6}),lip:S('#b06f5c'),hair:S('#17130f',{roughness:.55}),eye:S('#f4f1ea',{roughness:.3}),pupil:S('#1a120d',{roughness:.2}),
  strap:S('#1c1e20',{roughness:.7}),cyl:new THREE.MeshPhysicalMaterial({color:'#e0b51e',roughness:.35,clearcoat:.6,envMapIntensity:.7}),metal:S('#a9b0b4',{roughness:.3,metalness:.8,envMapIntensity:1}),
  blue:new THREE.MeshPhysicalMaterial({color:'#1557c0',roughness:.3,clearcoat:.9,clearcoatRoughness:.15,envMapIntensity:.8,side:2}),black:new THREE.MeshPhysicalMaterial({color:'#1b1d20',roughness:.32,clearcoat:.9,clearcoatRoughness:.2,envMapIntensity:1,side:2}),
  visor:new THREE.MeshPhysicalMaterial({color:'#a9c6cf',roughness:.08,transparent:true,opacity:.16,clearcoat:1,envMapIntensity:1.4,side:2,depthWrite:false}),mask:S('#111315',{roughness:.45}),neck:S('#1d1f22',{side:2}),orange:S('#ff7a1a',{roughness:.5})});
// rings: {c,rx,rz,x,z,p}; closed skin with optional folds
function loft(R,seg=28,fold=0,seed=0){const P=[],U=[],I=[],n=R.length;let len=0;
  R.forEach((r,i)=>{if(i)len+=r.c.distanceTo(R[i-1].c);for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a),e=2/(r.p||2),k=1+(fold&&i>0&&i<n-1?fold*(.55*Math.sin(len*3.1+2.2*Math.sin(a+seed)+seed)+.45*Math.sin(len*5.3-3*Math.cos(a*2+seed)+seed*2)):0);
    const u=Math.sign(ca)*Math.abs(ca)**e*r.rx*k,w=Math.sign(sa)*Math.abs(sa)**e*r.rz*k;P.push(r.c.x+r.x.x*u+r.z.x*w,r.c.y+r.x.y*u+r.z.y*w,r.c.z+r.x.z*u+r.z.z*w);U.push(j/seg,len/12)}});
  for(let i=0;i<n-1;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+seg+1;I.push(a,b,a+1,b,b+1,a+1)}
  for(const [i,f] of [[0,0],[n-1,1]]){const b=P.length/3;P.push(R[i].c.x,R[i].c.y,R[i].c.z);U.push(.5,.5);for(let j=0;j<seg;j++){const q=i*(seg+1)+j;f?I.push(b,q+1,q):I.push(b,q,q+1)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
  const N=g.attributes.normal;for(let i=0;i<n;i++){const a=i*(seg+1),b=a+seg,t=v(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,t.x,t.y,t.z);N.setXYZ(b,t.x,t.y,t.z)}return g}
const X=v(1,0,0),Z=v(0,0,1);
const mix=(K,t)=>{let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const a=K[i],b=K[i+1],u=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0]))),s=u*u*(3-2*u);return a.map((q,k)=>q+(b[k]-q)*s)};
export function person(o={}){
  const m=lib(),g=new THREE.Group(),kit=o.kit||'fire',fire=kit==='fire',kid=kit==='kid';
  const add=(to,ge,ma,x=0,y=0,z=0)=>{const k=new THREE.Mesh(ge,ma);k.position.set(x,y,z);k.castShadow=k.receiveShadow=true;to.add(k);return k};
  const top=fire?m.coat:kid?m.kid:m.navy,bot=fire?m.coat:kid?m.kidp:m.pants,W=fire?1:kid?.84:.86;
  // limb through joints with radius keys; from..to picks a band
  const limb=(to,J,K,ma,fold,sd,a=0,b=1,grow=0,n=34)=>{const c=new THREE.CatmullRomCurve3(J,false,'centripetal'),R=[];for(let i=0;i<=n;i++){const t=a+(b-a)*i/n,T=c.getTangentAt(t),z=Z.clone().addScaledVector(T,-T.z);if(z.lengthSq()<.05)z.set(0,1,0).addScaledVector(T,-T.y);z.normalize();const x=T.clone().cross(z).normalize(),r=mix(K,t);R.push({c:c.getPointAt(t),rx:(r[1]+grow)*W,rz:(r[2]+grow)*W,x,z})}return add(to,loft(R,24,fold,sd),ma)};
  const band=(to,J,K,t,w)=>{limb(to,J,K,m.yel,0,0,t-w,t+w,.13,2);limb(to,J,K,m.sil,0,0,t-w*.42,t+w*.42,.19,2)};
  const J=Object.assign({hipY:14,lean:0,yaw:0,nod:0,LA:[2,1.7,-.3],LK:[2,7.7,.5],RA:[-2,1.7,-.3],RK:[-2,7.7,.5],LE:[5.3,-3.6+8,-.3],LH:[5.2,-.3,1.4],RE:[-5.3,4.4,-.3],RH:[-5.2,-.3,1.4]},o.pose);
  // legs
  const LK=[[0,1.5,1.75],[.2,1.8,2.05],[.45,1.8,2],[.8,1.65,1.85],[1,1.75,2]];
  for(const s of [1,-1]){const A=v(...(s>0?J.LA:J.RA)),Kn=v(...(s>0?J.LK:J.RK)),H=v(1.75*s*W,J.hipY,0),P=[H.clone().add(v(-.25*s,0,0)),H.clone().lerp(Kn,.5).add(v(0,0,.15)),Kn,Kn.clone().lerp(A,.5).add(v(0,0,-.15)),A.clone().add(v(0,1,0))];
    limb(g,P,LK,bot,.045,s+1.3);if(fire){band(g,P,LK,.83,.035)}
    const f=new THREE.Group();f.position.copy(A);f.rotation.y=s*.16;g.add(f);const bm=kid?m.skin:m.boot,r=(y,z,rx,rz,p=2.4)=>({c:v(0,y,z),rx:rx*W,rz:rz*W,x:X,z:Z,p});
    add(f,loft([r(-1.35,.9,1.15,2.5),r(-1,.95,1.3,2.65),r(-.4,.75,1.25,2.4),r(.2,.25,1.15,1.65),r(.9,-.1,1.15,1.3),r(2.2,-.1,1.25,1.4)],24),bm);if(!kid){add(f,loft([r(-1.7,.9,1.3,2.7),r(-1.3,.9,1.35,2.75)],24),m.sole);if(fire)add(f,new THREE.SphereGeometry(.9,16,10),m.boot,0,-.75,2.5).scale.set(1.25,.7,1)}}
  // upper body pivots at the hips
  const U=new THREE.Group();U.position.y=J.hipY;U.rotation.set(J.lean,J.yaw,0,'YXZ');g.add(U);
  const T=fire?[[-3.6,3.55,2.75],[-1.5,3.55,2.65],[1.2,3.3,2.45],[4,3.55,2.6],[6.6,3.85,2.65],[8.2,3.5,2.3],[9.2,2.1,1.75],[9.9,1.5,1.5]]:[[kid?-1.9:-.2,kid?3.2:2.85,kid?2.4:2.1],[0,kid?3.1:2.9,kid?2.3:2.15],[1.4,2.8,2.05],[4,3.2,2.25],[6.6,3.6,2.3],[8.2,3.3,1.95],[9.1,1.8,1.5],[9.6,1.25,1.25]];
  const tor=(a,b,ma,gr,fold,n=40)=>{const R=[];for(let i=0;i<=n;i++){const y=a+(b-a)*i/n,q=mix(T,y);R.push({c:v(0,y,0),rx:(q[1]+gr)*(kid?.9:1),rz:(q[2]+gr)*(kid?.95:1),x:X,z:Z,p:2.35})}return add(U,loft(R,44,fold,.7),ma)};
  tor(T[0][0],T[T.length-1][0],top,0,fire?.022:.03);
  if(fire){for(const y of [-2.6,2.9]){tor(y,y+1.15,m.yel,.12,0,3);tor(y+.36,y+.79,m.sil,.18,0,2)}
    add(U,new THREE.BoxGeometry(.7,12,.25),m.cuff,0,2.4,2.62);for(const s of [1,-1]){add(U,new THREE.BoxGeometry(2.1,2.3,.55),m.coat,s*1.9,-.3,2.45);add(U,new THREE.BoxGeometry(2.2,.7,.62),m.cuff,s*1.9,.75,2.47)}
    add(U,loft([[8.9,2.15,2],[10.3,2,1.95],[10.4,1.75,1.7],[9.2,1.7,1.6]].map(q=>({c:v(0,q[0],.05),rx:q[1],rz:q[2],x:X,z:Z})),28),m.coat)}
  if(!fire)add(U,loft([[-3.2,1.6,1.5],[-2.4,2.6,2],[-1,2.98,2.2],[kid?-.6:.1,2.92,2.18]].map(q=>({c:v(0,q[0],0),rx:q[1]*(kid?.92:1),rz:q[2]*(kid?.97:1),x:X,z:Z,p:2.35})),40),bot);
  if(!fire&&!kid){add(U,new THREE.TorusGeometry(1.45,.3,10,28),m.navy,0,9.35,.1).rotation.x=Math.PI/2-.2;tor(-.5,.2,m.strap,.08,0,2);add(U,new THREE.BoxGeometry(.9,.7,.2),m.metal,0,-.15,2.3)}
  if(o.back){const c=document.createElement('canvas');c.width=512;c.height=180;const x=c.getContext('2d');x.fillStyle='#d9ee3a';x.fillRect(0,0,512,180);x.fillStyle='#10233f';x.font='700 116px "IBM Plex Sans KR","Noto Sans KR","Noto Sans CJK KR",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(o.back,256,96,480);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    const pg=new THREE.CylinderGeometry(9,9,1.75,20,1,true,Math.PI-.275,.55);const k=add(U,pg,new THREE.MeshStandardMaterial({map:t,roughness:.5,emissive:'#fff',emissiveMap:t,emissiveIntensity:.18}),0,6.1,6.12);k.castShadow=false}
  // arms
  const AK=fire?[[0,.9,1],[.09,1.45,1.55],[.22,1.7,1.8],[.5,1.45,1.5],[.92,1.25,1.3],[1,1.2,1.25]]:[[0,.7,.8],[.09,1.2,1.25],[.22,1.38,1.42],[.5,1.1,1.15],[.95,.85,.9],[1,.8,.85]];
  for(const s of [1,-1]){const E=v(...(s>0?J.LE:J.RE)),H=v(...(s>0?J.LH:J.RH)),Sh=v(s*3.05*W,7.6,0),P=[Sh,Sh.clone().lerp(E,.45).add(v(s*.35,.25,0)),E,E.clone().lerp(H,.55),H],D=H.clone().sub(E).normalize();
    limb(U,P,AK,top,.04,s*2+4);if(fire)band(U,P,AK,.86,.045);
    const h=new THREE.Group();h.position.copy(H);h.quaternion.setFromUnitVectors(v(0,-1,0),D);U.add(h);const hm=fire?m.glove:m.skin,q=fire?1.15:.88;h.scale.setScalar(q);
    add(h,new THREE.CylinderGeometry(.8,.95,1.1,18),fire?m.cuff:m.skin,0,-.2,0);add(h,new THREE.SphereGeometry(1,18,14),hm,0,-1.2,0).scale.set(.55,1,.95);
    const grip=(s>0?J.LG:J.RG)?1:.35;for(let i=0;i<4;i++){const z=-.66+i*.44,c=new THREE.CatmullRomCurve3([v(0,-1.8,z),v(-s*.15*grip,-2.5,z),v(-s*1.0*grip,-2.9+grip*.3,z),v(-s*1.5*grip,-2.5+grip*.5-(1-grip)*1.1,z)]);add(h,new THREE.TubeGeometry(c,10,.24,8),hm)}
    add(h,new THREE.CapsuleGeometry(.27,1,5,10),hm,-s*.25,-1.4,1.05).rotation.x=-.45}
  // head
  const Hd=new THREE.Group();Hd.position.set(0,fire?12.1:11.7,.35);Hd.rotation.set(J.nod-J.lean*.75,J.look||0,0,'YXZ');Hd.scale.setScalar(kid?1.28:.94);U.add(Hd);
  add(U,new THREE.CylinderGeometry(1.15,1.3,3,20),m.skin,0,10,.1);
  {const s=new THREE.SphereGeometry(2.25,48,36),p=s.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const d=Math.max(0,-y/2.25);x*=.86*(1-.3*d*d);z*=1-.12*d;y*=1.2;if(z>0)z*=.97;
      const n=Math.exp(-(x*x)/.09-((y+.25)**2)/.32);if(z>1)z+=.5*n;const ey=Math.exp(-((Math.abs(x)-.78)**2)/.16-((y-.3)**2)/.1);if(z>1)z-=.2*ey;const br=Math.exp(-((y-.85)**2)/.08);if(z>1)z+=.1*br;const ck=Math.exp(-((Math.abs(x)-1)**2)/.3-((y+.6)**2)/.4);if(z>.6)z+=.12*ck;p.setXYZ(i,x,y,z)}s.computeVertexNormals();add(Hd,s,m.skin)}
  for(const s of [1,-1]){add(Hd,new THREE.SphereGeometry(.3,16,12),m.eye,s*.75,.3,1.77).scale.set(1.15,.62,.6);add(Hd,new THREE.SphereGeometry(.15,12,10),m.pupil,s*.75,.3,1.93).scale.z=.5;const b=add(Hd,new THREE.CapsuleGeometry(.09,.62,4,8),m.hair,s*.78,.82,2.02);b.rotation.set(0,s*.3,Math.PI/2-s*.12);add(Hd,new THREE.SphereGeometry(.5,14,12),m.skin,s*1.98,.05,-.1).scale.set(.35,1,.65)}
  add(Hd,new THREE.CapsuleGeometry(.1,.72,4,8),m.lip,0,-1.2,1.98).rotation.z=Math.PI/2;
  if(!o.helmet||o.helmet){const h=new THREE.SphereGeometry(2.42,40,24),p=h.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const front=Math.max(0,z/2.42),lim=-1.2+front*front*3.1+.12*Math.sin(x*7);if(y<lim){x*=.8;y=Math.max(y,-1.8);z*=.8}p.setXYZ(i,x*.89,y*1.16,z*.99-.06)}h.computeVertexNormals();add(Hd,h,m.hair)}
  if(o.helmet){const hm=m[o.helmet],h=new THREE.Group();h.position.set(0,.75,-.05);h.rotation.x=-.05;Hd.add(h);
    const G=new THREE.SphereGeometry(1,56,30,0,Math.PI*2,0,Math.PI*.56),p=G.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),l=Math.max(0,1-Math.abs(y+.02)*4),fr=Math.max(0,z),bk=Math.max(0,-z);let r=1+l*(.1+.2*fr**3+.24*bk**2);const ridge=.05*Math.exp(-(x*x)/.02)*Math.max(0,y);p.setXYZ(i,x*2.62*r*(1+ridge),y*2.85*(1+ridge)-bk*bk*(y<.25?1.15*(1-Math.max(0,y)*4):0),z*3*r*(1+ridge))}G.computeVertexNormals();add(h,G,hm);
    for(const s of [1,-1]){const t=new THREE.CatmullRomCurve3([v(s*2.5,1.05,1.25),v(s*2.72,1.0,0),v(s*2.45,.95,-1.45)]);const k=add(h,new THREE.TubeGeometry(t,20,.2,8),m.sil);k.castShadow=false;add(h,new THREE.CylinderGeometry(.55,.55,.35,20),m.strap,s*2.85,.15,.2).rotation.z=Math.PI/2}
    const sh=new THREE.Shape();sh.moveTo(0,-.75);sh.quadraticCurveTo(.75,-.4,.65,.5);sh.lineTo(-.65,.5);sh.quadraticCurveTo(-.75,-.4,0,-.75);const e=add(h,new THREE.ExtrudeGeometry(sh,{depth:.12,bevelEnabled:true,bevelSize:.06,bevelThickness:.06}),m.sil,0,1.25,2.72);e.rotation.x=-.42;
    if(!o.mask)add(h,new THREE.SphereGeometry(3.02,40,12,Math.PI*.5-1.25+Math.PI*0,2.5,Math.PI*.47,Math.PI*.2),m.visor,0,.1,.2).scale.set(.95,1,1.12);
    const nk=new THREE.CylinderGeometry(2.55,2.95,3.2,36,6,true,Math.PI*.5+.15,Math.PI-.3);add(h,nk,m.neck,0,-2,-.05);
    for(const s of [1,-1]){const c=new THREE.CatmullRomCurve3([v(s*2.15,-.3,.6),v(s*1.75,-2.3,1.2),v(0,-3.35,1.55)]);add(h,new THREE.TubeGeometry(c,18,.13,8),m.strap)}}
  if(o.mask){const k=add(Hd,new THREE.SphereGeometry(1.9,32,20,0,Math.PI,.5,2.1),m.mask,0,-.2,.55);k.scale.set(1.03,1.12,1);const w=add(Hd,new THREE.SphereGeometry(1.95,32,16,.45,2.24,.85,.95),new THREE.MeshPhysicalMaterial({color:'#5f8794',roughness:.06,clearcoat:1,envMapIntensity:1.6}),0,-.1,.62);w.scale.set(1.02,1.1,1);const r=add(Hd,new THREE.CylinderGeometry(.62,.75,.9,20),m.strap,0,-1.45,2.4);r.rotation.x=Math.PI/2+.25;
    const c=new THREE.CatmullRomCurve3([v(-.4,11,2.9),v(-2.2,9.6,3.5),v(-3.5,7.4,2.4),v(-2.6,4,-2.6)]);add(U,new THREE.TubeGeometry(c,30,.24,8),m.strap)}
  if(o.scba){add(U,new THREE.BoxGeometry(3.6,8.6,.7),m.strap,0,4.3,-3);const c=add(U,new THREE.CapsuleGeometry(1.5,6,10,24),m.cyl,0,4.6,-4.6);c.castShadow=true;for(const y of [2.6,6.4])add(U,new THREE.TorusGeometry(1.55,.2,8,28),m.strap,0,y,-4.6).rotation.x=Math.PI/2;add(U,new THREE.CylinderGeometry(.5,.5,1.2,14),m.metal,0,-.2,-4.6);
    for(const s of [1,-1]){const q=new THREE.CatmullRomCurve3([v(s*1.7,8.2,-2.9),v(s*1.95,9.2,-.6),v(s*2,8.2,2.35),v(s*2.15,5,2.95),v(s*2.9,1.5,2.4),v(s*2.6,1.2,-2.6)]);const k=add(U,new THREE.TubeGeometry(q,40,.42,8),m.strap);k.scale.z=1.02}}
  if(o.radio){const h=v(...J.RH),r=new THREE.Group();r.position.copy(h).add(v(.7,1.9,.7));r.rotation.set(-.25,.3,0);U.add(r);add(r,new THREE.BoxGeometry(1.15,2.5,.75),m.strap);add(r,new THREE.CylinderGeometry(.13,.16,2.2,10),m.strap,-.35,2.2,0);add(r,new THREE.BoxGeometry(.75,.6,.1),m.visor,0,.6,.4)}
  if(o.board){const h=v(...J.LH),b=new THREE.Group();b.position.copy(h).add(v(-1.5,1.1,2.3));b.rotation.set(-.95,0,.05);U.add(b);add(b,new THREE.BoxGeometry(4.6,5.8,.22),m.cuff);const pp=S('#f3f1e8');add(b,new THREE.BoxGeometry(4,5,.08),pp,0,-.1,.16);for(let i=0;i<5;i++)add(b,new THREE.BoxGeometry(i%2?2.4:3,.16,.04),m.pants,-.2,1.4-i*.75,.22);add(b,new THREE.BoxGeometry(1.6,.5,.3),m.metal,0,2.7,.2)}
  if(o.nozzle){const a=v(...J.LH),b=v(...J.RH),d=a.clone().sub(b).normalize(),n=new THREE.Group();n.position.copy(a).addScaledVector(d,.6).add(v(0,-.4,.6));n.quaternion.setFromUnitVectors(v(0,1,0),d);U.add(n);add(n,new THREE.CylinderGeometry(.75,.5,2.6,20),m.strap,0,1.6,0);add(n,new THREE.CylinderGeometry(.85,.85,.6,20),m.orange,0,2.9,0);
    const c=new THREE.CatmullRomCurve3([n.position.clone(),b.clone().add(v(.3,-.6,.5)),v(-5.6,-1,-4),v(-6,-10,-9),v(-5,-13.4,-16)]);add(U,new THREE.TubeGeometry(c,50,.55,10),S('#e9e2d0'))}
  if(o.headset){add(Hd,new THREE.TorusGeometry(2.5,.17,8,30,Math.PI),m.strap,0,.2,0);for(const s of [1,-1])add(Hd,new THREE.CylinderGeometry(.75,.75,.6,20),m.strap,s*2.25,.05,0).rotation.z=Math.PI/2;const c=new THREE.CatmullRomCurve3([v(2.3,-.3,.3),v(2,-1.3,1.7),v(.7,-1.5,2.5)]);add(Hd,new THREE.TubeGeometry(c,16,.09,6),m.strap)}
  return g}
export const POSE={
  command:{RE:[-5.6,4.2,1.6],RH:[-2.3,8.4,4.3],RG:1,LE:[5.2,3.8,.2],LH:[3.6,2.6,4.6],LG:1,LA:[2.6,1.7,.4],RA:[-2.3,1.7,-.9],look:.18},
  climb:{hipY:14.4,lean:.24,LK:[2.1,11.2,5],LA:[2,5.9,4.4],RK:[-2,7.6,.6],RA:[-2,1.7,-1.8],LE:[5.2,5.4,3],LH:[4.6,7.6,6.8],LG:1,RE:[-5.2,4,-1.4],RH:[-5,1,1.6]},
  advance:{hipY:12.2,lean:.32,LK:[2.6,8,4.8],LA:[2.5,1.7,3.6],RK:[-2.3,5.6,.4],RA:[-2.6,1.7,-4.6],LE:[4.2,3.9,3.6],LH:[1.6,4,7],LG:1,RE:[-5.2,3.4,.4],RH:[-3,2,3.6],RG:1},
  wave:{RE:[-5.3,9.8,.6],RH:[-4.4,14.4,1.4],LE:[4.9,9.4,.8],LH:[4,13.8,2],nod:.1},
  desk:{lean:.16,LE:[4.8,3.2,1.2],LH:[2.7,.3,6],RE:[-4.8,3.2,1.2],RH:[-2.7,.3,6],nod:.12}};
