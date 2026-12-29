import {sampleGrid} from './data.js'
import districtURL from './assets/geodata/world.json?url'
import cropsURL from './assets/geodata/vegetation.json?url'
import horizonURL from './assets/geodata/horizon.json?url'
import entriesURL from './assets/geodata/entries.json?url'
import transitURL from './assets/geodata/stops.json?url'
import commerceURL from './assets/geodata/commerce.json?url'

// Load the read-only layers only when requested. The portable build
// resolves these URLs to embedded data. No third-party service is contacted.
export let geo
let fields,pending
async function get(url){
 const response=await fetch(url)
 if(!response.ok)throw Error('Local map layer '+response.status)
 return response.json()
}
export function loadGeo(){
 return pending??=Promise.all([districtURL,cropsURL,horizonURL,entriesURL,transitURL,commerceURL].map(get)).then(([g,f,h,e,s,c])=>{
   if([e,s,c].some(layer=>layer.version!==g.version)||!g.roads.length||g.grid.values.length!==g.grid.width*g.grid.depth||f.width*f.depth!==f.spring.length)throw Error('Invalid map')
   geo=g
   geo.horizon=h
   geo.entries=e
   geo.transit=s
   geo.commerce=c
   fields=f
   return geo
 }).catch(error=>{pending=null;throw error})
}
export function height(x,z){return sampleGrid(geo.grid,x,z)}
export function crop(x,z){
 const {x0,z0,step,width,depth,spring,late,brightness}=fields
 const i=Math.round((x-x0)/step),j=Math.round((z-z0)/step)
 const n=i<0||j<0||i>=width||j>=depth?-1:j*width+i
 return {spring:spring[n]==null?null:Math.max(0,spring[n]),late:late[n]==null?null:Math.max(0,late[n]),brightness:brightness[n]??null}
}
