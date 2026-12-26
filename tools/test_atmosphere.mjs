import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Exercise the actual renderer (including shader compilation and disposal).
// Positions are staged at a fixed station to compare time/lighting states.
const server=await createServer({cacheDir:'.local-tools/clouds-vite',configFile:false,
  optimizeDeps:{entries:['raceView.js']},server:{host:'127.0.0.1',port:4239,hmr:false}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1024,height:576}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1400));errors.push(m.text().slice(0,200))}})
  await page.route('**/race-lab',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
  await page.goto(server.resolvedUrls.local[0]+'race-lab',{waitUntil:'networkidle'})
  await page.evaluate(async()=>{
    const {startRun,stepRun,replayAt}=await import('/competition.js')
    const {createRaceView}=await import('/raceView.js')
    const {graphics}=await import('/graphics.js')
    const {prepareBikes}=await import('/superbike.js')
    const {circuit}=await import('/circuits.js')
    await prepareBikes()
    const renderer=graphics(),render=renderer.render.bind(renderer)
    let scene,run,view,save
    renderer.render=(s,c)=>{if(s.fog)scene=s;render(s,c)}
    window.release=()=>{view?.dispose()}
    window.highlight=()=>{
      for(let i=0;i<1500&&!run.done;i++)stepRun(run,{gas:1,brake:0,turn:0})
      const live=run.racers.every((r,i)=>{
        const frame=replayAt(run,run.time,i)
        return frame&&Math.hypot(frame.x-r.x,frame.z-r.z)<1.6
      })
      run.watchMoment=true
      const time=run.moment.center
      const bodies=run.racers.map((_,i)=>replayAt(run,time,i))
      view.draw(0,1/60,time)
      return live&&bodies.every(r=>Number.isFinite(r.x+r.y+r.z+r.lean+r.rearSpin))&&
        new Set(bodies.map(r=>r.x+','+r.z)).size===run.racers.length
    }
    window.build=([id,weather,mode,low=false])=>{
      save={id:0,colors:{},wheels:{},helmet:0,suit:4,graphics:low?0:2,quality:low?.65:1.25,camera:0}
      const players=mode==='friends'?[0,11,26,42,6,12,21,44]:undefined
      run=startRun(circuit(id),{id:0,mode,laps:1,difficulty:0,assist:true,weather,players},save)
      view=createRaceView(run,save)
      run.wait=0
      run.proximity=1
    }
    window.sample=([t,s=0,reduced=false])=>{
      save.reduceMotion=reduced
      run.time=t
      run.racers.forEach((r,i)=>{
        const at=s+(i?Math.floor((i+1)/2)*4.6:0)
        Object.assign(r,run.track.at(at,r.offset),{s:at,v:22,brake:true,distance:at,frontSpin:at,rearSpin:at})
      })
      view.draw(1,1/60)
      let lens=false,particles=0,marks=0
      scene.traverse(o=>{
        if(o.isPoints&&o.renderOrder===100)lens=o.visible
        if(o.isMesh&&o.geometry.isInstancedBufferGeometry)particles=o.geometry.instanceCount
      if(o.isInstancedMesh&&[156,500].includes(o.instanceMatrix.count)&&!o.frustumCulled)marks=o.count
      })
      return {brightness:scene.environmentIntensity,lens,particles,marks,calls:renderer.info.render.calls}
    }
  })
  const build=async(...args)=>page.evaluate(args=>{window.release();window.build(args)},args)
  const frame=(...args)=>page.evaluate(args=>window.sample(args),args)
  const shot=async name=>page.screenshot({path:'tools/sky-'+name+'.jpg',quality:91})
  await build(0,'cycle','time')
  const morning=await frame(.9,26);await shot('morning')
  const noon=await frame(12);await shot('day')
  const evening=await frame(25);await shot('evening')
  const night=await frame(36);await shot('night')
  console.log({morning,noon,evening,night})
  assert.ok(noon.brightness>morning.brightness&&morning.brightness>night.brightness)
  assert.ok(noon.brightness>evening.brightness&&evening.brightness>night.brightness)
  for(const [track,weather,mode,low] of [[1,'rain','time'],[4,'rain','chase'],[3,'rain','friends',true],[2,'clear','stunt'],[5,'snow','time']]){
    await build(track,weather,mode,low)
    let info
    for(let k=0;k<60;k++)info=await frame(2+k*.02,k*.44)
    console.log(track,weather,mode,info)
    assert.equal(info.lens,weather==='rain')
    assert.ok(info.particles>0&&info.calls<270)
    assert.ok(info.marks>0)
    await shot(mode+'-'+track)
    assert.equal((await frame(3.2,26.4,true)).lens,false)
    const replay=await frame(.1)
    assert.equal(replay.particles,0)
    assert.equal(replay.marks,0)
  }
  for(const mode of ['quick','chase']){
    await build(0,'cycle',mode)
    assert.ok(await page.evaluate(()=>window.highlight()))
    await shot('replay-'+mode)
  }
  await page.evaluate(()=>window.release())
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
