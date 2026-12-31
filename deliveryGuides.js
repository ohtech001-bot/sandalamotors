import * as T from 'three'
import {handoffRadius,handoffSpeed} from './dispatch.js'
import {gap,onLine} from './wayfinding.js'
import {guidance} from './villageRoads.js'
import {createCustomer} from './deliveryCustomer.js'

const mint=0x63e8dc,amber=0xffb054,ink=0x071728
const spacing=7.2,range=91
const {sin,cos,PI}=Math

// Anchor the paint to the destination. The route is reprojected several
// times per second. Spacing from the bike would make the arrows slide.
export function deliveryArrows(route,net){
 if(!route?.points||route.points.length<2)return []
 const head=route.points
 const entry=Math.hypot(head[1][0]-head[0][0],head[1][1]-head[0][1])
 const end=Math.min(range,route.meters-2.2)
 const pts=[]
 for(let d=route.meters-Math.floor((route.meters-3.8)/spacing)*spacing;d<=end;d+=spacing){
   if(net&&d<entry)continue
   const spot=onLine(head,d),s=sin(spot.a),c=cos(spot.a)
   const edge=net?.contact(spot.x,spot.z,spot.a)?.edge
   if(net&&!edge)continue
   const shift=edge&&!edge.road.oneway&&edge.road.surface==='asphalt'&&edge.r>=2.6?Math.min(1.55,edge.r*.46):0
   let x=spot.x+c*shift,z=spot.z-s*shift
   if(shift&&!net.contact(x,z)){x=spot.x;z=spot.z}
   // Fill most of the correct lane. A narrow arrow would disappear
   // behind the rider in the third-person camera on a long straight.
   const width=Math.max(.45,Math.min(1.38,edge?edge.r-shift-.14:1.38))
   pts.push({x,z,a:spot.a,width})
 }
 return pts
}

// A shared road stencil. The navy keyline keeps the arrows legible on
// pale pavements, wet reflections and white pedestrian crossings.
function chevrons(){
 const vertices=[],colours=[],indices=[]
 function chevron(z,width,depth,y,color){
   for(const side of [-1,1]){
     const i=vertices.length/3
     vertices.push(0,y,z,side*width,y,z+1.04,side*width,y,z+1.04+depth,0,y,z+depth)
     indices.push(i,i+1,i+2,i,i+2,i+3)
     for(let j=0;j<4;j++)colours.push(...new T.Color(color).toArray())
   }
 }
 for(const z of [-1.37,-.03]){
   chevron(z-.12,1,.96,0,ink)
   chevron(z,.95,.7,.006,0xffffff)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 g.setIndex(indices)
 return g
}
function paint(opacity){
 const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity,depthWrite:false,
   toneMapped:false,fog:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1})
 m.forceSinglePass=true
 return m
}

