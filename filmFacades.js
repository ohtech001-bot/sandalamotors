import seen from './assets/geodata/filmFacades.json' with {type:'json'}

// Houses recognised in the owner's drive through Sandala. Wall finish, floor
// count and red tiled roofs follow the film; footprints stay as surveyed.
// Rebuild the list with tools/match_film.mjs. Nothing of the footage itself
// (people, number plates, pictures) is part of the game.
// paint multiplies the wall texture, trim is used for cheeks and slabs,
// courses picks limestone or block courses over smooth render.
const finishes={
 honey:{paint:0xf4e8d2,stone:0xe6d3b0,courses:true,age:.55},
 cream:{paint:0xfbf2e0,stone:0xefe4cd,courses:true,age:.4},
 pale:{paint:0xfffaf0,stone:0xf1eadc,courses:true,age:.2},
 white:{paint:0xffffff,stone:0xf8f6ef,courses:false,age:.15},
 sand:{paint:0xf1e6d2,stone:0xe6dac2,courses:false,age:.5},
 yellow:{paint:0xf6dc9e,stone:0xecd9ab,courses:false,age:.5},
 peach:{paint:0xf3d3b6,stone:0xe9d1b8,courses:false,age:.45},
 grey:{paint:0xb4b3b0,stone:0xacaba6,courses:true,age:.75}
}
const looks=new Map(Object.entries(seen).map(([id,[finish,floors,tile]])=>[id,{...finishes[finish],finish,floors,tile:!!tile}]))
export const filmLook=id=>looks.get(id)
export const filmHouses=looks.size
// Floor counts change the height only. Call once, right after loading the map.
export function applyFilm(geo){
 for(const b of geo.buildings){
   const look=looks.get(b.id)
   if(!look||b.kind!=='yes'||b.custom)continue
   b.levels=look.floors
   b.height=look.floors*3.28+.42
 }
 return geo
}
// The Blender layout stores one letter per bay for the surveyed height. Keep
// its ground floor and repeat or drop upper floors to match the film.
export function fitFloors(slots,bays,floors){
 if(!slots||slots.length===bays*floors||slots.length%bays)return slots
 const rows=Array.from({length:slots.length/bays},(_,i)=>slots.slice(i*bays,(i+1)*bays))
 const upper=rows.slice(1)
 if(!upper.length&&floors>1)return null
 return Array.from({length:floors},(_,i)=>i?upper[(i-1)%upper.length]:rows[0]).join('')
}
// The wall shader reads its grain from the tint itself. Nudge the tint by at
// most three percent so that stone stays stone and render stays render.
export function settle(color,courses){
 const grain=31.71,want=courses?.6:.16
 const g=Math.max(0,Math.round(color.g*grain-want)+want)/grain
 const k=g/Math.max(.001,color.g)
 color.r*=k;color.b*=k;color.g=g
 return color
}
