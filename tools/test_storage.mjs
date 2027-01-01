import assert from 'node:assert/strict'
import { bikeSpec, fictional, styleWheels, upgradeRates } from '../equipment.js'
import { bikes } from '../data.js'
import { readSave, saveVersion, writeSave } from '../storage.js'
import { bike } from '../bike.js'

const defaults = {
  cash:500, id:0, owned:[0], items:[0,4], helmet:0, suit:4,
  colors:{}, levels:{}, meters:0, quality:1, fov:63, best:0, volume:.64, camera:0,
  lang:'ar', shake:.5, adaptive:true, sensitivity:1, career:{trophies:[]}
}
const entries = new Map()
const storage = {
  getItem(key){ return entries.get(key) ?? null },
  setItem(key, value){ entries.set(key,String(value)) }
}
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})

const fresh = readSave(defaults)
assert.equal(fresh.version, saveVersion)
assert.deepEqual(fresh.damage,{})
fresh.career.trophies.push(1)
fresh.items.push(7)
assert.deepEqual(readSave(defaults).career.trophies, [])
assert.deepEqual(defaults.items, [0,4])

const original = JSON.stringify({...defaults, owned:[0,129], id:129, cash:0, items:[0,4,3,6],
  helmet:3, suit:6, meters:332.274, best:46.1, quality:.65, season:'late',
  colors:{129:'#81aB42'}, levels:{129:4}, volume:0, lastVolume:.53})
entries.set('sandala',original)
const legacy = readSave(defaults)
assert.equal(legacy.id,129)
assert.equal(legacy.cash,0)
assert.equal(legacy.quality,.65)
assert.equal(legacy.graphics,0)
assert.equal(legacy.colors[129],'#81aB42')
assert.equal(legacy.levels[129],4)
assert.equal(legacy.suit,6)
assert.equal(legacy.volume,0)
assert.deepEqual(legacy.wheels,{})
assert.deepEqual(legacy.damage,{})
assert.equal(writeSave(legacy),true)
assert.equal(entries.get('sandala.legacy'),original)

const next = {...legacy, quality:1.65, shake:0, simulation:true, camera:3, lang:'en',
  adaptive:false, graphics:3, sensitivity:1.45, padScale:1.13, haptics:false, assist:true, reduceMotion:true,
  autoGas:true, tilt:true, engineVolume:.65, effectsVolume:.45, career:{trophies:[1,2],best:{1:32.14}},
  wheels:{129:'#df5521'}, brakes:{129:1}, tires:{129:2}, suspension:{129:5}, damage:{0:17,129:100}}
assert.equal(writeSave(next),true)
assert.deepEqual(readSave(defaults),next)
for(const invalid of ['{oops', '[]', 'null', '{}']){
  entries.set('sandala',invalid)
  assert.deepEqual(readSave(defaults),next)
  assert.equal(writeSave(next),true)
  assert.equal(entries.get('sandala.recovery'),invalid)
}

entries.set('sandala',JSON.stringify({
  id:99999, owned:[null,0,'5',5,-1,5,99999], items:[7,-1], helmet:7, suit:1, cash:-15, levels:{0:'5',5:7},
  brakes:{0:-1,5:5}, tires:{0:2.3}, suspension:{5:null}, colors:{0:'" onclick=',5:'#2255CC',8:'#ffffff'},
  wheels:{5:'#000'}, career:[], quality:8, camera:1.5, fov:-34, shake:35, volume:'x', adaptive:'false',
  sensitivity:99, padScale:500, lang:'<div>', unknown:true, damage:{0:-1,5:101,7:28}
}))
const bad = readSave(defaults)
assert.equal(bad.padScale,undefined)
assert.deepEqual(bad.owned,[0,5])
assert.deepEqual(bad.items,[0,4,7])
assert.deepEqual(bad.brakes,{5:5})
assert.deepEqual(bad.colors,{5:'#2255CC'})
assert.deepEqual(bad.damage,{})
for (const damage of [[71],{0:'50'},{0:23.4},null]) {
  entries.set('sandala',JSON.stringify({...defaults, damage}))
  assert.deepEqual(readSave(defaults).damage,{})
}
for(const key of ['levels','tires','suspension','wheels']) assert.deepEqual(bad[key],{})
for(const key of ['id','helmet','suit','cash','career','quality','camera','fov','shake','volume','adaptive','sensitivity','lang','unknown'])
  assert.deepEqual(bad[key],defaults[key],key)

const newer = JSON.stringify({...next,version:saveVersion+1})
entries.set('sandala',newer)
assert.equal(writeSave(next),false)
assert.equal(entries.get('sandala'),newer)
entries.set('sandala.backup',newer)
entries.set('sandala','{broken')
assert.equal(writeSave(next),false)
assert.equal(entries.get('sandala.backup'),newer)
Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){ throw new Error('storage blocked') }})
assert.equal(readSave(defaults).cash,500)
assert.equal(writeSave(next),false)

assert.deepEqual(fictional.filter(b=>!b.price).map(b=>b.unlock),[1,2,3,4])
assert.equal(new Set(fictional.map(b=>b.name)).size,fictional.length)
for(const [id,b] of [...new Set([...bikes,...fictional])].entries()){
  const stock = bikeSpec(b,id)
  const upgraded = bikeSpec(b,id,Object.fromEntries(Object.keys(upgradeRates).map(key=>[key,{[id]:5}])))
  for(const stat of ['top','accel','brake','handling','grip','suspension']) {
    assert.ok(upgraded[stat] > stock[stat], b.name+' '+stat)
  }
  if(b.profile)assert.equal(stock.top,b.profile[0])
  else assert.ok(b.stockKph>0&&Math.abs(stock.top*3.6-b.stockKph)<1e-6,b.name)
  assert.ok(upgraded.top<=stock.top*1.201&&upgraded.top-stock.top<=9.0001)
  assert.ok(stock.accel>0&&upgraded.accel<=17)
  assert.ok(stock.brake >= 16 && upgraded.brake <= 24)
  assert.ok(stock.mass > 0 && upgraded.mass === stock.mass)
  assert.equal(upgraded.electric,!!b.electric)
}
// Shim the 2D plate, chain and dash artwork. Wheel geometry and materials are real.
globalThis.document = {createElement:()=>({getContext:()=>({
  fillRect(){}, fillText(){}, strokeText(){}, beginPath(){}, moveTo(){}, lineTo(){}, fill(){},
  roundRect(){},stroke(){},arc(){},createLinearGradient(){return {addColorStop(){}}}
})})}
for(const type of ['كروزر','كلاسيكية','شوارع']){
  const id = bikes.findIndex(b=>b.type===type)
  const model = bike(id,'#AABBCC',0,4,{rider:false})
  for(const hex of ['#abcdef','#11bbff',null]){
    styleWheels(model,id,{wheels:{[id]:hex}})
    for(const wheel of model.wheels){
      const bands = wheel.children.filter(mesh=>mesh.material?.userData.rimBand || mesh.material?.userData.paint)
      assert.ok(bands.length > 0 && bands.length <= 2)
      for(const band of bands) {
        if(!hex && band.material.userData.rimBand) assert.equal(band.visible,false)
        else assert.equal('#'+band.material.color.getHexString(),hex || '#aabbcc')
      }
    }
  }
}
console.log('Storage, recovery, equipment and tuning checks passed.')
