import * as T from 'three'
import {createSky} from './sky.js'
import {createPipeline} from './pipeline.js'
import {sunVector} from '../earthSky.js'

const {max,min,sin,exp}=Math
const {smoothstep,lerp}=T.MathUtils

// Top-down street coverage. The blurred edge stores distance from the kerb,
// which decides where rain collects.
function streetMap(geo){
 const xs=geo.roads.flatMap(r=>r.points),pad=30
 const x0=max(geo.playable[0],min(...xs.map(p=>p[0]))-pad),x1=min(geo.playable[2],max(...xs.map(p=>p[0]))+pad)
 const z0=max(geo.playable[1],min(...xs.map(p=>p[1]))-pad),z1=min(geo.playable[3],max(...xs.map(p=>p[1]))+pad)
 const n=2048,canvas=document.createElement('canvas');canvas.width=canvas.height=n
 const c=canvas.getContext('2d',{alpha:false}),sx=n/(x1-x0),sz=n/(z1-z0)
 c.fillStyle='#000';c.fillRect(0,0,n,n)
 c.setTransform(sx,0,0,sz,-x0*sx,-z0*sz);c.lineCap=c.lineJoin='round'
 for(const [extra,tone] of [[1.6,30],[.7,84],[-.3,140],[-1.5,196],[-2.9,255]])for(const r of geo.roads){
   if(r.surface!=='asphalt'||r.width+extra<=.4)continue
   c.strokeStyle='rgb('+tone+',0,0)';c.lineWidth=r.width+extra;c.beginPath()
   r.points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.stroke()
 }
 const map=new T.CanvasTexture(canvas);map.flipY=false;map.anisotropy=2
 return {map,frame:new T.Vector4(x0,z0,1/(x1-x0),1/(z1-z0))}
}

