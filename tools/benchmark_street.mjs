// node tools/benchmark_street.mjs [output-dir] [source-dir]
// Use a clean source checkout for the reference run. Test hooks are installed
// on this private Vite server only. All poses use fixed local metres so moving
// a shop never silently changes the camera used to judge it.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'

const [out='.local-tools/v7-after',source='.']=process.argv.slice(2)
const scenes=[
  ['entrance'],
  ['junction-1',-191,-220,-157.28,-205.09],
  ['junction-2',-113,-139,-104.61,-111.69],
  ['cafe',-104,-112,-85,-113],
  ['deli',-228,186.6,-228,176.6]
]
await mkdir(out,{recursive:true})
const server=await createServer({root:resolve(source),configFile:false,cacheDir:resolve('.local-tools/v7-probe-vite'),
  server:{host:'127.0.0.1',port:4267,hmr:false,watch:null,fs:{allow:[process.cwd(),resolve(source)]}},
  plugins:[{
    name:'street-benchmark',
    transform(code,id){
      if(id.endsWith('/main.js'))return code+'\nwindow.readDistrict=()=>district'
      if(id.endsWith('/expedition.js')){
        const signature='export function stepExplore('
        assert.ok(code.includes(signature))
        return code.replace(signature,'function step(')+`
          export function stepExplore(state,input,spec,dt){
            const t=performance.now()
            const result=step(state,input,spec,dt)
            window.stepMs+=performance.now()-t
            return result
          }`
      }
    }
  }]})

const round=x=>Math.round(x*100)/100
// Count the content bytes requested by immutable texture allocations only.
// This value excludes renderbuffers, mutable textures and driver overhead.
function textureProbe(){
  const gl=WebGL2RenderingContext.prototype,bytes=new WeakMap()
  const formats=new Map([
    [gl.R8,1],[gl.RG8,2],[gl.RGB8,3],[gl.SRGB8,3],[gl.RGBA8,4],[gl.SRGB8_ALPHA8,4],
    [gl.R16F,2],[gl.RG16F,4],[gl.RGBA16F,8],[gl.R32F,4],[gl.RGBA32F,16],
    [gl.DEPTH_COMPONENT16,2],[gl.DEPTH_COMPONENT24,3],[gl.DEPTH_COMPONENT32F,4],[gl.DEPTH24_STENCIL8,4]
  ])
  const binding=new Map([[gl.TEXTURE_2D,gl.TEXTURE_BINDING_2D],[gl.TEXTURE_CUBE_MAP,gl.TEXTURE_BINDING_CUBE_MAP],
    [gl.TEXTURE_2D_ARRAY,gl.TEXTURE_BINDING_2D_ARRAY],[gl.TEXTURE_3D,gl.TEXTURE_BINDING_3D]])
  const probe=window.storageProbe={live:0,unclassified:0}
  for(const method of ['texStorage2D','texStorage3D']){
    const original=gl[method]
    gl[method]=function(...args){
      original.apply(this,args)
      const [target,levels,format,w,h,d=1]=args
      const texture=this.getParameter(binding.get(target))
      if(!texture||!formats.has(format)){probe.unclassified++;return}
      let pixels=0
      for(let l=0;l<levels;l++)pixels+=Math.max(1,w>>l)*Math.max(1,h>>l)*(target===gl.TEXTURE_3D?Math.max(1,d>>l):d)
      const size=pixels*formats.get(format)*(target===gl.TEXTURE_CUBE_MAP?6:1)
      probe.live+=size-(bytes.get(texture)||0)
      bytes.set(texture,size)
    }
  }
  const dispose=gl.deleteTexture
  gl.deleteTexture=function(texture){
    probe.live-=bytes.get(texture)||0
    bytes.delete(texture)
    return dispose.call(this,texture)
  }
}

function summarize(frames){
  const intervals=frames.slice(1).map((f,i)=>f.start-frames[i].start).sort((a,b)=>a-b)
  const elapsedMs=frames.at(-1).start-frames[0].start
  const mean=key=>round(frames.reduce((a,f)=>a+f[key],0)/frames.length)
  const gpu=frames.map(f=>f.gpu).filter(t=>t>0).sort((a,b)=>a-b)
  const percentile=q=>round(intervals[Math.ceil(intervals.length*q)-1])
  return {frames:frames.length,elapsedMs:round(elapsedMs),submittedFPS:round(intervals.length*1000/elapsedMs),
    medianMs:percentile(.5),p95Ms:percentile(.95),callsPerFrame:mean('calls'),trianglesPerFrame:mean('triangles'),
    stepExploreMsPerFrame:mean('step'),rideMsPerFrame:mean('ride'),textures:frames.at(-1).textures,
    geometries:frames.at(-1).geometries,heapMiB:round(frames.at(-1).heap/1048576),
    immutableTexturesMiB:round(frames.at(-1).storage/1048576),unknownFormats:frames.at(-1).unknown,
    gpuSamples:gpu.length,gpuMedianMs:gpu.length?round(gpu[Math.floor(gpu.length/2)]):null}
}

