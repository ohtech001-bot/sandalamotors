import {contains,generator} from './habitatIndex.js'

// Fictional game services. The survey supplies wall and street geometry,
// never the name, occupancy or exact location of a real business.
/** @type {Array<[string,string,string,number,number]>} */
export const trades=[
 ['bakery','مخبز التنور','Tannour Bakery',0x8b3b23,0xfed388],
 ['produce','خيرات المرج','Meadow Produce',0x10674e,0xe5da78],
 ['coffee','قهوة الدار','Courtyard Coffee',0x462d24,0xf9d7a4],
 ['market','سوق البلد','Village Grocer',0xad302f,0xffdf9e],
 ['barber','صالون المقص','Scissors Salon',0x173f5a,0xeec796],
 ['workshop','مركز المحركات','Motor Works',0x24303a,0xff812f],
 ['flowers','ورد الربيع','Spring Florist',0x6d3948,0xf8cdcf],
 ['mobile','عالم الهواتف','Phone World',0x165d80,0xabecfc]
]

// Stage a few focal trades near the entrance to town. These are spatial
// hints. If a later survey changes the streets the same checks still apply.
const anchors=[[4,-30],[16,-7],[53,-34],[92,-22],[-20,-10],[-93,-90],[53,-6],[44,-25]]

function frontage(b,index,candidates){
 const p=b.points
 const signed=p.reduce((a,[x,z],i)=>a+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0)
 for(let i=0;i<p.length;i++){
   let best
   const [u,v]=p[i],[a,c]=p[(i+1)%p.length],length=Math.hypot(a-u,c-v)
   if(length<5.25)continue
   const x=(u+a)/2,z=(v+c)/2
   const nx=(c-v)*Math.sign(signed)/length,nz=(u-a)*Math.sign(signed)/length
   const width=Math.min(7.8,length-.58)
   // Only use frontages that accommodate a shallow inset display.
   if(![-.49,0,.49].every(k=>contains(p,x-nx*.94+nz*k*width,z-nz*.94-nx*k*width)))continue
   for(const road of index.roads.near(x,z)){
     if(road.half<2.85||road.half>4.4)continue
     const dx=road.c-road.a,dz=road.d-road.b
     const t=Math.min(1,Math.max(0,((x-road.a)*dx+(z-road.b)*dz)/(dx*dx+dz*dz||1)))
     const roadX=road.a+dx*t,roadZ=road.b+dz*t
     const distance=Math.hypot(roadX-x,roadZ-z)
     const alignment=((roadX-x)*nx+(roadZ-z)*nz)/distance
     if(distance<road.half+.17||distance>20.5||alignment<.86||index.sanctuary(roadX,roadZ,13))continue
     if(index.blocked(roadX,roadZ,1.35)||!index.legal([roadX,roadZ]))continue
     const score=distance+14*(1-alignment)-width*.35
     if(best&&score>=best.score)continue
     let clear=true
     for(let j=1;j<distance;j+=1.5){
       const px=x+(roadX-x)*j/distance,pz=z+(roadZ-z)*j/distance
       if(index.occupied(px,pz,1,b)){clear=false;break}
     }
     if(!clear)continue
     let room=0
     for(const d of [.4,1.2,2.5,4,6,8,10,12]){
       if(![-.49,0,.49].every(k=>{
         const a=x+nx*d+nz*width*k,c=z+nz*d-nx*width*k
         return index.clearance(a,c)>.7&&!index.occupied(a,c,.52,b)
       }))break
       room=d
     }
     best={x,z,nx,nz,width,roadX,roadZ,score,room}
   }
   if(best)candidates.push({...best,b})
 }
}

export function planShops(index){
 const candidates=[]
 for(const b of index.buildings){
   if(b.kind!=='yes'||b.landmark||b.custom||b.collision===false||b.height<3||index.parcel(b.x,b.z)?.kind!=='residential')continue
   frontage(b,index,candidates)
 }
 const shops=[]
 function choose(c,id){
   const {b,x,z,nx,nz,width,roadX,roadZ,room}=c
   const [trade,ar,en]=trades[id]
   const stall=(trade==='produce'||trade==='flowers')&&room>=7?room-1.45:0
   const shop={x,z,nx,nz,width,roadX,roadZ,room,stall,buildingId:b.id,id:'store-'+b.id,kind:'storefront',trade,ar,en,style:id}
   shops.push(shop)
 }
 const gap=(a,b)=>Math.hypot(a.roadX-b.roadX,a.roadZ-b.roadZ)
 const open=(c,dist)=>shops.every(s=>s.buildingId!==c.b.id&&gap(s,c)>dist)
 for(const [i,[x,z]] of anchors.entries()){
   const rank=c=>Math.hypot(c.x-x,c.z-z)+(i===1&&c.room<4?36:0)
   const c=candidates.filter(c=>open(c,10)).sort((a,b)=>rank(a)-rank(b))[0]
   if(c)choose(c,i)
 }
 // Distribute a few secondary fronts across the residential road network.
 for(const c of candidates.sort((a,b)=>Math.abs(a.score-6)-Math.abs(b.score-6))){
   if(shops.length>=26)break
   if(!open(c,67))continue
   const start=Math.floor(generator(c.b.id)()*trades.length)
   for(let j=0;j<trades.length;j++){
     const style=(start+j)%trades.length
     if(style===1&&c.room<1.2)continue
     if(shops.every(s=>s.style!==style||gap(s,c)>230)){
       choose(c,style);break
     }
   }
 }
 return shops
}