// `lights` are the sun and the headlight owned by the base game. They keep their
// shadow map and direction, this layer only sets colour and strength.
export function createCinema({renderer,scene,geo,height,lights}){
 const sky=createSky(renderer,scene),pipeline=createPipeline(renderer),streets=streetMap(geo)
 const direction=new T.Vector3(),shadowSun=new T.Vector3(),beamAt=new T.Vector3(),beamTo=new T.Vector3(),eye=new T.Vector3(),lastEye=new T.Vector3(1e9,0,0)
 let {sun,beam}=lights,fill,time=0,wet=0,oldEnvironment,struck=false,strikes=0
 const capable=renderer.extensions.has('EXT_color_buffer_float')
 const restore=e=>{if(!e.detail){sky.invalidate();pipeline.cut()}}
 window.addEventListener('sandala-context',restore)
 const look={grade:{lift:[0,0,0],gain:[1,1,1],contrast:1.05,saturation:1.06},beamAt,beamTo,roadMap:streets.map,roadFrame:streets.frame,noise:sky.noise,lut:sky.lut,sunColor:sky.sunColor,sun:sky.sun,shadowSun,flash:0}
 function find(){
   scene.traverse(o=>{
     if(o.isHemisphereLight)fill=o
   })
 }
 // Returns false where the base game should draw the frame itself.
 function render(camera,{p,options,save,dt,rider,reflect=null,moving=true,still=false}){
   if(!fill){find();if(import.meta.env?.DEV)Object.assign(globalThis,{__sandala:{...globalThis.__sandala,ground:height,state:{options,p},save,scene,renderer,sky,pipeline,look}})}
   const tier=capable&&sun.castShadow&&!renderer.getRenderTarget()?save.graphics:0
   oldEnvironment??=scene.environment
   if(tier===0){
     sky.show(false);if(oldEnvironment)scene.environment=oldEnvironment
     reflect?.();return false
   }
   time+=save.reduceMotion?0:dt
   if(options.sun)direction.copy(options.sun)
   else sunVector(options.hour,options.season,direction)
   sky.show(true)
   const s=sky.update({direction,weather:options.weather,hour:options.hour,time,tier,observed:options.conditions})
   scene.environment=sky.light
   const rain=options.weather==='rain'||options.weather==='storm',cloudy=options.weather==='cloudy',fog=options.weather==='fog'
   const y=direction.y,dusk=smoothstep(y,-.16,.02)*(1-smoothstep(y,.12,.45)),night=1-s.day
   const lamps=1-smoothstep(y,-.085,.145)
   // Streets take a while to dry, so a change of weather leaves its mark.
   const goal=rain?1:cloudy?.34:fog?.42:0
   wet+=(goal-wet)*(still||wet===goal?1:1-exp(-dt*(rain?.7:.09)))
   if(Math.abs(goal-wet)<.004)wet=goal
   const winter=options.season==='winter'
   if(sun){
     // One physical light model replaces the painted palette of the base game.
     sun.color.copy(sky.sunColor);const peak=max(sun.color.r,sun.color.g,sun.color.b,.0001)
     sun.color.multiplyScalar(1/peak)
     const moon=smoothstep(-y,.0,.2)*(1-.9*s.overcast)
     sun.intensity=y>-.02?peak*1.3:.2*moon
     if(y<=-.02)sun.color.setRGB(.55,.7,1)
     shadowSun.copy(sun.position).sub(sun.target.position).normalize()
   }
   if(fill){
     fill.intensity=lerp(.5,.46,s.day)+s.overcast*.62*s.day
     fill.color.setRGB(lerp(.42,.9,s.day),lerp(.5,.93,s.day),lerp(.78,1,s.day)*lerp(1,.93,dusk))
     fill.groundColor.setRGB(.82,.68,.5)
   }
   scene.environmentIntensity=lerp(.9,.86,s.day)
   const strike=sky.strike
   if(strike>.05&&!struck)strikes++
   struck=strike>.05
   if(fill)fill.intensity+=strike*1.5
   // Planar reflections see the finished light, but still need plain fog.
   reflect?.()
   const planar=rain&&moving
   camera.getWorldPosition(eye)
   const cut=eye.distanceTo(lastEye)>9;lastEye.copy(eye)
   const fogDensity=scene.fog.density
   scene.fog.density=1e-7
   if(beam){
     beam.intensity*=2.6;beam.distance=70
     beam.getWorldPosition(beamAt);beam.target.getWorldPosition(beamTo);beamTo.sub(beamAt).normalize()
   }
   Object.assign(look,{tier,dt,time,cut:cut||!moving,still,rider,light:sun,rain,
     noise:sky.noise,lut:sky.lut,ground:height(p.x,p.z),
     // The mirror under the road covers the film of rain. Screen rays add the
     // puddles, and the whole surface while it dries.
     wet:planar?0:max(wet*(rain?1:.8),0),puddles:max(rain?1:0,wet*1.5,winter&&!rain?.3:0),
     haze:(fog?.021:rain?.0062:.0021+dusk*.0021+night*.0016)*(1+.3*sin(time*.07)),
     mist:fog?1:rain?.45:0,fog:fogDensity*(fog?1.15:.86),lamps,beamPower:beam?.intensity>1?beam.intensity*.16:0,
     overcast:s.overcast,day:s.day,contact:smoothstep(y,.0,.12),
     motion:save.reduceMotion||save.motionBlur===false||!moving?0:min(1,Math.abs(p.v||0)/9)*.62,flash:strike*.07,
     bloom:lerp(.052,.085,lamps)+.03*dusk,
     exposure:lerp(1.66,1.56,s.day)*lerp(1,1.1,s.overcast*s.day),vignette:.3+.1*night,grain:lerp(.022,.009,s.day)})
   const g=look.grade
   g.lift=[.004+.012*dusk,.006,.011+.02*night];g.gain=[1.012+.02*dusk+.014*s.day,1+.003*s.day,.985-.03*dusk+.012*night-.018*s.day]
   g.contrast=1.055-.05*s.overcast;g.saturation=1.09-.1*s.overcast*s.day+.07*night
   pipeline.render(scene,camera,look)
   scene.fog.density=fogDensity
   return true
 }
 // Rough CPU twin of the puddle mask, good enough to time a splash.
 const puddle=(x,z)=>wet<.2?0:Math.max(0,(.5+.5*Math.sin(x*.21+1.3*Math.sin(z*.13))*Math.cos(z*.19-Math.sin(x*.09)))*wet-(look.rain?.42:.6))*2
 return {render,sky,pipeline,puddle,cut(){pipeline.cut()},get wet(){return wet},get strikes(){return strikes},
   dispose(){window.removeEventListener('sandala-context',restore);if(oldEnvironment!==undefined)scene.environment=oldEnvironment;sky.dispose();pipeline.dispose();streets.map.dispose()}}
}
