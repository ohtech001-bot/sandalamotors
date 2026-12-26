// Sample only the local window of two openly available Sentinel-2 L2A scenes.
// The game ships derived vegetation metrics. It never fetches imagery from map apps.
import {createRequire} from 'node:module'
import {writeFileSync,mkdirSync,readFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const packages=createRequire(new URL('../.local-tools/fields/package.json',import.meta.url))
const {fromUrl}=await import(pathToFileURL(packages.resolve('geotiff')))
const proj4=packages('proj4')
const utm=proj4('EPSG:4326','+proj=utm +zone=36 +datum=WGS84 +units=m +no_defs')
const expanded=process.argv.includes('--world')
const x0=expanded?-2000:-860,z0=expanded?-2000:-560,width=expanded?401:151,depth=expanded?401:115,step=10
const lon=expanded?35.32377:35.3237725,lat=expanded?32.52312:32.5231227
const points=Array.from({length:width*depth},(_,i)=>utm.forward([lon+(x0+i%width*step)/93945,lat-(z0+Math.floor(i/width)*step)/110895]))
const min=arr=>arr.reduce((a,b)=>Math.min(a,b),Infinity)
const max=arr=>arr.reduce((a,b)=>Math.max(a,b),-Infinity)
const cache='.local-tools/cogs'
mkdirSync(cache,{recursive:true})
async function band(date,code){
 const key=cache+'/'+[date,code,x0,z0,width,depth,step].join('_')+'.json'
 if(existsSync(key))return JSON.parse(readFileSync(key,'utf8'))
 const month=Number(date.slice(4,6))
 const url='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/36/S/YB/2025/'+month+'/S2B_36SYB_'+date+'_0_L2A/'+code+'.tif'
 const tiff=await fromUrl(url)
 const image=await tiff.getImage()
 assert.equal(image.getGeoKeys().ProjectedCSTypeGeoKey,32636)
 const [left,top]=image.getOrigin()
 const [dx,dy]=image.getResolution()
 const positions=points.map(([x,y])=>[Math.floor((x-left)/dx),Math.floor((y-top)/dy)])
 const ax=positions.map(v=>v[0]),ay=positions.map(v=>v[1])
 const window=[min(ax),min(ay),max(ax)+1,max(ay)+1]
 assert.ok(window[0]>=0&&window[1]>=0&&window[2]<=image.getWidth()&&window[3]<=image.getHeight())
 const [pixels]=await image.readRasters({window})
 const sampled=positions.map(([x,y])=>pixels[(y-window[1])*(window[2]-window[0])+x-window[0]])
 console.log(date,code,dx,'range',min(sampled),max(sampled),'mean',Math.round(sampled.reduce((a,v)=>a+v)/sampled.length))
 writeFileSync(key,JSON.stringify(sampled))
 return sampled
}
const dates=['20250315','20250524']
const output={x0,z0,width,depth,step,dates}
for(const [idx,date] of dates.entries()){
 const [red,nir,scl]=await Promise.all(['B04','B08','SCL'].map(code=>band(date,code)))
 // The two Earth Search tiles have earthsearch:boa_offset_applied=true.
 const values=red.map((r,i)=>[4,5,6,7].includes(scl[i])&&nir[i]+r>0?Math.round(100*(nir[i]-r)/(nir[i]+r)):null)
 const missing=values.filter(v=>v==null).length
 console.log('rejected cells',missing)
 assert.ok(missing<values.length*.05)
 output[idx===0?'spring':'late']=values
 if(idx===1)output.brightness=red.map((v,i)=>values[i]==null?null:Math.min(100,Math.round(v*.01)))
}
const folder=expanded?'assets/geodata':'assets/map'
mkdirSync(folder,{recursive:true})
writeFileSync(folder+'/vegetation.json',JSON.stringify(output))
