// Local observations override placement only. The original survey, listing
// id and OLC remain available for comparisons and future map imports.
export function correctedShop(record,geo){
 if(record.id==='omari-deli'){
   // The opposite frontage at the same longitudinal position, on the
   // north side of Al-Mu'tasim. Fit the counter to the narrow pavement.
   return {...record,standalone:false,building:'m606758d746f5',side:2,
     corrected:'opposite',landing:.72}
 }
 if(record.id!=='piano-cafe')return record
 // 03:25–03:27. Turn left at the second junction from route 60. The
 // mauve Piano board is on the right of the first outgoing block.
 // Preserve this relationship instead of manufacturing a GPS address.
 const {anchor}=pianoFrontage(geo)
 return {...record,building:null,side:null,standalone:true,depth:8.25,width:11.6,
   anchor,provisional:false,corrected:'second-junction',filmSecond:206}
}

export function pianoFrontage(geo){
 const turn=geo.roads.find(r=>r.id==='w678236166').points.at(-1)
 const street=geo.roads.find(r=>r.id==='w123803822').points
 const next=street.at(-2)
 const len=Math.hypot(next[0]-turn[0],next[1]-turn[1])
 const dx=(next[0]-turn[0])/len,dz=(next[1]-turn[1])/len
 const along=16.8,offset=6.85
 const anchor={x:turn[0]+along*dx-offset*dz,z:turn[1]+along*dz+offset*dx}
 return {anchor,nx:dz,nz:-dx}
}
