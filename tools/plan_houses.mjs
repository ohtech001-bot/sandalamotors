// Prepare the Blender survey directly from the production street and height calculations.
import {writeFileSync,mkdirSync} from 'node:fs'
import {Group} from 'three'
import geo from '../assets/geodata/world.json' with {type:'json'}
import routing from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'
import {sampleGrid} from '../data.js'
import {trailRelief} from '../roadSurface.js'
import {neighborhood} from '../habitatIndex.js'
import {createNetwork} from '../wayfinding.js'
import {shopPlans} from '../shopSites.js'
import {districts} from '../architecture.js'

integrateStreetData(geo,routing)
const index=neighborhood(geo),relief=trailRelief(geo)
const height=(x,z)=>sampleGrid(geo.grid,x,z)+relief(x,z)
const shopFronts=new Map(shopPlans(geo,index,createNetwork(geo)).map(s=>[s.building,s]))
const houses=[]
districts(new Group(),index.buildings.filter(b=>!b.fieldRoof&&!b.kind.includes('greenhouse')),true,
 {index,height,shopFronts,record:house=>houses.push(house)})
mkdirSync('.local-tools',{recursive:true})
writeFileSync('.local-tools/house-survey.json',JSON.stringify(houses))
console.log(houses.length,'buildings for Blender')
