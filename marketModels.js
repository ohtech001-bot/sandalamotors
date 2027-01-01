import * as T from 'three'
import {streetCar,streetFinish} from './streetCars.js'
import {Parts,alloy,black,trim,ice,rubber,pair} from './marketParts.js'
import {buildCycle} from './marketCycles.js'

// Original body pressings. Outer dimensions and wheelbases follow the market
// references, not manufacturer CAD. All other body stations are art estimates.
// half length/width, tyre, axles, belt, roof, lower and upper screen stations.
const vehicles={
 compact:[0,1.8025,.7975,.292,-1.20,1.20,.841,1.485,-1.091,1.65,-.447,1.236],
 sedan:[1,2.315,.89,.317,-1.385,1.315,.885,1.435,-1.228,1.675,-.427,.895],
 ev:[2,2.225,.935,.346,-1.397,1.323,1.0,1.610,-1.21,2.012,-.557,1.36],
 van:[3,2.4905,.962,.343,-1.740,1.535,1.016,1.955,-1.61,2.22,-.861,2.059]
}

function cabin(body,data,profile,type){
 const [,w,,,,belt,tall,lo]=profile
 const van=type===3,high=type===2||van
 const shift=high?.12:0,seatX=w*.48,seatZ=lo+.944,base=.468+shift
 const deck=belt-.06,platform=base-.283,roof=tall-.08
 const lining=new Parts(),foam=0x323941,accent=high?0x816754:0x525d69
 const consoleZ=lo+.267
 lining.pad(black,[0,platform,.135],w-.209,.043,Math.min(1.72,profile[0]-.41))
 lining.pad(rubber,[0,(platform+deck)*.5,lo],w-.179,(deck-platform)*.5,.069)
 for(const s of pair){
   const x=s*(w-.11)
   lining.pad(trim,[x,(platform+deck)*.5,lo+.99],.043,(deck-platform)*.5,1.081)
   lining.pad(foam,[x-s*.053,deck-.17,seatZ],.033,.037,.268)
   lining.pipe(alloy,[x-s*.047,deck-.089,seatZ-.127],[x-s*.047,deck-.089,seatZ-.225],.01)
 }
 function seat(x,z,width){
   const h=high?.32:.265
   lining.pad(rubber,[x,base,z],width,.085,.211,.09)
   lining.pad(foam,[x,base+.032,z],width*.86,.061,.2,.09)
   lining.pad(trim,[x,base+h,z+.222],width,h,.076,.21)
   lining.pad(foam,[x,base+h,z+.177],width*.77,h*.955,.044,.21)
   for(const sign of pair){
     const edge=x+sign*width*.818
     lining.pad(accent,[edge,base+h,z+.173],.034,h*.88,.065,.21,.65,10)
     lining.pipe(alloy,[x+sign*.052,base+h*1.9,z+.27],[x+sign*.052,base+h*2.27,z+.27],.008)
   }
   lining.pad(rubber,[x,base+h*2.2,z+.266],.122,.093,.071,.164)
 }
 for(const s of pair)seat(s*seatX,seatZ,.213)
 if(van){
   seat(0,seatZ,.167)
   lining.pad(trim,[0,(roof+platform)*.5,seatZ+.472],w-.175,(roof-platform)*.477,.03)
 }else{
   lining.pad(trim,[0,base+.11,seatZ+.178],.113,.092,.199)
   for(const s of pair)seat(s*seatX,seatZ+.843,.224)
   lining.pad(foam,[0,base+.24,seatZ+1.068],.18,.218,.054,.21)
   lining.pad(foam,[0,base,seatZ+.84],.181,.065,.193)
 }
 // Layered dash, air outlets, instrument cluster, instrument glass and stalks.
 lining.pad(trim,[0,deck-.101,lo+.129],w-.145,.145,.195)
 lining.pad(black,[0,deck,lo+.11],w-.14,.041,.214)
 lining.pipe(alloy,[-w+.185,deck-.06,consoleZ+.062],[w-.185,deck-.06,consoleZ+.062],.009)
 for(const x of [-w+.244,w-.244,-.09,.09]){
   lining.pad(black,[x,deck-.014,consoleZ+.067],.065,.023,.006)
   for(let i=-1;i<2;i++)lining.pipe(trim,[x-.054,deck-.014+i*.011,consoleZ+.074],[x+.054,deck-.014+i*.011,consoleZ+.074],.002)
 }
 lining.pad(trim,[0,deck+.117,consoleZ],.149,.087,.024,-.159)
 lining.pad(0x11222e,[0,deck+.117,consoleZ+.02],.139,.08,.008,-.159)
 for(let i=0;i<4;i++){
   const y=deck+.086+i*.021,z=consoleZ+.039-i*.0033
   lining.pipe(i===2?ice:0x438b95,[-.092,y,z],[-.011+i*.016,y,z],.0035)
 }
 lining.pad(black,[-seatX,deck+.055,consoleZ],.165,.075,.067)
 for(const x of [-seatX-.068,-seatX+.068]){
   lining.ring(alloy,[x,deck+.061,consoleZ+.069],.053,.003,'z',20)
   for(let i=-6;i<=6;i++){
     const a=i*.372
     const tick=r=>[x+r*Math.sin(a),deck+.061+r*Math.cos(a),consoleZ+.072]
     lining.pipe(i===6?0xe85437:ice,tick(.038),tick(.046),.0017,.0017,5)
   }
 }
 const dial=new Parts()
 dial.pipe(0xf74e26,[0,0,0],[0,.039,0],.002)
 data.needle=dial.finish(body,'Speed needle',{emissive:0xb82211})
 data.needle.position.set(-seatX+.068,deck+.061,consoleZ+.074)
 const steering=new Parts()
 steering.ring(rubber,[0,0,0],.167,.017,'z')
 for(const s of pair)steering.pipe(trim,[0,0,0],[s*.158,.015,0],.027,.016)
 steering.pipe(alloy,[0,-.044,0],[0,-.157,0],.016)
 steering.pad(trim,[0,0,0],.076,.043,.039)
 data.steering=steering.finish(body,'Steering')
 data.steering.position.set(-seatX,deck-.012,consoleZ+.221)
 data.steering.rotation.order='XYZ'
 data.steering.rotation.x=-.302
 lining.pipe(rubber,[-seatX,deck-.084,consoleZ],data.steering.position.toArray(),.044)
 const z=profile[9]+.105
 lining.pipe(black,[0,roof-.064,z],[0,roof+.012,z-.039],.012)
 lining.pad(black,[0,roof-.079,z],.114,.036,.023)
 lining.pad(0x84959c,[0,roof-.079,z+.019],.107,.03,.007)
 lining.finish(body,'Cabin',{roughness:.72,metalness:.1})
 data.eye.set(-seatX,Math.min(tall-.244,base+.77),seatZ+.038+body.position.z)
}