let browser
async function capture(touch){
  const profile=touch?'mobile-emulation':'desktop'
  const viewport=touch?{width:844,height:390}:{width:1280,height:720}
  const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1})
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const counters=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',c=>{if(c.type()==='error')console.error(c.text().slice(0,300))})
  page.setDefaultTimeout(60000)
  await page.addInitScript(textureProbe)
  await page.addInitScript(()=>{
    localStorage.sandala=JSON.stringify({cash:500,id:0,owned:[0],quality:1,graphics:1,adaptive:false,
      simulation:true,autoGas:false,assist:true,volume:0,
      district:{liveSettings:true,clock:'13',weather:'clear',season:'spring',adhan:false}})
    window.stepMs=0
    performance.setResourceTimingBufferSize(5000)
  })
  await page.goto(server.resolvedUrls.local[0])
  const explore=page.locator('body:not(.loading) [data-a=explore]').first()
  await explore.waitFor()
  const menuMs=round(await page.evaluate(()=>performance.now()))
  await explore.click()
  await page.waitForFunction(()=>window.readDistrict?.()?.state)
  const device=await page.evaluate(async()=>{
    const readyMs=performance.now()
    const {graphics}=await import('/graphics.js')
    const renderer=graphics(),gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
    const d=window.readDistrict(),ride=d.ride
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    let pending,owner
    // Three normally resets counters for each pass. Reset once at frame start
    // so that reflections, shadows and post-processing all enter the totals.
    const info=renderer.info
    info.autoReset=false
    d.ride=(dt,keys)=>{
      if(pending&&gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)){
        if(!gl.getParameter(timer.GPU_DISJOINT_EXT)&&owner===window.sample)owner.gpuMs=gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(pending);pending=owner=null
      }
      const f=window.sample
      const query=timer&&f&&!pending&&f.frames.length%16===0
      if(query){owner=f;pending=gl.createQuery();gl.beginQuery(timer.TIME_ELAPSED_EXT,pending)}
      info.reset();window.stepMs=0
      const start=performance.now()
      ride(dt,keys)
      if(query)gl.endQuery(timer.TIME_ELAPSED_EXT)
      if(!f)return
      const {calls,triangles}=info.render
      f.frames.push({start,calls,triangles,step:window.stepMs,ride:performance.now()-start,
        storage:window.storageProbe.live,unknown:window.storageProbe.unclassified,gpu:f.gpuMs,
        heap:performance.memory.usedJSHeapSize,...info.memory})
      f.gpuMs=null
      if(start-f.frames[0].start>=2000&&f.frames.length>=25){
        window.sample=null;f.done(f.frames)
      }
    }
    const settings=JSON.parse(localStorage.sandala)
    const {weather,season,clock}=settings.district
    return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unavailable',
      scenario:{weather,season,clock,simulation:settings.simulation,tier:settings.graphics,
        quality:settings.quality,adaptive:settings.adaptive,bike:settings.id,stationary:true},
      canvas:[gl.drawingBufferWidth,gl.drawingBufferHeight],pixelRatio:devicePixelRatio,readyMs:Math.round(readyMs)}
  })
  console.log(profile,device)
  const report={profile,viewport,chrome:browser.version(),...device,menuMs,scenes:{}}
  for(const [name,...pose] of scenes){
    if(pose.length)await page.evaluate(([x,z,u,v])=>{
      window.readDistrict().state.command('jump',{id:'pin',stop:{x,z,a:Math.atan2(x-u,z-v),inLane:true}})
    },pose)
    await page.waitForTimeout(pose.length?1250:2800)
    const start=await counters()
    const frames=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Timed out waiting for 25 rendered frames')),60000)
      window.sample={frames:[],done:frames=>{clearTimeout(timer);resolve(frames)}}
    }))
    const end=await counters()
    const stats=summarize(frames)
    // Chromium renderer process CPU seconds per wall second, across all its
    // threads. Neither whole-system CPU load nor a GPU utilization percentage.
    stats.rendererCpuCores=round((end.ProcessTime-start.ProcessTime)/(end.Timestamp-start.Timestamp))
    assert.ok(stats.trianglesPerFrame>1000&&stats.callsPerFrame>0)
    const {x,z,a}=await page.evaluate(()=>{
      const {x,z,a}=window.readDistrict().state.p
      return {x,z,a}
    })
    if(pose.length)assert.ok(Math.hypot(x-pose[0],z-pose[1])<.05,'camera changed at '+name)
    report.scenes[name]={x,z,a,...stats}
    if(!pose.length)report.resourceBytes=await page.evaluate(()=>performance.getEntriesByType('resource')
      .reduce((sum,r)=>sum+r.encodedBodySize,0))
    console.log(profile,name,stats)
    await page.screenshot({path:join(out,profile+'-'+name+'.png')})
    await writeFile(join(out,profile+'.json'),JSON.stringify(report,null,2)+'\n')
  }
  assert.deepEqual(errors,[])
  await page.close()
}
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']})
  await capture(false)
  await capture(true)
}finally{await browser?.close();await server.close()}
