import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import geo from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {planHomePlots} from '../homePlots.js'
import {createNetwork} from '../wayfinding.js'
import {shopPlans} from '../shopSites.js'
import {itinerary} from '../expedition.js'
import {sampleGrid} from '../data.js'
import {videoHouses} from '../videoHouses.js'
import {recordedSites} from '../recordedSites.js'
import {neighborhoodStops} from '../streetStops.js'

const g=integrateStreetData(structuredClone(geo),meta)
const net=createNetwork(g),scene=new T.Scene()
const height=(x,z)=>sampleGrid(g.grid,x,z)
const h=neighborhood(g),plots=planHomePlots(g,h)
const habitat={...h,blocked:(x,z,r)=>h.blocked(x,z,r)||plots.blocked(x,z,r),reservePlanting:plots.reserveShops}
const route=itinerary(g,net,height,(x,z,r)=>habitat.blocked(x,z,r)||h.sanctuary(x,z,r))
const fronts=neighborhoodStops(g,habitat,net,route).map(p=>p.decor)
fronts.push(...shopPlans(g,habitat,net))
const sites=recordedSites(net)
const houses=videoHouses(scene,g,net,habitat,height,sites,fronts)
const groups=scene.children[0].children

test('All house frames receive a facade or garden feature on the observed side',()=>{
  for(const s of sites.filter(s=>['arch','garage','gate','tube','scaffold','villa'].includes(s.kind))){
    const matches=groups.filter(o=>o.userData.second===s.second)
    assert.ok(matches.length,'missing site '+s.second)
    for(const group of matches){
      const dx=group.position.x-s.x,dz=group.position.z-s.z
      assert.ok(s.side*(dz*Math.sin(s.yaw)-dx*Math.cos(s.yaw))>0,'opposite site '+s.second)
      assert.ok(Math.hypot(dx,dz)<34,'far site '+s.second)
      assert.ok(group.children.every(m=>m.isInstancedMesh))
    }
  }
  const mosque=g.landmarks.find(s=>s.kind==='mosque')
  assert.equal(groups.filter(o=>o.userData.building===mosque.id).length,3)
})

test('Neither the visible trim nor the persistent colliders intrude onto mapped roads',()=>{
  const matrix=new T.Matrix4(),v=new T.Vector3()
  scene.updateMatrixWorld()
  for(const g of groups)for(const mesh of g.children){
    mesh.geometry.computeBoundingBox()
    const {min,max}=mesh.geometry.boundingBox
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      matrix.premultiply(mesh.matrixWorld)
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
        v.set(x,y,z).applyMatrix4(matrix)
        assert.ok(h.clearance(v.x,v.z)>.06,'overhang at '+g.userData.second)
      }
    }
  }
  for(const {a,dx,dz,length,r,road} of net.segments){
    if(road.surface!=='asphalt')continue
    for(let t=0;t<length;t+=.5){
      assert.ok(!houses.blocked(a.x+dx*t/length,a.z+dz*t/length,r),road.id)
    }
  }
  for(const f of fronts)assert.ok(!houses.blocked(f.x,f.z,.5))
})

test('Occluded street props still collide and release their resources on exit',()=>{
  houses.update(1100,1100)
  assert.ok(groups.every(o=>!o.visible))
  const carport=groups.find(g=>g.userData.second===800)
  const car=carport.children.find(m=>m.material.vertexColors)
  const matrix=new T.Matrix4()
  car.getMatrixAt(0,matrix)
  const p=new T.Vector3().setFromMatrixPosition(matrix.premultiply(car.matrixWorld))
  assert.equal(houses.obstacle(p.x,p.z),'car')
  houses.update(p.x,p.z)
  assert.ok(carport.visible)
  houses.dispose()
  assert.equal(scene.children.length,0)
  assert.ok(!houses.blocked(p.x,p.z))
})
