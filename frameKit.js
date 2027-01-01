import * as T from 'three'

// A naked roadster shares the engine, frame, tank, seat and wheels of the
// sport model it is sold beside. Take the real sport meshes apart into their
// connected pieces and leave out the fairing, screen, clip-ons and mirrors.
// Sizes in metres. Front of the bike points along -Z.

/** @typedef {{name:string, material:string, geometry:T.BufferGeometry}} Part */
/** @typedef {{x:number, y:number, z:number, x0:number, x1:number, y0:number, y1:number, z0:number, z1:number, n:number}} Piece */

// Join triangles whose corners touch. The exporter split vertices at
// hard edges, so compare positions on a half millimetre grid.
/** @param {T.BufferGeometry} geometry */
export function pieces(geometry){
  const pos=geometry.attributes.position,ids=geometry.index.array
  const seen=new Map(),root=new Int32Array(pos.count)
  for(let i=0;i<pos.count;i++){
    const key=Math.round(pos.getX(i)*2000)+','+Math.round(pos.getY(i)*2000)+','+Math.round(pos.getZ(i)*2000)
    if(!seen.has(key))seen.set(key,i)
    root[i]=seen.get(key)
  }
  const find=i=>{while(root[i]!==i)i=root[i]=root[root[i]];return i}
  for(let i=0;i<ids.length;i+=3){
    const a=find(ids[i])
    root[find(ids[i+1])]=a
    root[find(ids[i+2])]=a
  }
  /** @type {Map<number, Piece>} */
  const groups=new Map()
  const owner=new Int32Array(ids.length/3)
  for(let i=0;i<ids.length;i+=3){
    const key=owner[i/3]=find(ids[i])
    let p=groups.get(key)
    if(!p)groups.set(key,p={x:0,y:0,z:0,x0:9,x1:-9,y0:9,y1:-9,z0:9,z1:-9,n:0})
    p.n++
    for(let k=0;k<3;k++){
      const v=ids[i+k],x=pos.getX(v),y=pos.getY(v),z=pos.getZ(v)
      p.x0=Math.min(p.x0,x);p.x1=Math.max(p.x1,x)
      p.y0=Math.min(p.y0,y);p.y1=Math.max(p.y1,y)
      p.z0=Math.min(p.z0,z);p.z1=Math.max(p.z1,z)
    }
  }
  for(const p of groups.values()){
    p.x=(p.x0+p.x1)/2;p.y=(p.y0+p.y1)/2;p.z=(p.z0+p.z1)/2
  }
  return {groups,owner}
}

// Clip-on bars, levers, grips, mirrors and the dash belong to the sport
// riding position. The roadsters carry their own wider handlebar.
const cockpit=p=>p.y>.8&&p.z<-.9&&(Math.max(-p.x0,p.x1)>.155||p.z<-1.19)
// Clip-on clamps around the R1M fork tubes, detailed down to the threads.
const clamps=(material,p)=>material==='Material.003'&&p.y0>.91&&p.y1<.96&&p.z>-1.02&&p.z<-.92&&p.n>400
// Passenger pegs of the sport tail. Luggage and its frame hide them.
const pegs=(material,p)=>material==='Material.006'&&p.y0>.6&&p.y1<.7&&p.z>-.2&&p.z<-.08
const forks=new Set(['Material.007','color_12561038'])

