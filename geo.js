import {sampleGrid} from './data.js'
import {trailRelief} from './roadSurface.js'
import {loadHouses} from './buildingKit.js'
import {integrateStreetData} from './villageRoads.js'
import {track} from './worldLoad.js'
import {applyFilm} from './filmFacades.js'
import {completeVillage} from './villagePlan.js'
import routing from './assets/geodata/routes.json'
import districtURL from './assets/geodata/world.json?url'
import cropsURL from './assets/geodata/vegetation.json?url'
import horizonURL from './assets/geodata/horizon.json?url'

// Load the two read-only layers only when requested. The portable build
// resolves these URLs to embedded data. No third-party service is contacted.
export let geo
let fields,pending,relief
async function get(url){
 const response=await fetch(url)
 if(!response.ok)throw Error('Local map layer '+response.status)
 return response.json()
}
export function loadGeo(){
 return pending??=Promise.all([track('map',3,get(districtURL)),track('crops',5,get(cropsURL)),track('ridges',1,get(horizonURL)),track('houses',14,loadHouses())]).then(([g,f,h])=>{
   if(!g.roads.length||g.grid.values.length!==g.grid.width*g.grid.depth||f.width*f.depth!==f.spring.length)throw Error('Invalid map')
   geo=completeVillage(applyFilm(integrateStreetData(g,routing)))
   relief=trailRelief(g)
   geo.horizon=h
   fields=f
   return geo
 }).catch(error=>{pending=null;throw error})
}
export function height(x,z){return sampleGrid(geo.grid,x,z)+relief(x,z)}
export function crop(x,z){
 const {x0,z0,step,width,depth,spring,late,brightness}=fields
 const i=Math.round((x-x0)/step),j=Math.round((z-z0)/step)
 const n=i<0||j<0||i>=width||j>=depth?-1:j*width+i
 return {spring:spring[n]==null?null:Math.max(0,spring[n]),late:late[n]==null?null:Math.max(0,late[n]),brightness:brightness[n]??null}
}
