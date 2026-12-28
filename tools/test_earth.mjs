import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

const server=await createServer({cacheDir:'.local-tools/earth-vite',configFile:false,
 server:{host:'127.0.0.1',port:4291,hmr:false,watch:null},optimizeDeps:{entries:['earth.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:960,height:540},hasTouch:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1800))})
 await page.route('**/earth-lab',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'earth-lab',{waitUntil:'networkidle'})
 const stats=await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {createEarth,terrainPatch}=await import('/earth.js')
   const {indexStreets,roadMask,streetMaterials,streetDetail}=await import('/earthRoads.js')
   const {loadGeo,height}=await import('/geo.js')
   const g=await loadGeo()
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
   renderer.setSize(innerWidth,innerHeight)
   renderer.shadowMap.enabled=true
   renderer.shadowMap.type=T.PCFShadowMap
   document.body.append(renderer.domElement)
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(61,innerWidth/innerHeight,.075,1700)
   const settings={season:'spring',weather:'clear',hour:16,graphics:1}
   const [x,z,a]=g.spawn
   const player={x,z,a,v:17}
   let time=0
   const world=createEarth(scene,settings)
   window.shot=async ({type,hour,weather,season,position,graphics=1,h=2.2})=>{
     Object.assign(settings,{hour,weather,season,graphics})
     Object.assign(player,{x,z,a})
     if(type){
       const r=g.roads.filter(r=>r.surface===type).flatMap(r=>r.points.slice(1).map(([X,Z],i)=>{
          const [x,z]=r.points[i]
          return {x,z,a:Math.atan2(x-X,z-Z),d:Math.hypot(x-X,z-Z)}
       })).sort((a,b)=>b.d-a.d)[0]
       Object.assign(player,r)
     }
     if(position)Object.assign(player,position)
     const {x:cx,z:cz,a:angle}=player
     const dx=-Math.sin(angle),dz=-Math.cos(angle),y=height(cx,cz)
     cam.position.set(cx-dx*4,y+h,cz-dz*4)
     cam.lookAt(cx+dx*14,y+h*.36,cz+dz*14)
     const begin=performance.now()
     world.update(cam,player,.016,settings)
     const duration=performance.now()-begin
     renderer.render(scene,cam)
     for(let j=0;j<8;j++){
       await new Promise(ok=>requestAnimationFrame(ok))
       world.update(cam,player,.016,settings)
       renderer.render(scene,cam);time+=.016
     }
     return {...world.stats,loadMs:duration,time,x:cx,z:cz,...renderer.info.render,...renderer.info.memory}
   }
   window.release=async()=>{
     world.dispose()
     renderer.render(scene,cam)
     // Three keeps the environment prefilter's internal render targets until
     // renderer disposal. Recreate the world to check for growth across sessions.
     const afterFirst={...renderer.info.memory}
     const second=createEarth(scene,settings)
     second.update(cam,player,.016,settings)
     await new Promise(ok=>setTimeout(ok,100))
     renderer.render(scene,cam)
     second.dispose()
     renderer.render(scene,cam)
     const afterSecond={...renderer.info.memory}
     renderer.dispose()
     return {children:scene.children.length,afterFirst,afterSecond,afterRenderer:{...renderer.info.memory}}
   }
   // Each DEM cell on a tile edge shares knots even at unequal resolutions.
   let maxSeam=0,maxError=0
   for(let i=0;i<5;i++){
     const X=-800+i*200,Z=-400
     const left=terrainPatch(X,Z,200,64),right=terrainPatch(X+200,Z,200,8)
     const a=left.attributes.position,b=right.attributes.position
     for(let j=0;j<=64;j++){
       const k=Math.min(7,Math.floor(j/8)),t=j/8-k
       const delta=Math.abs(a.getY(j*65+64)-((1-t)*b.getY(k*9)+t*b.getY((k+1)*9)))
       maxSeam=Math.max(maxSeam,delta)
     }
     for(let j=0;j<a.count;j++){
       maxError=Math.max(maxError,Math.abs(height(a.getX(j),a.getZ(j))-a.getY(j)))
     }
     left.dispose();right.dispose()
   }
   // Sample every rendered source segment. At intersections, a different
   // surface can take priority but the road network must remain contiguous.
   let centers=0,nodes=0,empty=0
   const tileAt=indexStreets(),size=g.chunkSize,res=400
   const [x0,z0,x1,z1]=g.bounds
   for(let X=x0;X<x1;X+=size)for(let Z=z0;Z<z1;Z+=size){
      const tile=tileAt(X,Z,size)
      if(!tile.edges.length)continue
      const mask=roadMask(tile,res)
      const c=mask.image.getContext('2d',{willReadFrequently:true})
      const data=c.getImageData(0,0,res+4,res+4).data
      for(const e of tile.edges){
        const n=Math.ceil(e.l/10)
        for(let j=0;j<=n;j++){
          const X1=e.x+(e.a-e.x)*j/n,Z1=e.z+(e.b-e.z)*j/n
          if(!tile.within(X1,Z1))continue
          const u=Math.floor((X1-X)*res/size)+2,v=Math.floor((Z1-Z)*res/size)+2
          const k=(u+v*(res+4))*4
          if(Math.max(data[k],data[k+1],data[k+2])<70)empty++
          if(!j||j===n)nodes++
          centers++
        }
      }
      mask.dispose()
   }
   // The street mask and raised pavement must agree at both tangents of
   // every rounded corner, even if the walk runs into the adjacent tile.
   const edges=tileAt(x0,z0,Math.max(x1-x0,z1-z0)).edges
   const key=([x,z])=>x.toFixed(5)+':'+z.toFixed(5)
   const contacts=new Set()
   let corners=0,misses=0,repairs=0
   for(const e of edges)for(const s of [-1,1]){
     const {start,end}=e.kerbs[s]
     if(end<start||start<0||end>e.l)throw Error('Overlapping kerb cut')
     for(const t of [start,end])if(t>0&&t<e.l){
       contacts.add(key([e.x+e.dx*t+s*e.dz*e.half,e.z+e.dz*t-s*e.dx*e.half]))
     }
   }
   for(const e of edges){
     repairs+=e.repairs.length
     for(const corner of e.corners){
       corners++
       for(const t of [0,1])if(!contacts.has(key(corner.at(t))))misses++
     }
   }
   const front=tileAt(0,0,size),materials=streetMaterials()
   const count=near=>{
     let triangles=0
     for(const o of streetDetail(front,materials,()=>true,near)){
       const geom=o.geometry
       const pos=geom.getAttribute('position'),uv=geom.getAttribute('uv')
       if(!pos.array.every(Number.isFinite))throw Error('Invalid street geometry')
       if(o.material.map&&(!uv||uv.count!==pos.count||!uv.array.every(Number.isFinite)))throw Error('Invalid UVs')
       triangles+=geom.index.count/3
       geom.dispose()
     }
     return triangles
   }
   const near=count(true),far=count(false)
   materials.dispose()
   return {maxError,maxSeam,centers,nodes,empty,corners,misses,repairs,near,far}
 })
 assert.ok(stats.maxError<.0001&&stats.maxSeam<.0001)
 console.log('DEM deviations in metres and road samples',stats)
 assert.ok(stats.centers>stats.nodes&&stats.nodes>0)
 assert.equal(stats.empty,0)
 assert.ok(stats.corners>0&&stats.repairs>0)
 assert.equal(stats.misses,0)
 assert.ok(stats.near>stats.far&&stats.far>0)
 for(const [name,options] of [
   ['village',{hour:16,weather:'clear',season:'spring'}],
   ['crossing',{hour:11,weather:'clear',season:'spring',position:{x:5.59,z:134.01,a:-1.724},h:1.52}],
   ['approach',{hour:10,weather:'clear',season:'spring',position:{x:-415,z:-320,a:-1.9894},h:1.65}],
   ['night',{hour:21,weather:'clear',season:'summer'}],
   ['rain',{hour:11,weather:'rain',season:'winter'}],
   ['dirt',{type:'dirt',hour:12,weather:'clear',season:'summer',h:3}],
   ['gravel',{type:'gravel',hour:7,weather:'clear',season:'autumn',h:3}],
   ['plain',{hour:9,weather:'clear',season:'winter',position:{x:50,z:-730,a:1.7},h:35}],
   ['mist',{hour:8,weather:'fog',season:'spring',position:{x:-700,z:-1910,a:0},graphics:0}],
   ['return',{hour:6.5,weather:'clear',season:'spring',graphics:2}]
 ]){
   const info=await page.evaluate(options=>window.shot(options),options)
   console.log(name,JSON.stringify(info))
   if(errors.length)throw Error(errors.join(' '))
   assert.ok(info.tiles>5&&info.tiles<110)
   assert.ok(info.roadTextureBytes<65*1024**2)
   assert.ok(info.triangles>1000)
   await page.screenshot({path:'tools/earth-'+name+'.jpg',quality:93})
 }
 const last=await page.evaluate(()=>window.release())
 console.log('After releasing ground',last)
 assert.equal(last.children,0)
 assert.deepEqual(last.afterFirst,last.afterSecond)
 assert.ok(last.afterRenderer.textures===0)
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
