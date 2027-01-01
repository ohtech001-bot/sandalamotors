import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import world from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import seen from '../assets/geodata/filmFacades.json' with {type:'json'}
import layout from '../assets/masonry/layout.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'
import {applyFilm,filmHouses,filmLook,fitFloors,settle} from '../filmFacades.js'
import {residence} from '../residential.js'
import {matchFilm} from './match_film.mjs'

const surveyed=integrateStreetData(structuredClone(world),routes)
test('The stored list is what the film notes produce on the current map',()=>{
  const {result,missed}=matchFilm(world,routes)
  assert.deepEqual(result,seen)
  assert.ok(filmHouses>100,'only '+filmHouses)
  assert.ok(missed.length<8,missed.join())
})
test('Filmed floor counts change heights only, never a footprint',()=>{
  const g=applyFilm(structuredClone(surveyed)),before=new Map(surveyed.buildings.map(b=>[b.id,b]))
  let changed=0
  for(const b of g.buildings){
    const old=before.get(b.id),look=filmLook(b.id)
    assert.deepEqual(b.points,old.points)
    if(!look){assert.equal(b.height,old.height);continue}
    assert.equal(b.levels,look.floors)
    const step=(b.height-Math.min(b.height*.08,.46))/b.levels
    assert.ok(step>2.9&&step<3.6,'storey of '+step)
    changed++
  }
  assert.equal(changed,filmHouses)
})
test('Window layouts grow and shrink by whole floors and keep their entrance',()=>{
  assert.equal(fitFloors('ABCDEF',3,3),'ABCDEFDEF')
  assert.equal(fitFloors('ABCDEF',3,1),'ABC')
  assert.equal(fitFloors('ABCDEF',3,2),'ABCDEF')
  assert.equal(fitFloors(undefined,3,2),undefined)
  for(const [id,sides] of Object.entries(layout.houses))if(filmLook(id)){
    const first=Object.values(sides)[0]
    assert.ok(first.length)
  }
})
test('Stone stays stone and render stays render after the tint is settled',()=>{
  for(const [id,[finish]] of Object.entries(seen)){
    const look=residence(id),color=new T.Color(look.paint).multiplyScalar(1.19-.15*look.age),original=color.clone()
    settle(color,look.courses)
    const grain=Math.fround(color.g)*31.71%1
    assert.equal(grain>.34,look.courses,finish)
    assert.ok(Math.abs(color.g/original.g-1)<.06,finish+' shifted')
  }
})
