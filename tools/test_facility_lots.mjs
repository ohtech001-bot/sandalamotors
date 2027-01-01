import test from 'node:test'
import assert from 'node:assert/strict'
import {integrateStreetData} from '../villageRoads.js'
import {completeVillage} from '../villagePlan.js'
import {facilityPlans} from '../facilities.js'
import {lots} from '../facilityLots.js'
import {createNetwork} from '../wayfinding.js'
import {neighborhood} from '../habitatIndex.js'
import {planHomePlots} from '../homePlots.js'
import {sampleGrid} from '../data.js'
import world from '../assets/geodata/world.json' with {type:'json'}
import routing from '../assets/geodata/routes.json' with {type:'json'}

test('Every service still has its building in the completed village',()=>{
 const geo=completeVillage(integrateStreetData(structuredClone(world),routing)),index=neighborhood(geo)
 const plots=planHomePlots(geo,index),habitat={...index,blocked:(x,z,r)=>index.blocked(x,z,r)||plots.blocked(x,z,r)}
 const plans=facilityPlans(geo,createNetwork(geo),(x,z)=>sampleGrid(geo.grid,x,z),habitat)
 assert.deepEqual(plans.map(p=>p.id),lots.map(l=>l[0]))
})
