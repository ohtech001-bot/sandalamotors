import test from 'node:test'
import assert from 'node:assert/strict'
import world from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {createNetwork,gap,inside,lengthOf} from '../wayfinding.js'
import {integrateStreetData,villageEntries,inbound,locationName,guidance,islandBlocked} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {itinerary} from '../expedition.js'

// Check connectivity using the same venue and terrain definitions as the game.
import {createServer} from 'vite'
import {navigation} from '../navigation.js'
import {readFileSync} from 'node:fs'
const load=name=>JSON.parse(readFileSync(new URL('../assets/map/'+name+'.json',import.meta.url)))
test('Classic map vegetation, Blender road decks, race elevations and venue connectivity',async()=>{
  const server=await createServer({server:{middlewareMode:true, hmr:false}})
  try{
    const {trail,streets,places,height,cx,cz,trackY}=await server.ssrLoadModule('/data.js')
    const vegetation=load('vegetation')
    for(const channel of ['spring','late','brightness']){
      const samples=vegetation[channel]
      assert.equal(samples.length,vegetation.width*vegetation.depth)
      assert.ok(samples.every(v=>Number.isFinite(v)&&v>=-100&&v<=100))
    }
    assert.notDeepEqual(vegetation.spring,vegetation.late)
    const decks=load('roads')
    for(const [kind,offset] of Object.entries({asphalt:.09,pavers:.19,dirt:.075})){
      const [vertices,faces]=decks[kind]
      assert.ok(faces.length>0)
      for(const [x,y,z] of vertices){
        const dy=y-height(x,z)
        assert.ok(Math.abs(dy)<.001||Math.abs(dy-offset)<.001,kind+' misaligned at '+x+','+z)
      }
    }
    for(let a=0;a<2*Math.PI;a+=.05){
      assert.ok(Math.abs(height(cx+112*Math.cos(a),cz+112*Math.sin(a))-trackY)<.001)
    }
    console.log('Both vegetation layers, Blender surfaces and circuit elevations verified')
    const route=navigation(streets,trail)
    for(const [from,x,z] of places){
      for(const [to,X,Z] of places){
        if(from===to)continue
        const forward=route(x,z,{x:X,z:Z})
        const reverse=route(X,Z,{x,z})
        assert.ok(forward&&reverse,from+' / '+to)
        assert.ok(Math.abs(forward.meters-reverse.meters)<.01)
        assert.ok(forward.meters>=Math.hypot(x-X,z-Z)-.01)
        assert.deepEqual(forward.points.at(-1),[X,Z])
      }
    }
    console.log('All '+places.length+' destinations connected')
  }finally{await server.close()}
})

const g=structuredClone(world)
integrateStreetData(g,meta)
const net=createNetwork(g),h=neighborhood(g)
const route=itinerary(g,net,()=>0,(x,z,r)=>h.blocked(x,z,r)||h.sanctuary(x,z,r))
const entries=villageEntries(g,net,route),arrival=inbound(g,net)
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const label=p=>locationName(g,p,(_,en)=>en)

test('Street profiles preserve the surveyed centrelines and constrain one-way widths',()=>{
 const ids=new Set(g.roads.map(r=>r.id))
 for(const id of Object.keys(meta.profiles))assert.ok(ids.has(id),id)
 assert.equal(g.roads.filter(r=>r.oneway).length,25)
 assert.equal(g.roads.filter(r=>r.roundabout).length,6)
 for(const [i,r] of g.roads.entries()){
   const source=world.roads[i]
   assert.deepEqual(r.points,source.points)
   assert.equal(r.width,r.oneway?Math.min(source.width,r.roundabout?6.1:4.45):source.width)
   if(r.roundabout)assert.equal(r.oneway,true)
 }
 assert.equal(label({edge:net.segments.find(s=>s.road.roundabout)}),'Roundabout')
 assert.equal(label({edge:net.segments.find(s=>s.road.ref==='60'&&!s.road.roundabout)}),'Route 60')
})

test('Every one-way segment permits a direct forward trip but requires a legal return loop',()=>{
 const directed=net.segments.filter(s=>s.road.oneway)
 assert.ok(directed.length>0)
 for(const s of directed){
   const point=u=>net.project(s.a.x+u*s.dx,s.a.z+u*s.dz,[s])
   const a=point(.25),b=point(.75)
   near(net.route(a.x,a.z,b).meters,s.length*.5)
   const detour=net.route(b.x,b.z,a)
   assert.ok(detour&&detour.meters>s.length*.5,s.road.id)
   const pts=detour.points
   near(Math.hypot(pts[2][0]-s.b.x,pts[2][1]-s.b.z),0)
   near(Math.hypot(pts.at(-2)[0]-s.a.x,pts.at(-2)[1]-s.a.z),0)
   near(lengthOf(pts),detour.meters)
 }
 // Without a return loop the same pair is only weakly connected.
 const lane=createNetwork({roads:[{oneway:true,width:4,points:[[0,0],[10,0],[20,0]]}]})
 near(lane.route(2,0,{x:8,z:0}).meters,6)
 assert.equal(lane.route(8,0,{x:2,z:0}),null)
 assert.equal(lane.route(17,0,{x:3,z:0}),null)
})