/** @type {Array<(part: Part, p: Piece) => boolean>} */
const rules=[
  // R3: two painted cheeks, nose, inner liner and the grey side blades.
  ({material},p)=>{
    if(['vidrio','glass','light'].includes(material))return true
    if(material==='plastico_negro.001')return p.y0<.2||p.z1<-1.15&&p.y>.7||p.n===12&&p.z<-.7
    if(p.x1-p.x0>.42&&p.z0<-1.02)return true
    // Raised lettering and the fairing's own bolts hang in the air otherwise.
    if(material==='aluminio_blanco'&&p.y>.5&&p.y<.82&&p.z<-.7&&p.n<120)return true
    if(p.n<45&&p.z<-.7&&p.z>-1.1&&(Math.abs(p.x)>.1||p.y<.3))return true
    if(material==='plastico_blanco'&&p.n===96||material==='luces_rojas'&&p.z<-1)return true
    return cockpit(p)||p.y>.63&&p.z<-1.17&&p.x1-p.x0<.16
  },
  // R1M: one piece cowl, nose, ducts, lamps and the liner behind them.
  ({material},p)=>{
    if(['glass','light','lens','Material.004','Material.005','Material'].includes(material))return p.z<-.9
    if(material==='Material.001')return p.y0<.2||p.z1<-1.05&&p.y>.7
    if(material==='Material.003'&&p.x1-p.x0>.34&&p.z<-1.1)return true
    if(material==='Material.006'&&p.y1<.25)return true
    if(clamps(material,p))return true
    return !forks.has(material)&&(cockpit(p)||p.y>.64&&p.z<-1.13)
  },
  // YZ450F: plastics and number boards, the bare rolling chassis remains.
  ({material},p)=>['color_4634441','color_16448250','color_14077624'].includes(material)&&p.y>.5
]

// Retro and adventure machines also replace the tank, saddle and tail.
/** @type {Array<(part: Part, p: Piece) => boolean>} */
const upper=[
  ({name},p)=>!name.includes('luces')&&p.z>-1.02&&p.y>.655||p.z>.2&&p.y>.5||p.y>.58&&p.z>-.35||
    name==='body_ALUMINIO_negro'&&p.x>.1&&p.z>-.3&&p.z<-.15||name.includes('caucho')&&p.y>.6&&p.z>-1,
  ({material},p)=>material!=='Material.007'&&(p.z>-1&&p.y>.665||p.z>.14&&p.y>.5),
  ({name},p)=>name.includes('2829873')&&p.y>.8&&p.z>-.95
]

const motor=({material},p)=>material==='Material.009'&&p.y<.6&&p.z<.1&&p.n>150&&p.x1-p.x0<.4&&p.x1-p.x0>.03||
  material==='Material.009'&&p.x1-p.x0>.15&&p.z1>-.2

/** Copy the parts of one source mesh without its bodywork.
 * @param {Part[]} parts
 * @param {number} slot
 * @param {'naked'|'bare'|'tour'} style
 * @param {boolean} electric also lift out the engine and exhaust
 * @returns {Part[]} */
export function undress(parts,slot,style='naked',electric=false){
  return parts.flatMap(part=>{
    if(!part.name.startsWith('body'))return [part]
    const {groups,owner}=pieces(part.geometry)
    const drop=new Set()
    for(const [key,p] of groups){
      const out=style==='tour'?part.material==='glass'||clamps(part.material,p)||pegs(part.material,p)||cockpit(p)&&p.n!==167&&Math.max(-p.x0,p.x1)>.25:
        rules[slot](part,p)||style==='bare'&&upper[slot](part,p)
      if(out||electric&&motor(part,p))drop.add(key)
    }
    if(!drop.size)return [part]
    if(drop.size===groups.size)return []
    const ids=part.geometry.index.array
    const geometry=part.geometry.clone()
    geometry.setIndex(new T.BufferAttribute(ids.filter((_,i)=>!drop.has(owner[Math.floor(i/3)])),1))
    return [{...part,geometry}]
  })
}

/** Which real chassis and which dress a catalogue entry wears. Cruisers and
 * scooters have a different skeleton altogether, see coachwork.js.
 * @param {{type:string, name:string, power:number, stockKph?:number, electric?:boolean, build?:string}} bike
 * @returns {{slot:number, style:'naked'|'bare'|'tour'|'', dress:string}|null} */
export function chassis(bike){
  const {type,name,power,stockKph:kph}=bike
  const heavy=kph?kph>=200:power>=7||!!bike.electric
  if(type==='شوارع')return {slot:heavy?1:0,style:'naked',dress:'naked'}
  if(type==='كلاسيكية'){
    if(/VMAX/.test(name))return {slot:1,style:'naked',dress:'muscle'}
    return {slot:/XSR900/.test(name)?1:0,style:'bare',dress:'retro'}
  }
  if(type==='سياحية')return {slot:1,style:'tour',dress:'tour'}
  if(type==='مغامرات')return kph&&kph<=140?{slot:2,style:'',dress:'trail'}:{slot:2,style:'bare',dress:'adventure'}
  return null
}