function car(group,color,low,config,reg){
 const [type,...profile]=config
 const [half,w,tyre,front,rear]=profile
 const parts=low?null:{profile,reg},data=group.userData
 const material=streetFinish(type)
 material.side=T.DoubleSide
 const shade=material.onBeforeCompile
 material.onBeforeCompile=shader=>{
   shade(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
     float strip = smoothstep(.035,.105,ray.y)*(1.-smoothstep(.11,.28,ray.y));
     float fres = pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
     outgoingLight += (1.-roughnessFactor)*(.075+.22*fres)*
       (vec3(.41,.57,.79)*max(0.,ray.y)+vec3(1.,.95,.88)*strip);
     #include <opaque_fragment>
   `)
 }
 const body=new T.Mesh(streetCar(type,color,parts),material)
 data.chassis=body
 body.name='Body'
 body.castShadow=true
 body.receiveShadow=true
 group.add(body)
 data.lights=material.userData.drive
 data.radius=tyre
 if(low){
   // Same one-draw body/tyre shader as the surrounding moving traffic.
   const {max}=body.geometry.boundingBox
   body.scale.set(w/(max.x-.114),profile[6]/max.y,half/max.z)
   data.eye.set(-.38,profile[6]-.265,-.216)
   return
 }
 body.position.z=-(front+rear)/2
 const glass=new T.Mesh(parts.glass,new T.MeshStandardMaterial({color:0x536777,transparent:true,
   opacity:.51,metalness:.47,roughness:.118,side:T.DoubleSide,depthWrite:false}))
 glass.material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 glassRay = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
     float reflected = smoothstep(-.015,.084,glassRay.y)*(1.-smoothstep(.095,.31,glassRay.y));
     float glint = pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
     if(gl_FrontFacing) {
        outgoingLight += (.07+glint*.35)*vec3(.49,.72,.98)*(max(0.,glassRay.y)+reflected);
     }else diffuseColor.a=.086;
     #include <opaque_fragment>
   `)
 }
 glass.material.forceSinglePass=true
 glass.name='Glazing'
 body.add(glass)
 for(const {x,z,geometry} of parts.wheels){
   const wheel=new T.Mesh(geometry,material)
   wheel.position.set(x,tyre,z+body.position.z)
   wheel.userData.radius=tyre
   wheel.rotation.order='YXZ'
   wheel.name=z===front?'Steer':'Rear'
   wheel.castShadow=true
   data.wheels.push(wheel)
   group.add(wheel)
 }
 const trimParts=new Parts()
 if(type!==2){
   const x=-w*.61
   trimParts.pipe(alloy,[x,.202,half-.205],[x,.181,half-.014],.032,.041,18)
   trimParts.pipe(black,[x,.183,half-.027],[x,.18,half-.011],.032,.034,18)
 }
 for(const s of pair){
   const start=[s*.265,profile[5]-.049,profile[7]-.04]
   trimParts.pipe(black,start,[start[0]+.164,start[1]+.021,start[2]+.059],.008)
   trimParts.pipe(black,[s*.09,start[1]+.019,start[2]+.054],[s*.514,start[1]+.003,start[2]+.048],.009)
 }
 trimParts.finish(body,'Exterior fittings')
 cabin(body,data,profile,type)
}