// Two bands mark the exact acceptance boundary, clipped to the streets.
// The small bullseye remains visible when a turn brings the rider in from
// a side street. Drape each corner over the actual road, including bumps.
function handoffPaint(stop,net,height){
 const position=[],colors=[],indices=[]
 function arc(r1,r2,a,b,alpha){
   const i=position.length/3
   for(const [r,t] of [[r1,a],[r2,a],[r2,b],[r1,b]]){
     const x=stop.x+r*cos(t),z=stop.z+r*sin(t)
     position.push(x,height(x,z)+.066,z)
     colors.push(1,1,1,alpha)
   }
   indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 const tick=2*PI/96
 for(let i=0;i<96;i++){
   const a=i*tick,b=a+tick
   const x=stop.x+handoffRadius*cos(a+tick*.5),z=stop.z+handoffRadius*sin(a+tick*.5)
   if(!net||net.contact(x,z)){
     arc(handoffRadius-.22,handoffRadius,a,b,.98)
     arc(handoffRadius-.8,handoffRadius-.22,a,b,.17)
     if(i%3)arc(handoffRadius-1.06,handoffRadius-.88,a,b,.69)
   }
   arc(1.19,1.37,a,b,.99)
   arc(0,1.17,a,b,.24)
   if(i%8<6)arc(1.49,1.65,a,b,.62)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(position,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 g.setIndex(indices)
 return g
}

function placard(w,h,level){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const m=new T.SpriteMaterial({map,sizeAttenuation:false,depthTest:false,depthWrite:false,toneMapped:false,fog:false})
 const sprite=new T.Sprite(m)
 sprite.center.set(.5,0);sprite.renderOrder=level
 sprite.visible=false
 let last=''
 return {sprite,
   draw(key,render){
     if(key===last)return
     ctx.clearRect(0,0,w,h);ctx.save();render(ctx);ctx.restore()
     map.needsUpdate=true;last=key
   },
   place(x,y,z,width,camera){
     const size=2*width/Math.max(240,globalThis.innerHeight||600)/camera.projectionMatrix.elements[5]
     sprite.scale.set(size,size*h/w,1)
     sprite.position.set(x,y,z)
     sprite.visible=true
   },
   dispose(){m.dispose();map.dispose()}
 }
}
function destination(ctx,color,action,title,rtl){
 ctx.fillStyle=color
 ctx.beginPath();ctx.moveTo(205,131);ctx.lineTo(243,131);ctx.lineTo(224,165);ctx.fill()
 ctx.beginPath();ctx.roundRect(4,5,440,134,30)
 ctx.fillStyle='#071729f5';ctx.fill()
 ctx.strokeStyle=color;ctx.lineWidth=6;ctx.stroke()
 const x=rtl?375:73
 ctx.translate(x,69)
 ctx.fillStyle=color
 ctx.beginPath();ctx.arc(0,-9,33,PI*.81,PI*2.19)
 ctx.lineTo(0,41);ctx.closePath();ctx.fill()
 ctx.fillStyle='#071729'
 ctx.beginPath();ctx.arc(0,-9,13,0,PI*2);ctx.fill()
 ctx.translate(-x,-69)
 ctx.direction=rtl?'rtl':'ltr'
 ctx.textAlign=rtl?'right':'left';ctx.textBaseline='middle'
 ctx.font='800 33px Cairo, Arial'
 ctx.fillStyle=color;ctx.fillText(action,rtl?310:138,41,282)
 ctx.font='900 40px Cairo, Arial'
 ctx.fillStyle='#ffffff';ctx.fillText(title,rtl?310:138,95,282)
}
function turnBoard(ctx,color,dir){
 ctx.fillStyle='#071729f5';ctx.lineWidth=6;ctx.strokeStyle=color
 ctx.beginPath();ctx.roundRect(4,5,120,119,30);ctx.fill();ctx.stroke()
 ctx.translate(64,64)
 if(dir==='right')ctx.scale(-1,1)
 ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=13
 ctx.beginPath()
 if(dir==='back'){
   ctx.moveTo(24,30);ctx.lineTo(24,-10);ctx.bezierCurveTo(24,-44,-24,-44,-24,-10)
   ctx.lineTo(-24,21);ctx.moveTo(-41,4);ctx.lineTo(-24,23);ctx.lineTo(-7,4)
 }else{
   ctx.moveTo(23,32);ctx.lineTo(23,0);ctx.quadraticCurveTo(23,-12,10,-12);ctx.lineTo(-30,-12)
   ctx.moveTo(-9,-33);ctx.lineTo(-30,-12);ctx.lineTo(-9,9)
 }
 ctx.stroke()
}

export function createDeliveryGuides(scene,net,height,t){
 const customer=createCustomer(scene,height)
 const root=new T.Group()
 root.name='Courier navigation';root.visible=false;scene.add(root)
 const arrows=new T.InstancedMesh(chevrons(),paint(.93),Math.ceil(range/spacing))
 arrows.frustumCulled=false;arrows.count=0;arrows.renderOrder=7
 const bay=new T.Mesh(new T.BufferGeometry(),paint(.97))
 bay.renderOrder=6
 root.add(arrows,bay)
 const pin=placard(448,170,13),turn=placard(128,128,12)
 root.add(pin.sprite,turn.sprite)
 const obj=new T.Object3D()
 let previous,leg,cue
 function update(state,elapsed,camera){
   const job=state?.job,current=job?.offer.legs[job.index]
   const story=state?.missionJob
   customer.update(state,elapsed,current||story?.offer.legs[story.index])
   root.visible=!!(current&&state.goal&&!job.finished)
   if(!root.visible){previous=null;cue=null;arrows.count=0;return}
   const {route,p,goal}=state
   const reduced=state.options?.reduceMotion
   const distance=gap(goal,p)
   const hex=current.pickup?mint:amber,color=current.pickup?'#63e8dc':'#ffb054'
   if(leg!==current){
     leg=current;previous=null;cue=null;arrows.count=0
     arrows.material.color.setHex(hex)
     bay.geometry.dispose()
     bay.geometry=handoffPaint(goal,net,height)
   }
   if(previous!==route){
     previous=route
     arrows.count=0
     for(const q of deliveryArrows(route,net)){
       const {x,z,a}=q,s=sin(a),c=cos(a)
       const pitch=Math.atan((height(x-s,z-c)-height(x+s,z+c))*.5)
       const bank=Math.atan((height(x+c,z-s)-height(x-c,z+s))*.5)
       obj.position.set(x,height(x,z)+.081,z)
       obj.rotation.set(pitch,a,bank,'YXZ')
       obj.scale.set(q.width,1,1)
       obj.updateMatrix()
       arrows.setMatrixAt(arrows.count++,obj.matrix)
     }
     arrows.instanceMatrix.needsUpdate=true
     cue=guidance(route,p)
   }
   turn.sprite.visible=pin.sprite.visible=false
   const near=distance<handoffRadius+18
   const slow=near&&Math.abs(p.v)>handoffSpeed
   const warn=near&&slow
   bay.visible=distance<110
   bay.material.color.setHex(warn?0xff734e:hex)
   bay.material.opacity=reduced?.97:.87+.12*sin(elapsed*4.5)
   const bend=cue&&cue.direction!=='ahead'&&cue.metres<84&&cue.metres>=5&&route.meters-cue.metres>handoffRadius
   if(bend&&!near){
     const q=onLine(route.points,cue.metres)
     turn.draw(color+cue.direction,c=>turnBoard(c,color,cue.direction))
     turn.place(q.x,height(q.x,q.z)+1.01,q.z,Math.min(45,innerHeight*.088),camera)
   }
   if(distance>150||bend&&!near)return
   const rtl=t(true,false)
   const name=t(leg.site.ar,leg.site.en||leg.site.ar)
   const lead=slow?t('خفّف إلى 5 كم/س','Slow to 5 km/h'):leg.pickup?t('استلام','Pickup'):t('تسليم','Drop-off')
   const metres=Math.round(route?.meters??distance)
   const label=warn?lead:lead+' · '+metres+t(' م',' m')
   const tint=warn?'#ff8960':color
   pin.draw([tint,label,name,rtl].join('|'),c=>destination(c,tint,label,name,rtl))
   const anchor=leg.site.receiver||goal
   pin.place(anchor.x,height(anchor.x,anchor.z)+2.16,anchor.z,
     Math.min(178,Math.max(117,innerHeight*.296))*(distance>90?.86:1),camera)
 }
 function dispose(){
   customer.dispose()
   root.removeFromParent()
   pin.dispose();turn.dispose()
   arrows.dispose();arrows.geometry.dispose();arrows.material.dispose()
   bay.geometry.dispose();bay.material.dispose()
 }
 return {update,dispose,handoff:customer.handoff,shot:customer.shot,get curb(){return customer.curb},get receiving(){return customer.receiving}}
}
