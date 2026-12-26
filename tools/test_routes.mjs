// Check connectivity using the same venue and terrain definitions as the game.
import {createServer} from 'vite'
import {navigation} from '../navigation.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const load=name=>JSON.parse(readFileSync(new URL('../assets/map/'+name+'.json',import.meta.url)))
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
