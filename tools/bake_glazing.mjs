// Photograph just the game's public exterior scene to create a reflection probe.
// No camera capture, screenshot of a third-party map or live cubemap is needed.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
const server=await createServer({configFile:false,cacheDir:'.local-tools/facade-probe',
 server:{host:'127.0.0.1',port:4376,hmr:false,watch:null},optimizeDeps:{entries:['habitat.js','earth.js','geo.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 await page.route('**/probe',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'probe')
 const url=await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {loadGeo,height,crop}=await import('/geo.js')
   const {createEarth}=await import('/earth.js')
   const {createHabitat}=await import('/habitat.js')
   const geo=await loadGeo()
   const options={hour:11.85,season:'spring',graphics:2,weather:'clear',reduceMotion:true}
   const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
   renderer.setSize(1536,768)
   const earth=createEarth(scene,options),habitat=createHabitat(scene,geo,height,crop)
   const target=new T.WebGLCubeRenderTarget(512,{colorSpace:T.SRGBColorSpace})
   const cube=new T.CubeCamera(.15,2000,target)
   const x=-182,z=-127.4
   cube.position.set(x,height(x,z)+4,z)
   for(let i=0;i<3||habitat.stats().pending;i++){
     habitat.update(x,z,0,2)
     earth.update(cube,{x,z,a:0},.015,options)
     await new Promise(r=>requestAnimationFrame(r))
   }
   await new Promise(r=>setTimeout(r,350))
   cube.update(renderer,scene)
   const sphere=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
   const material=new T.ShaderMaterial({uniforms:{probe:{value:target.texture}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform samplerCube probe;varying vec2 v;
    void main(){
      vec2 ab=(v-.5)*vec2(6.2831853,3.14159265);
      vec3 ray=vec3(cos(ab.y)*cos(ab.x),sin(ab.y),cos(ab.y)*sin(ab.x));
      gl_FragColor=textureCube(probe,ray);
      #include <colorspace_fragment>
    }`})
   const screen=new T.Mesh(new T.PlaneGeometry(2,2),material)
   screen.frustumCulled=false;sphere.add(screen);renderer.render(sphere,camera)
   const result=renderer.domElement.toDataURL('image/jpeg',.91)
   habitat.dispose();earth.dispose();target.dispose();material.dispose();renderer.dispose()
   return result
 })
 writeFileSync('assets/masonry/street.jpg',Buffer.from(url.split(',')[1],'base64'))
}finally{await browser.close();await server.close()}