// Derive the legal costs independently of network.links and route(). Run
// once in each direction from the start, which is inside a two-way edge.
function distances(reverse){
 const best=net.nodes.map(()=>Infinity)
 const {start,end,road}=route.start.edge
 assert.ok(!road.oneway)
 for(const i of [start,end])best[i]=gap(net.nodes[i],route.start)
 let changed=true
 function relax(i,j,length){
   if(best[i]+length<best[j]){best[j]=best[i]+length;changed=true}
 }
 while(changed){
   changed=false
   for(const s of net.segments){
     if(!s.road.oneway||!reverse)relax(s.start,s.end,s.length)
     if(!s.road.oneway||reverse)relax(s.end,s.start,s.length)
   }
 }
 return best
}
test('All 855 connected nodes have shortest directed outward and return paths, with no jumps across gaps',()=>{
 const out=distances(false),back=distances(true)
 let reached=0
 for(const [i,n] of net.nodes.entries()){
   const to=net.route(route.start.x,route.start.z,n)
   const from=net.route(n.x,n.z,route.start)
   if(n.island!==net.largest){
     assert.equal(to,null)
     assert.equal(from,null)
     continue
   }
   assert.ok(to&&from,'unreachable node '+i)
   near(to.meters,out[i])
   near(from.meters,back[i])
   reached++
 }
 assert.equal(reached,855)
 assert.equal(net.nodes.length-reached,5)
})

test('All nine safe entry markers face into the boundary and route both ways',()=>{
 assert.equal(entries.length,9)
 assert.equal(new Set(entries.map(e=>e.id)).size,9)
 assert.equal(entries.filter(e=>e.surface==='asphalt').length,2)
 for(const [i,e] of entries.entries()){
   const s=e.stop
   assert.ok(e.ar&&e.en&&e.kind==='entry')
   assert.equal(s.edge.road.id,meta.entries[i].way)
   assert.equal(s.edge.road.surface,e.surface)
   assert.ok(gap(e,s)<.01&&route.safe(s.x,s.z))
   assert.ok(net.route(arrival.x,arrival.z,s)&&net.route(s.x,s.z,arrival))
   const ahead=d=>inside(g.village.ring,s.x-d*Math.sin(s.a),s.z-d*Math.cos(s.a))
   assert.equal(ahead(1),true,e.id)
   assert.equal(ahead(-1),false,e.id)
 }
})

test('The northwest arrival faces the village from the right lane, clear of the island',()=>{
 const {x,z,a}=arrival
 const snap=net.contact(x,z),target=entries[0].stop
 assert.ok(route.safe(x,z)&&!islandBlocked(g.village.circles,x,z))
 assert.equal(snap.edge.road.id,target.edge.road.id)
 near((x-snap.x)*Math.cos(a)-(z-snap.z)*Math.sin(a),1.54)
 assert.ok(snap.distance<snap.edge.r)
 assert.ok((x-target.x)*Math.sin(a)+(z-target.z)*Math.cos(a)>0)
 assert.equal(label(arrival),'Sandala approach')
 assert.equal(label(entries[1].stop),'West approach')
 assert.deepEqual(guidance(net.route(x,z,target),arrival),{direction:'ahead',metres:145})
})

test('Guidance accounts for heading wrap, short lead-ins, arrival and the 145 metre horizon',()=>{
 const cue=(points,a=0)=>guidance({points,meters:lengthOf(points)},{a})
 assert.equal(guidance(null,{a:0}),null)
 assert.equal(cue([[0,0],[0,-8]]),null)
 assert.deepEqual(cue([[0,0],[0,-27],[-12,-27]]),{direction:'left',metres:27})
 assert.deepEqual(cue([[0,0],[0,-22],[18,-22]]),{direction:'right',metres:22})
 assert.deepEqual(cue([[0,0],[1,0],[1,22]]),{direction:'back',metres:1})
 // Starting on a centreline duplicates the first point in a GPS polyline.
 // A short lateral link after that still counts as the approach, not a turn.
 assert.deepEqual(cue([[0,0],[0,0],[1.2,0],[1.2,-22]]),{direction:'ahead',metres:23})
 assert.deepEqual(cue([[0,0],[0,-146],[68,-146]]),{direction:'ahead',metres:145})
 assert.deepEqual(cue([[0,0],[.1,31]],Math.PI-.01),{direction:'ahead',metres:31})
})

test('Four island interiors and their collision margins stay separate from every roadway',()=>{
 const circles=g.village.circles
 assert.equal(circles.length,4)
 for(const {x,z,r} of circles){
   assert.ok(islandBlocked(circles,x,z))
   for(let i=0;i<16;i++){
     const a=Math.PI*i/8
     const hit=d=>islandBlocked(circles,x+d*Math.cos(a),z+d*Math.sin(a))
     assert.ok(hit(r+.2)&&!hit(r+.26))
   }
   for(const edge of net.segments){
     const closest=net.project(x,z,[edge])
     assert.ok(closest.distance-edge.r>r+.24,edge.road.id)
   }
 }
})
