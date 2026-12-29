// Developer tooling only. Never included in the Vite entry graph.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {isDeepStrictEqual} from 'node:util'
import {catalog,marketVersion} from '../catalog.js'
import {classes,carClass} from '../fleet.js'
import config from '../marketConfig.json' with {type:'json'}

const root=fileURLToPath(new URL('../',import.meta.url))
const configFile=path.join(root,'marketConfig.json')
const immutable=['key','kind','playable','currency']
const editable=['make','model','year','trim','category','price','url','specUrl','checked','confidence','status',
 'specs','classification','shape','asset','textures','physics','damage','sound','dealer','used','notes']
const names=[...immutable,...editable]
const registry=new Map(catalog.map(r=>[r.key,r]))
const specStrings=['configuration','transmission','drive','brakes','suspension','tires']
const specLimits={cc:30000,hp:5000,nm:10000,kg:40000,gears:24,fuelL:500,liters100:200,kwh:1000,rangeKm:5000,
 chargeKw:1000,topKmh:600,zero100:250,seats:100,cargoL:50000,rangeMinKm:5000,chargeHours:100,wheelbaseMm:10000,
 payloadKg:40000,acKw:1000,cylinders:32,kgWithoutFuel:40000,powerKw:4000,charge20To80Min:600,kgDry:40000}
