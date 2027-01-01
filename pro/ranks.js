// Village standing, worked out from the existing mission record. Medals,
// quick orders and explored streets count, so nothing new has to be saved.
export const ranks=[
 {from:0,icon:'🛵',ar:'متدرّب',en:'Trainee'},
 {from:6,icon:'🏍️',ar:'سائق الحي',en:'Neighbourhood rider'},
 {from:16,icon:'📦',ar:'محترف التوصيل',en:'Pro courier'},
 {from:30,icon:'⭐',ar:'نجم صندلة',en:'Star of Sandala'},
 {from:48,icon:'👑',ar:'أسطورة القرية',en:'Village legend'}
]
export function standing(store){
 const medals=Object.values(store.done||{}).reduce((n,d)=>n+1+Math.min(2,Math.max(0,Number(d?.medal)||0)),0)
 const points=medals+Math.min(15,Number(store.express)||0)+2*Math.min(5,Number(store.paid)||0)
 const level=ranks.findLastIndex(r=>points>=r.from),next=ranks[level+1]
 return {points,level,rank:ranks[level],next,
   share:next?(points-ranks[level].from)/(next.from-ranks[level].from):1}
}
