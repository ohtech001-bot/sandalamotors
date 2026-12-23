import * as T from 'three'
import {places,trail,height,bikes,gear} from './data'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {sin,cos,PI}=Math
const dark=0x151a24,steel=0x636977,white=0xfff7ef,red=0xe03327,blue=0x185eff
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,12),tube=new T.CylinderGeometry(1,1,1,16)
function mesh(g,geo,c,x,y,z,w,h,d){
 const obj=new T.Mesh(geo,c.isMaterial?c:new T.MeshStandardMaterial({color:c}))
 obj.position.set(x,y,z);obj.scale.set(w,h,d);g.add(obj);return obj
}
const box=(g,...a)=>mesh(g,cube,...a),oval=(g,...a)=>mesh(g,ball,...a),cyl=(g,...a)=>mesh(g,tube,...a)
function bar(g,c,a,b,r){
 const v=new T.Vector3(...a),u=new T.Vector3(...b),mid=v.clone().lerp(u,.5)
 const o=cyl(g,c,...mid.toArray(),r,u.distanceTo(v),r)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize())
 return o
}
function batch(group){
 const parts=[]
 group.updateMatrixWorld()
 group.children.forEach(o=>{
 const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
 geo.applyMatrix4(o.matrixWorld)
 const colors=new Float32Array(geo.attributes.position.count*3)
 for(let i=0;i<colors.length;i+=3)o.material.color.toArray(colors,i)
 geo.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(geo)
 })
 return new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.68}))
}
function bike(id,paint,helmet,suit){
 const g=new T.Group(),body=new T.Group(),wheels=[],c=paint||bikes[id].color,t=bikes[id].type
 const dirt=['ترابية','مغامرات'].includes(t),low=t==='كروزر',sport=t==='رياضية',scoot=t==='سكوتر'
 const front=low?-1.78:-1.49,r=scoot?.29:.35
 for(const z of [0,front]){
 const w=new T.Group()
 mesh(w,new T.TorusGeometry(r-.085,.085,10,36),0x11131a,0,0,0,1,1,z?.99:1.54).rotation.y=PI/2
 cyl(w,dark,0,0,0,r-.09,.13,r-.09).rotation.z=PI/2
 for(const side of [-1,1]){
 mesh(w,new T.TorusGeometry(r-.104,.014,6,32),c,.071*side,0,0,1,1,1).rotation.y=PI/2
 cyl(w,steel,.08*side,0,0,.14,.02,.14).rotation.z=PI/2
 for(let j=0;j<6;j++)box(w,0x323743,.09*side,0,0,.02,.46,.024).rotation.x=j*PI/6
 }
 const wheel=batch(w);g.add(wheel);wheel.position.set(0,r,z);wheels.push(wheel)
 }
 for(let s of [-1,1]){
 bar(body,steel,[.14*s,r,0],[.14*s,.47,-.85],.054)
 bar(body,0xd39a44,[.126*s,r,front],[.126*s,1.09,-1.21],.034)
 bar(body,dark,[.16*s,.5,-.65],[.16*s,1,-1.21],.055)
 bar(body,steel,[s*.18,.34,-1],[s*.24,.48,-.25],.042)
 bar(body,0x343640,[s*.24,.48,-.28],[s*.245,.61,.15],.094)
 bar(body,steel,[s*.245,.6,.13],[s*.245,.62,.18],.086)
 bar(body,dark,[s*.245,.62,.18],[s*.245,.63,.19],.061)
 }
 oval(body,0x343943,0,.5,-.79,.24,.3,.37)
 oval(body,c,0,.86,-.98,dirt?.185:.295,scoot?.124:.24,.4)
 oval(body,dark,0,.805,-.483,.21,.072,.43)
 box(body,c,0,.83,-.16,.37,.12,.54).rotation.x=-.22
 box(body,red,0,.889,.113,.302,.069,.028)
 if(sport||scoot||t==='سياحية'){
 oval(body,c,0,.68,-1.04,.282,.4,.38)
 oval(body,c,0,1,-1.4,.292,.18,.28)
 oval(body,0x263854,0,1.15,-1.402,.23,.19,.12).rotation.x=.46
 }else cyl(body,white,0,1,-1.39,.114,.16,.114).rotation.x=PI/2
 if(dirt)box(body,c,0,.87,-1.58,.17,.062,.64).rotation.x=.09
 if(low||t==='سياحية')for(let s of [-1,1])box(body,c,.286*s,.697,-.06,.22,.31,.46)
 bar(body,dark,[-.41,1.058,-1.18],[.41,1.058,-1.18],.027)
 const coat=gear[suit][1],lean=sport?.385:.19
 oval(body,coat,0,1.17,-.57-lean/2,.261,.407,.178).rotation.x=-lean*1.36
 oval(body,dark,0,.93,-.56,.24,.151,.196)
 for(let s of [-1,1]){
 const hip=[s*.16,.944,-.58],knee=[s*.295,.672,-.965],foot=[s*.28,.435,low?-1.16:-.576]
 bar(body,dark,hip,knee,.11);bar(body,coat,knee,foot,.083);oval(body,dark,...foot,.088,.079,.157)
 const shoulder=[s*.212,1.37,-.55-lean],elbow=[s*.36,1.14,-.824],hand=[s*.36,1.06,-1.18]
 bar(body,coat,shoulder,elbow,.082);bar(body,coat,elbow,hand,.072);oval(body,dark,...hand,.079,.074,.085)
 oval(body,c,...shoulder,.106,.097,.094)
 bar(body,c,[s*.129,1.06,-.424],[s*.15,1.395,-.406-lean],.024)
 }
 oval(body,gear[helmet][1],0,1.602,-.628-lean,.192,.212,.218)
 oval(body,0x304664,0,1.62,-.709-lean,.201,.11,.186)
 box(body,c,0,1.58,-.424-lean,.064,.056,.02)
 g.add(batch(body))
 const flames=[]
 for(const s of [-1,1]){
 const flame=mesh(g,new T.ConeGeometry(.074,1,10),new T.MeshBasicMaterial({color:0xff7214}),.245*s,.67,.32,1,.3,1)
 flame.rotation.x=1.27;flames.push(flame)
 }
 return {g,wheels,flames}
}
let studio
export function preview(canvas,save){
 if(!studio)studio=new T.WebGLRenderer({antialias:true,alpha:true})
 studio.setSize(900,360,false)
 const room=new T.Scene(),camera=new T.PerspectiveCamera(34,2.5,.05,20)
 const {g}=bike(save.id,save.colors[save.id],save.helmet,save.suit)
 g.position.z=.73
 const key=new T.DirectionalLight(0xffd3ac,3),rim=new T.DirectionalLight(0x689aff,5)
 key.position.set(4,5,-3);rim.position.set(-3,2,2)
 room.add(g,key,rim,new T.HemisphereLight(0xffffff,0x9fa4bd,1.7))
 const ctx=canvas.getContext('2d')
 function draw(a){
 camera.position.set(3.7*Math.cos(a),1.65,3.7*Math.sin(a))
 camera.lookAt(0,.88,0);studio.render(room,camera)
 ctx.clearRect(0,0,900,360);ctx.drawImage(studio.domElement,0,0)
 }
 let angle=.48
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))draw(angle-=e.movementX*.015)}
 draw(angle)
 return ()=>g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
}
export function createWorld(blocks){
 const renderer=new T.WebGLRenderer({antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(63,1,.065,1350)
 document.body.prepend(renderer.domElement)
 function resize(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
 window.addEventListener('resize',resize);resize()
 scene.background=new T.Color(0xffdfb1);scene.fog=new T.FogExp2(0xffddb4,.0038)
 const sky=new T.Mesh(new T.SphereGeometry(1100,48,32),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 p;void main(){vec3 v=normalize(p);float d=distance(v,normalize(vec3(-.46,.24,-1.)));vec3 col=mix(vec3(1.,.72,.45),vec3(.065,.32,.73),smoothstep(.0,.63,v.y));gl_FragColor=vec4(col+vec3(1.,.6,.23)*(.075/(d+.04)+1.-smoothstep(.063,.065,d)),1.);
 #include <colorspace_fragment>
 }`}))
 scene.add(sky,new T.HemisphereLight(0xfff5ed,0xb3b0ce,1.82))
 const sun=new T.DirectionalLight(0xffd8a1,2.65);sun.position.set(-240,350,-170);scene.add(sun)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-310,right:310,top:310,bottom:-310,near:1,far:880})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.12
 sun.shadow.autoUpdate=false
 sun.shadow.needsUpdate=true
 const fixed=new T.Group(),walkers=[],rails=[],labels=[]
 let seed=531
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 function road(x,z,w,d){
 box(fixed,0x393e49,x,.026,z,w,.048,d)
 const horizontal=w>d
 for(let i=-(w+d-18)/2+4;i<(w+d-18)/2;i+=9){
 const X=horizontal?i+x:x,Z=horizontal?z:i+z
 if(Math.min(Math.abs(X%100),100-Math.abs(X%100))<9&&Math.min(Math.abs(Z%100),100-Math.abs(Z%100))<9)continue
 box(fixed,white,X,.065,Z,horizontal?4:.16,.025,horizontal?.16:4)
 }
 }
 for(let i=-200;i<=200;i+=100){road(i,0,18,416);road(0,i,416,18)}
 road(231,0,65,18)
 function ribbon(points,width,col){
 let v=[],idx=[]
 points.forEach(([x,z],i)=>{
 const [a,b]=points[Math.max(i-1,0)],[c,d]=points[Math.min(points.length-1,i+1)],l=Math.hypot(c-a,d-b)
 for(const s of [-1,1]){
 const X=x+s*width*(d-b)/l,Z=z-s*width*(c-a)/l
 v.push(X,height(X,Z)+.12,Z)
 }
 let n=i*2;if(i)idx.push(n-2,n-1,n,n,n-1,n+1)
 })
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals()
 scene.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:col,side:T.DoubleSide})))
 }
 const land=new T.PlaneGeometry(1500,1400,300,350);land.rotateX(-PI/2);land.translate(0,0,-200)
 const pos=land.attributes.position,colors=[]
 for(let i=0;i<pos.count;i++){
 const x=pos.getX(i),z=pos.getZ(i),h=height(x,z)
 pos.setY(i,h)
 const color=new T.Color(h>0?0xac805b:0xd8b279).multiplyScalar(.83+rand()*.23)
 if(h&&Math.abs(x-trail(z))<11)color.set(0xe4ac68)
 colors.push(...color.toArray())
 }
 land.setAttribute('color',new T.Float32BufferAttribute(colors,3));land.computeVertexNormals()
 scene.add(new T.Mesh(land,new T.MeshStandardMaterial({vertexColors:true,flatShading:true})))
 for(let i=0;i<150;i++){
 const z=-210-4*i,x=trail(z)+12*(i%2?1:-1)
 cyl(fixed,i%3?white:red,x,height(x,z)+.55,z,.128,1.16,.128)
 }
 for(let i=0;i<110;i++){
 const a=rand()*PI*2,x=650*cos(a),z=560*sin(a)
 if(z<-200&&Math.abs(x)<170)continue
 const rock=new T.DodecahedronGeometry(1,1)
 const verts=rock.attributes.position
 for(let j=0;j<verts.count;j++){
 const q=verts.getX(j),r=verts.getZ(j)
 verts.setY(j,verts.getY(j)*(.7+.2*cos(q*12+r*7)))
 }
 mesh(fixed,rock,0x925f4d,x,height(x,z)-20,z,60+rand()*70,65+rand()*150,82)
 }
 function label(text,x,y,z){
 const el=document.createElement('canvas');el.width=512;el.height=112
 const ctx=el.getContext('2d');ctx.fillStyle='#101c30';ctx.fillRect(0,0,512,112);ctx.fillStyle='#ff7721';ctx.fillRect(0,102,512,10);ctx.font='900 52px Cairo';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(text,256,70)
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
 const sprite=new T.Sprite(new T.SpriteMaterial({map}));sprite.position.set(x,y,z);sprite.scale.set(12,2.63,1);scene.add(sprite);labels.push(sprite)
 }
 function tower(x,z,w,d,h,c,trim){
 blocks.push({x,z,w:w/2+.6,d:d/2+.6})
 box(fixed,c,x,h/2,z,w,h,d)
 box(fixed,trim,x,h,z,w+.6,.52,d+.6)
 for(let y=2;y<h-1;y+=3.8){
 box(fixed,0x30475c,x,y,z,w+.1,1.96,d+.1)
 for(let k=-w/2+.3;k<=w/2;k+=4)box(fixed,c,x+k,y,z,.49,2,d+.21)
 for(let k=-d/2+.3;k<=d/2;k+=4)box(fixed,c,x,y,z+k,w+.21,2,.49)
 }
 box(fixed,trim,x,h+.8,z,4,1.3,5)
 }
 function palm(x,z){
 cyl(fixed,0x795336,x,3,z,.232,6,.232)
 for(let i=0;i<7;i++){
 const a=i*PI*2/7
 const leaf=oval(fixed,i%2?0x557238:0x648239,x+cos(a)*1.34,6,z+sin(a)*1.34,1.95,.24,.58)
 leaf.rotation.order='YXZ';leaf.rotation.y=-a;leaf.rotation.z=-.31
 }
 }
 for(let x=-200;x<200;x+=100)for(let z=-200;z<200;z+=100){
 box(fixed,0xbdb4a9,x+50,.01,z+50,81,.13,81)
 for(let a of [23,50,77])for(let b of [23,50,77]){
 if(a===23&&b===23&&places.some(p=>p[1]===x&&p[2]===z))continue
 if(rand()<.23){palm(x+a,z+b);continue}
 tower(x+a,z+b,16,16,6+rand()**2*54,[0xe9cba8,0xe6ded2,0xa4aeba,0xc19a80][Math.floor(rand()*4)],dark)
 }
 for(let i=0;i<4;i++){
 palm(x+11,z+14+22*i);palm(x+14+22*i,z+89)
 box(fixed,white,x+9,.075,z+12+i*25,.21,.05,24.9)
 const pole=x+89
 cyl(fixed,dark,pole,3.5,z+15+i*23,.077,7,.077)
 box(fixed,white,pole+1,7,z+15+i*23,2.48,.16,.48)
 }
 }
 for(const [name,x,z,key] of places){
 const X=x+23,Z=z+23,h=height(x,z)
 label(name,x+7,h+6,z+6)
 if(['trail','race','peak'].includes(key))continue
 const color=key==='hospital'?red:key==='mosque'?0x168866:key==='dealer'||key==='police'?blue:0xf9711a
 tower(X,Z,21,21,8,white,color)
 box(fixed,color,X,4,Z,21.7,.9,21.7)
 if(key==='mosque'){
 oval(fixed,color,X,8,Z,7,7,7);cyl(fixed,white,X-9,10,Z-8,1.28,20,1.28);oval(fixed,color,X-9,20,Z-8,1.6,3,1.6)
 }else if(key==='hospital'){
 for(const w of [1,5])box(fixed,red,X,11,Z,w,6-w,1)
 }else if(key==='dealer'){
 for(let i=0;i<4;i++){const display=bike(i,null,0,4);display.g.position.set(x+14+i*5,.12,z+11);display.g.rotation.y=1;scene.add(display.g)}
 }
 }
 function person(x,z,fan=false){
 const p=new T.Group(),shirt=[blue,red,white,0xe29123,0x267657][Math.floor(rand()*5)]
 box(p,shirt,0,1.12,0,.46,.7,.27);oval(p,0xb77650,0,1.66,0,.18,.22,.17)
 for(let s of [-1,1]){
 box(p,dark,s*.12,.4,0,.17,.8,.23)
 box(p,shirt,s*.3,fan?1.62:1.09,0,.14,.69,.16).rotation.z=-s*(fan?.4:.12)
 }
 const m=batch(p);m.position.set(x,0,z);scene.add(m);return m
 }
 for(let i=0;i<44;i++){
 const x=(i%5-2)*100+10.2,z=(Math.floor(rand()*4)-2)*100+50
 walkers.push({m:person(x,z),z})
 }
 const path=[]
 for(let i=0;i<=200;i++){
 const a=i*PI/100
 path.push([360-100*cos(a),100*sin(a)])
 for(let r of [89,111]){
 const border=box(fixed,i%2?white:red,360-r*cos(a),.12,r*sin(a),1,.15,r*.032)
 border.rotation.y=a
 }
 }
 ribbon(path,11,0x393d47)
 for(let i=0;i<20;i++)for(let j=0;j<2;j++)box(fixed,(i+j)%2?dark:white,250+i,.17,j,1,.04,1)
 for(let i=0;i<5;i++){
 box(fixed,steel,478+i*2,i*.6,0,2.3,1+i*1.2,54)
 for(let j=0;j<26;j++){
 const m=person(478+i*2,-25+j*2,true);m.position.y=.5+i*1.2;m.rotation.y=-PI/2;rails.push(m)
 }
 }
 box(fixed,blue,482,10,0,16,.5,55)
 for(let z of [-25,25])box(fixed,steel,488,5,z,.5,10,.5)
 const city=batch(fixed)
 city.castShadow=city.receiveShadow=true
 city.material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 worldPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldPos=position;')
 shader.fragmentShader='varying vec3 worldPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 if(worldPos.y<.1){
 vec2 cell=floor(worldPos.xz*55.);
 float grain=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
 diffuseColor.rgb*=.79+.42*grain;
 }`)
 }
 scene.add(city)
 const ambulance=new T.Group()
 box(ambulance,white,0,1.4,0,2.3,2.4,4.8);box(ambulance,red,0,1,0,2.35,.32,4.85);box(ambulance,0x28415a,0,1.8,-1.73,2.32,.75,1.4)
 for(let s of [-1,1]){
 box(ambulance,s===1?red:blue,s*.65,2.72,-1.6,.58,.26,.54)
 for(let z of [-1.44,1.44])cyl(ambulance,dark,s*1.12,.44,z,.44,.2,.44).rotation.z=PI/2
 }
 scene.add(ambulance)
 const shadow=oval(scene,new T.MeshBasicMaterial({color:0x16111f,transparent:true,opacity:.45}),0,0,0,.55,.012,1.39)
 const target=mesh(scene,new T.TorusGeometry(4,.16,8,36),new T.MeshBasicMaterial({color:0xffb316}),0,.24,0,1,1,1);target.rotation.x=PI/2
 const arch=new T.Group()
 const gold=new T.MeshBasicMaterial({color:0xffb316})
 for(let s of [-1,1])box(arch,gold,10*s,3,0,.35,6,.35)
 box(arch,gold,0,6,0,20.35,.35,.35)
 scene.add(arch)
 const rival=bike(10,red,2,6);scene.add(rival.g)
 let current,signature
 return function render(p,save,time){
 const {x,z,a,v,tilt,boost,fall,goal,race}=p,y=height(x,z)+.18,config=[save.id,save.colors[save.id],save.helmet,save.suit]
 if(signature!==config.join()){
 if(current){scene.remove(current.g);current.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
 current=bike(...config);signature=config.join();scene.add(current.g)
 }
 const {g,wheels,flames}=current
 g.position.set(x,y,z)
 const pitch=Math.atan((height(x-sin(a),z-cos(a))-height(x+sin(a),z+cos(a)))/2)
 g.rotation.set(pitch+tilt,a,fall?1.42:p.lean,'YXZ')
 if(tilt<0)g.position.y-=1.45*sin(tilt)
 if(fall)g.position.y+=.21
 shadow.position.set(x-.48*sin(a),y-.025+.48*pitch,z-.48*cos(a));shadow.rotation.set(pitch,a,0,'YXZ')
 wheels.forEach(o=>o.rotation.x=-p.distance/.35)
 flames.forEach(o=>{o.visible=boost||Math.abs(v)>6;o.scale.y=(boost?.85:.23)*(.6+Math.random()*.65);o.position.z=.19+o.scale.y*.48;o.position.y=.63+o.scale.y*.15})
 ambulance.position.set(fall?x+2.8:-96,fall?y:0,fall?z+Math.max(-1,10-fall*6):14)
 if(fall)ambulance.position.y=height(ambulance.position.x,ambulance.position.z)+.14
 rival.g.visible=!!race
 if(race){const b=Math.min(2*PI,race.time*.251);rival.g.position.set(360-103*cos(b),.19,103*sin(b));rival.g.rotation.y=PI+b}
 target.visible=!!goal
 arch.visible=!!race
 if(race){arch.position.set(goal.x,.1,goal.z);arch.rotation.y=race.index*PI/8}
 if(goal)target.position.set(goal.x,height(goal.x,goal.z)+.38,goal.z)
 walkers.forEach(({m,z},i)=>{m.position.z=z+32*sin(time*.07+i);m.position.y=.1+.04*sin(time*9+i);m.rotation.y=cos(time*.07+i)>0?0:PI})
 rails.forEach((m,i)=>m.scale.y=1+.11*sin(time*7+i))
 labels.forEach(o=>{
 const dist=o.position.distanceTo(g.position)
 o.visible=dist<105&&!race
 const scale=Math.min(1,dist/29)
 o.scale.set(12*scale,2.63*scale,1)
 })
 let back=fall?7:5.1+Math.abs(v)*.025
 for(let t=.5;t<back;t+=.5){
 if(blocks.some(o=>Math.abs(x+sin(a)*t-o.x)<o.w&&Math.abs(z+cos(a)*t-o.z)<o.d)){back=Math.max(.5,t-.4);break}
 }
 cam.position.set(x+sin(a)*back,y+2.35-pitch*back,z+cos(a)*back)
 cam.position.y=Math.max(cam.position.y,height(cam.position.x,cam.position.z)+1.2)
 cam.lookAt(x-sin(a)*4,y+1.03+pitch*4,z-cos(a)*4)
 cam.fov=save.fov+(boost?10:0);cam.updateProjectionMatrix();sky.position.copy(cam.position)
 if(renderer.getPixelRatio()!==save.quality)renderer.setPixelRatio(save.quality)
 renderer.render(scene,cam)
 }
}