const physicsLimits={top:180,accel:50,brake:50,handling:5,grip:5,looseGrip:5,wheelbase:10,mass:40000,suspension:5}
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
const range=(n,hi)=>Number.isFinite(n)&&n>0&&n<=hi
const clean=(s,n=180)=>typeof s==='string'&&s.length<=n&&s.trim().length>0&&!/[\p{Cc}<>"'\u0060\u202a-\u202e\u2066-\u2069]/u.test(s)
const inside=(p,base)=>p.startsWith(base+path.sep)
function requireValue(valid,reason){
 if(!valid)throw new Error(reason)
}
function only(obj,allowed,field){
 requireValue(record(obj)&&Object.keys(obj).every(k=>allowed.includes(k)),'Unexpected field or invalid '+field)
}
function source(url){
 if(!clean(url,2048)||/[\\\s]/.test(url))return false
 try{
   const u=new URL(url)
   return url.startsWith('https://')&&u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password
 }catch{return false}
}
function localAsset(file,pattern){
 requireValue(clean(file,350)&&/^assets\/[\w ./-]+$/.test(file)&&pattern.test(file),'Invalid asset name')
 const resolved=path.resolve(root,file)
 requireValue(inside(resolved,path.join(root,'assets'))&&!file.split('/').includes('..')&&
   fs.existsSync(resolved)&&inside(fs.realpathSync(resolved),fs.realpathSync(path.join(root,'assets')))&&
   fs.statSync(resolved).isFile()&&fs.statSync(resolved).size>0,'Missing or unsafe asset '+file)
 if(/\.glb$/i.test(file)){
   const header=Buffer.alloc(12),fd=fs.openSync(resolved,'r')
   try{fs.readSync(fd,header,0,12,0)}finally{fs.closeSync(fd)}
   requireValue(header.toString('ascii',0,4)==='glTF'&&header.readUInt32LE(4)===2&&
      header.readUInt32LE(8)===fs.statSync(resolved).size,'Invalid GLB header '+file)
 }
}

export function exportDocument(){
 return {schema:1,version:marketVersion,vehicles:catalog.map(row=>Object.fromEntries(
   names.map(key=>[key,structuredClone(row[key]??null)])))}
}
function validateRow(row,base){
 only(row,names,'vehicle')
 for(const k of names)requireValue(Object.hasOwn(row,k),'Missing '+k)
 for(const k of immutable)requireValue(row[k]===base[k],'Immutable '+k)
 for(const k of ['make','model','category','dealer'])requireValue(clean(row[k]),'Invalid '+k)
 for(const k of ['trim','notes'])requireValue(row[k]===null||clean(row[k],480),'Invalid '+k)
 requireValue(row.currency==='ILS','Currency must be ILS')
 requireValue(row.year===null||Number.isInteger(row.year)&&row.year>=1885&&row.year<=new Date().getFullYear()+2,'Invalid year')
 requireValue(['verified','historical','estimate','unknown'].includes(row.confidence),'Invalid confidence')
 requireValue(['listed','historical','discontinued','unknown'].includes(row.status),'Invalid availability')
 requireValue(['retail','reference','historical','legacy','fictional','discontinued','estimate'].includes(row.classification),'Invalid classification')
 for(const k of ['url','specUrl'])requireValue(row[k]===null||source(row[k]),'Unsafe '+k)
 if(row.checked!==null){
   requireValue(typeof row.checked==='string'&&/^\d{4}-\d\d-\d\d$/.test(row.checked)&&Number.isFinite(Date.parse(row.checked))&&
    new Date(row.checked).toISOString().slice(0,10)===row.checked,'Invalid verification date')
 }
 if(row.confidence==='unknown')requireValue(row.price===null,'Unknown price must be null')
 else requireValue(Number.isSafeInteger(row.price)&&range(row.price,100000000),'Invalid ILS price')
 if(['verified','historical'].includes(row.confidence))requireValue(row.url&&row.checked,'Missing price source or date')
 const retail=row.confidence==='verified'&&row.status==='listed'
 requireValue(row.classification!=='retail'||retail,'Retail requires a verified listed price')
 requireValue(typeof row.used==='boolean'&&(!row.used||retail),'Invalid used availability')

 only(row.specs,[...specStrings,...Object.keys(specLimits)],'specifications')
 for(const [k,v] of Object.entries(row.specs)){
   if(v===null)continue
   if(specStrings.includes(k))requireValue(clean(v),'Invalid '+k)
   else requireValue(range(v,specLimits[k])&&(!['gears','cylinders','seats'].includes(k)||Number.isInteger(v)),'Invalid '+k)
 }
 if(row.specs.rangeKm&&row.specs.rangeMinKm)requireValue(row.specs.rangeMinKm<=row.specs.rangeKm,'Inverted range')
 if(row.shape!==null){
   requireValue(row.playable&&typeof row.shape==='string'&&Object.hasOwn(classes,row.shape)&&row.kind!=='bike'&&
     carClass(row.shape)===(row.kind==='car'),'Unknown or incompatible shape')
 }else requireValue(!row.playable||row.kind==='bike','Missing shape')
 if(row.asset===null)requireValue(!row.playable,'Missing asset binding')
 else if(row.asset!==row.shape&&!(row.kind==='bike'&&row.playable&&row.asset==='motorcycle:'+row.key)){
   localAsset(row.asset,/\.glb$/i)
 }
 requireValue(Array.isArray(row.textures)&&row.textures.length<=32,'Invalid textures')
 for(const file of row.textures)localAsset(file,/\.(ktx2|png|webp|jpe?g)$/i)
 if(row.physics!==null){
   only(row.physics,[...Object.keys(physicsLimits),'electric','car'],'physics')
   for(const [k,limit] of Object.entries(physicsLimits))requireValue(range(row.physics[k],limit),'Invalid physics.'+k)
   requireValue(typeof row.physics.electric==='boolean'&&
     (row.physics.car===undefined?row.kind==='bike':row.physics.car===(row.kind==='car')),'Invalid propulsion flags')
 }else requireValue(!row.playable,'Missing physics profile')
 requireValue(row.sound===null?!row.playable:row.sound===0||range(row.sound,6),'Invalid sound pitch')
 only(row.damage,['scale'],'damage')
 requireValue(range(row.damage.scale,10),'Invalid damage scale')
}

export function validateDocument(doc){
 only(doc,['schema','version','vehicles'],'catalog')
 requireValue(doc.schema===1&&doc.version===marketVersion,'Stale or incompatible export, export again')
 requireValue(Array.isArray(doc.vehicles)&&doc.vehicles.length===catalog.length,'Full catalog required')
 const ids=new Set(),variants=new Map(),pending=[]
 for(const row of doc.vehicles){
   const key=row?.key,base=registry.get(key)
   requireValue(base&&!ids.has(key),'Unknown or duplicate vehicle key '+key)
   ids.add(key)
   try{validateRow(row,base)}catch(e){throw new Error(key+' / '+e.message,{cause:e})}
   const variant=JSON.stringify([row.make,row.model,row.trim,row.year].map(v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()))
   requireValue(!variants.has(variant),'Duplicate model variant '+key+' and '+variants.get(variant))
   variants.set(variant,key)
   if(!row.playable&&!row.asset)pending.push(key)
 }
 for(const key of Object.keys(config.overrides))requireValue(ids.has(key),'Orphan override '+key)
 for(const model of ['r3','r1m','yz450'])localAsset('assets/bikes/'+model+'.glb',/\.glb$/)
 return {vehicles:ids.size,missingModels:pending}
}

// Stage a validated sparse patch. Store no derived name, ID, depreciation,
// gear price or status from a previous catalog version in the config file.
export function importDocument(doc,file=configFile){
 validateDocument(doc)
 const current=read(file)
 requireValue(isDeepStrictEqual(current,config),'Config changed, export again')
 const overrides=structuredClone(current.overrides)
 let changes=0
 for(const row of doc.vehicles){
   const original=registry.get(row.key)
   for(const k of editable){
     if(isDeepStrictEqual(row[k],original[k]??null))continue
     overrides[row.key]??={}
     overrides[row.key][k]=row[k]
     changes++
   }
 }
 if(!changes)return {changes,version:current.version}
 const version=current.version.replace(/-(\d+)$/,(_,n)=>'-'+(Number(n)+1))
 requireValue(version!==current.version,'Expected version ending in -number')
 const staging=file+'.'+process.pid+'.tmp'
 fs.writeFileSync(staging,JSON.stringify({version,overrides},null,2)+'\n',{flag:'wx'})
 fs.renameSync(staging,file)
 return {changes,version}
}
function read(file){
 requireValue(fs.statSync(file).size<8*1024*1024,'Catalog file too large')
 return JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
   const [command='validate',file]=process.argv.slice(2)
   requireValue(!file||path.extname(file)==='.json','Expected a JSON file')
   if(command==='validate'){
     const result=validateDocument(file?read(file):exportDocument())
     console.log(JSON.stringify(result,null,2))
   }else if(command==='export'&&file){
     const doc=exportDocument()
     const report=validateDocument(doc)
     fs.writeFileSync(file,JSON.stringify(doc,null,2)+'\n',{flag:'wx'})
     console.log('Exported',report.vehicles,'rows with',report.missingModels.length,'unmodelled references')
   }else if(command==='import'&&file)console.log(importDocument(read(file)))
   else throw new Error('Usage: node tools/market_admin.mjs validate [file.json] | export file.json | import file.json')
 }catch(e){
   console.error(e.message)
   process.exitCode=1
 }
}
