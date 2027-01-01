// Inspect the same full-detail assemblies used on the road, not the light
// meshes used by opponents. Run from the repository root. No player data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {bikes} from '../data.js'
import {bikeSpec} from '../equipment.js'

const sources={
  'Yamaha R3':['r3.glb','Yamaha YZF-R3'],
  'Yamaha R1M':['r1m.glb','Yamaha YZF-R1M'],
  'Yamaha YZ450F':['yz450.glb','Yamaha YZ450F']
}
// Save v5 stores array indices, so a name change or reorder needs review.
const names=bikes.map(b=>b.name)
assert.equal(new Set(names).size,150)
assert.equal(createHash('sha256').update(JSON.stringify(names)).digest('hex'),
  '1581e93f444d0233e188b346b4f79846fc790ef2fd7db777a2c5d0e2cc3f6afe',
  'Catalog identity changed. Review ownership migration against V6 before updating this check.')

const server=await createServer({configFile:false,cacheDir:'.local-tools/moto-audit-vite',
  logLevel:'error',server:{host:'127.0.0.1',hmr:false,watch:null},optimizeDeps:{entries:['world.js']}})
let browser
try{
  await server.listen()
  const origin=server.resolvedUrls.local[0]
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage()
  await page.route('**/*',route=>{
    const url=route.request().url()
    if(url===origin+'audit')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Geometry audit</title>'})
    return url.startsWith(origin)?route.continue():route.abort()
  })
  await page.goto(origin+'audit')
  const records=await page.evaluate(async()=>{
    const {bike}=await import('/world.js')
    const {bikes}=await import('/data.js')
    const {prepareBikes,frameName}=await import('/superbike.js')
    await prepareBikes()
    const rows=[]
    for(const [id,b] of bikes.entries()){
      const {g,rig,rider,wheels}=bike(id,b.color)
      if(!rig||!rider||wheels.length!==2||!rig.links.some(l=>l.front)||!rig.links.some(l=>l.rear)){
        throw Error('Missing rider, axle or suspension '+b.name)
      }
      rider.visible=false
      g.updateMatrixWorld(true)
      // Compare the actual rest mesh, including local placement, excluding
      // paint, decals, normals, rider and invisible effects. Preserve ordering
      // and array boundaries. A different signature need not be a new frame.
      const parts=[]
      let triangles=0
      g.traverseVisible(mesh=>{
        if(!mesh.isMesh)return
        const {attributes,index}=mesh.geometry
        const xyz=attributes.position.array
        if(!xyz.every(Number.isFinite))throw Error('Invalid positions '+b.name)
        triangles+=(index?.count??attributes.position.count)/3
        parts.push(new Uint32Array([xyz.length,index?.array.byteLength??0]),
          new Float64Array(mesh.matrixWorld.elements),xyz)
        if(index)parts.push(index.array)
      })
      const bytes=await new Blob(parts).arrayBuffer()
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
      const geometry=Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')
      rows.push({id,name:b.name,frame:frameName(id),geometry,triangles,meshMm:Math.round(rig.base*1000)})
      const materials=new Set()
      g.traverse(o=>{
        if(!o.isMesh)return
        o.geometry.dispose()
        materials.add(o.material)
      })
      for(const mat of materials)mat.dispose()
    }
    return rows
  })
  assert.deepEqual(records.map(r=>r.name),names)
  const groups=Object.groupBy(records,r=>r.geometry)
  const catalog=records.map(({id,name,frame,geometry,triangles,meshMm})=>{
    const b=bikes[id],spec=bikeSpec(b,id)
    assert.ok(triangles>0&&meshMm>0&&spec.wheelbase>0&&spec.top>0,name)
    if(frame)assert.ok(sources[frame],'Unknown source '+frame)
    const [file,source]=sources[frame]||[]
    const physicsMm=Math.round(spec.wheelbase*1000)
    return {id,name,brand:b.brand,type:b.type,
      kind:!frame?'procedural':name===source?'source':'stand-in',
      base:file||'boulevard.js',geometryGroup:groups[geometry][0].id,
      triangles,meshMm,physicsMm,deltaMm:meshMm-physicsMm}
  })
  const tally=key=>Object.fromEntries(Object.entries(Object.groupBy(catalog,r=>r[key])).map(([k,v])=>[k,v.length]))
  const summary={entries:catalog.length,brands:tally('brand'),sources:tally('base'),kinds:tally('kind'),
    geometryGroups:Object.keys(groups).length,
    identicalGroups:Object.values(groups).filter(g=>g.length>1).length,
    uniqueMeshes:Object.values(groups).filter(g=>g.length===1).length,
    wheelbaseDifference:catalog.filter(r=>r.deltaMm!==0).length,
    maxAbsDeltaMm:Math.max(...catalog.map(r=>Math.abs(r.deltaMm)))}
  if(process.argv.includes('--json'))console.log(JSON.stringify({summary,catalog},null,2))
  else{
    console.log(summary)
    console.table(catalog.map(({id,name,kind,base,geometryGroup,deltaMm})=>({id,name,kind,base,geometryGroup,deltaMm})))
  }
}finally{
  await browser?.close()
  await server.close()
}
