import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

const server=await createServer({cacheDir:'.local-tools/window-vite',configFile:false,
 server:{host:'127.0.0.1',port:4358,hmr:false,watch:null},optimizeDeps:{entries:['shopWindows.js','earth.js','habitat.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1024,height:520}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
 await page.route('**/shops-lab',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'shops-lab')
 const count=await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {createEarth}=await import('/earth.js')
   const {createHabitat}=await import('/habitat.js')
   const {loadGeo,height,crop}=await import('/geo.js')
   const {createNetwork}=await import('/wayfinding.js')
   const {createShops}=await import('/shopWindows.js')
   const geo=await loadGeo(),scene=new T.Scene(),cam=new T.PerspectiveCamera(42,innerWidth/innerHeight,.045,1300)
   const net=createNetwork(geo),options={hour:9,season:'spring',graphics:1,weather:'clear'}
   const habitat=createHabitat(scene,geo,height,crop),earth=createEarth(scene,options)
   const shops=createShops(scene,geo,height,habitat,net)
   const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true})
   renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement)
   window.viewShop=async(i,hour,angle=0)=>{
     options.hour=hour
     const q=shops.places[i]
     const {x,z,nx,nz,width}=q
     const d=Math.min(width*.94+1,net.project(x,z).distance+2.6)
     cam.position.set(x+(nx*Math.cos(angle)+nz*Math.sin(angle))*d,height(x,z)+q.sill+1.85,
       z+(nz*Math.cos(angle)-nx*Math.sin(angle))*d)
     cam.lookAt(x,height(x,z)+q.sill+1.73,z)
     for(let j=0;j<3;j++){
       habitat.update(x,z,0,1,'spring',.02,1)
       earth.update(cam,q,.02,options);shops.update(q,options)
       renderer.render(scene,cam);await new Promise(r=>requestAnimationFrame(r))
     }
   }
   window.clearShops=()=>{shops.dispose();habitat.dispose();earth.dispose();renderer.dispose();return renderer.info.memory}
   return new Set(shops.places.map(q=>q.id)).size
 })
 assert.equal(count,8)
 for(const [i,hour,angle=0] of [[0,9],[1,10],[2,12],[3,16],[4,11],[5,10],[6,12],[7,10],
   [0,21],[7,21],[5,21,.73],[6,10,-.86]]){
   await page.evaluate(([i,hour,a])=>window.viewShop(i,hour,a),[i,hour,angle])
   await page.screenshot({path:'tools/frontage-'+i+(hour>20?'-night':'')+(angle?'-side':'')+'.jpg',quality:93})
 }
 assert.deepEqual(await page.evaluate(()=>window.clearShops()),{geometries:0,textures:0})
 assert.deepEqual(errors,[])
 console.log('Eight local storefronts, day, night and resource release passed')
}finally{await browser.close();await server.close()}