/** Local origin at ground level between the axles. Forward is -Z. */
export const marketShape=shape=>Object.hasOwn(vehicles,shape)||['bicycle','ebike','kick'].includes(shape)
export function createMarketModel(shape,color,low=false,options={}){
 const group=new T.Group()
 group.name='Sandala · '+shape
 group.userData={shape,wheels:[],rider:null,eye:new T.Vector3(),clock:0,roll:0}
 const paint=new T.Color(color??0xe8e6de).getHex()
 if(Object.hasOwn(vehicles,shape))car(group,paint,low,vehicles[shape],options.reg)
 else if(['bicycle','ebike','kick'].includes(shape))buildCycle(group,paint,low,options)
 else throw new RangeError('Unknown market shape '+shape)
 return group
}

export function updateMarketModel(group,{speed=0,brake=false,steer=0,dt=0,lights=false,rider}={}){
 const data=group.userData
 const turn=T.MathUtils.clamp(steer,-1,1)
 const yaw=turn*.41/(1+.055*Math.abs(speed))
 data.clock+=dt
 data.roll=(data.roll-speed*dt/data.radius)%(Math.PI*2)
 for(const w of data.wheels){
   w.rotation.x=data.roll
   if(w.position.z<0)w.rotation.y=yaw
 }
 if(data.chassis){
   data.lights.set(data.roll,lights?1.45:.25,brake?3.1:0,Math.abs(turn)>.29&&data.clock%1<.48?-Math.sign(turn)*3:0)
   const body=data.chassis
   if(!data.steering)return
   const blend=1-Math.exp(-10*dt)
   body.rotation.z+=(-turn*Math.min(.055,Math.abs(speed)*.003)-body.rotation.z)*blend
   body.rotation.x+=((brake?-.023:0)*Math.min(1,Math.abs(speed)*.31)-body.rotation.x)*blend
   data.steering.rotation.z=turn*2
   data.needle.rotation.z=2.25-4.5*Math.min(1,Math.abs(speed)/61)
 }else data.move({speed,brake,dt,lights,rider})
}
