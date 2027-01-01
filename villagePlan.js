import infill from './assets/geodata/infill.json' with {type:'json'}
import {contains,generator} from './habitatIndex.js'

// How Sandala is laid out beyond the street lines: which ground stays open,
// where houses missing from the open footprints belong, and how the farm
// strips around the village run. Strip directions and open ground are general
// observations of the real village. No picture or outline was copied.

// Really unbuilt: the walled cemetery by the east road, the square east of
// the mosque, the trees in the old quarter and the hall inside the south loop.
// The wall follows both streets as filmed: north-east corner, bend, south-east,
// south-west, north-west. x, z, w and d bound it.
export const cemetery={x:184,z:11.5,w:17,d:34,points:[[199.4,-21.4],[198.9,13],[192.6,43.4],[169,37.5],[167.5,-17.2]]}
const open=[[177,13,27],[88,8,15],[97,-74,14],[-49,266,27]]
export const openGround=(x,z)=>open.some(([a,b,r])=>(x-a)**2+(z-b)**2<r*r)||
 Math.abs(x-cemetery.x)<cemetery.w+6&&[[0,0],[5,0],[-5,0],[0,5],[0,-5]].some(([a,b])=>contains(cemetery.points,x+a,z+b))

export function completeVillage(geo){
 if(geo.buildings.some(b=>b.estimated))return geo
 geo.buildings.push(...structuredClone(infill))
 if(geo.village)geo.village.cemetery=structuredClone(cemetery)
 return geo
}

// Long narrow parcels. Each region shares one bearing, measured from east
// towards south, like the tracks and greenhouses inside it.
export const regions=[
 {bearing:1.66,test:(x,z)=>z>215&&x>-330&&x<235},
 {bearing:2.06,test:(x,z)=>x>60&&x<330&&z<5&&z>-330},
 {bearing:.42,test:(x,z)=>x>=150&&z>=-20},
 {bearing:.31,test:()=>true}
]
export const regionAt=(x,z)=>regions.find(r=>r.test(x,z))
// Uneven widths: split the cross axis into bands of 88 m, then each band
// into two or three strips, and every strip into fields along its length.
const memo=new Map()
function band(r,i){
 const id=regions.indexOf(r)*100003+i
 if(!memo.has(id)){
   const rng=generator('strip-'+id),cuts=rng()<.45?[0,.3+rng()*.34]:[0,.22+rng()*.16,.56+rng()*.18]
   memo.set(id,cuts.map((c,k)=>({from:c*88,to:(cuts[k+1]??1)*88,length:95+rng()*150,shift:rng()*200,seed:rng()})))
 }
 return memo.get(id)
}
export function strip(x,z){
 const r=regionAt(x,z),c=Math.cos(r.bearing),s=Math.sin(r.bearing)
 const u=x*c+z*s,v=z*c-x*s,i=Math.floor(v/88),w=v-i*88
 const list=band(r,i),k=list.findLastIndex(b=>b.from<=w),b=list[k]
 const j=Math.floor((u+b.shift)/b.length),a=u+b.shift-j*b.length
 const edge=Math.min(w-b.from,b.to-w,a,b.length-a)
 const cu=(j+.5)*b.length-b.shift,cv=i*88+(b.from+b.to)/2
 return {id:regions.indexOf(r)+':'+i+':'+k+':'+j,angle:r.bearing,u,v:w-b.from,width:b.to-b.from,edge,
   x:cu*c-cv*s,z:cu*s+cv*c,half:b.length/2,seed:(b.seed*977+j*.618034)%1+(b.seed*977+j*.618034<0?1:0)}
}
// What grows there follows the Sentinel greenness already in the map: green
// in March and May means trees, green in March only means a field crop.
const use=new Map()
export function cultivation(field,crop){
 if(use.has(field.id))return use.get(field.id)
 let spring=0,late=0,n=0
 const c=Math.cos(field.angle),s=Math.sin(field.angle)
 for(const t of [-.7,-.35,0,.35,.7]){
   const q=crop?.(field.x+c*t*field.half,field.z+s*t*field.half)
   if(q?.spring==null||q.late==null)continue
   spring+=q.spring;late+=q.late;n++
 }
 spring/=n||1;late/=n||1
 const r=field.seed
 const kind=!n?'soil':late>27&&spring>24?(r<.72?'olive':'green'):spring>46?(r<.36?'green':r<.84?'soil':'olive'):
   r<.66?'soil':r<.82?'green':r<.9?'olive':'dry'
 use.set(field.id,kind)
 return kind
}
export const fieldTone={soil:60,dry:110,green:170,olive:225}
