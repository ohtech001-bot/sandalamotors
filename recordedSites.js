// Video observations, in local metres. Heading is the direction of travel,
// not the motorcycle model's backward Z axis. Right = +1, left = -1.
// Repeated visits (notably 13:20 / 14:32) share one physical object.
/** @type {Array<[number,number,number,number,number,number,string]>} */
const sites=[
 [33,38,327,-1,-.4,-1,'shelter'],
 [55,-47,293,-1,-.25,-1,'arch'],
 [61,-68,289,-1,-.25,-1,'shelter'],
 [79,-101,234,0,-1,1,'loops'],
 [80,-101,227,0,-1,-1,'arch'],
 [103,-223,187,-1,-.2,1,'gate'],
 [153,-201,-36,.1,-1,1,'tin'],
 [176,-166,-195,.5,-1,1,'villa'],
 [224,1,-145,1,-.3,1,'shelter'],
 [248,138,-119,.55,.8,-1,'shelter'],
 [268,203,-39,.1,1,-1,'boards'],
 [274,205,-14,0,1,1,'solar'],
 [280,205,1,0,1,-1,'truck'],
 [308,161,146,-.5,1,1,'shelter'],
 [360,31,260,-1,-.3,1,'gate'],
 [452,20,146,0,1,1,'loops'],
 [596,-161,99,1,-.1,-1,'garage'],
 [608,-102,93,0,-1,1,'villa'],
 [630,-130,1,-1,-.3,1,'gate'],
 [680,-99,-84,1,-.4,1,'tin'],
 [704,-8,-95,1,-.4,1,'garage'],
 [725,75,-63,1,.45,1,'scaffold'],
 [800,112,-29,-1,-1,1,'garage'],
 [812,41,-20,-1,0,-1,'skip'],
 [821,21,32,-.1,1,-1,'loops'],
 [824,21,32,0,1,-1,'arch'],
 [836,58,59,1,.35,1,'tube'],
 [850,115,66,1,.22,1,'mirror'],
 [858,126,42,0,-1,1,'scaffold'],
 [920,-108,-22,0,-1,1,'truck'],
 [968,-39,-29,-.2,1,1,'gate'],
 [980,-23,18,1,-.18,1,'garage']
]
export function recordedSites(net){
 return sites.map(([second,x,z,dx,dz,side,kind])=>{
   const point=net.project(x,z)
   return {second,x:point.x,z:point.z,yaw:Math.atan2(dx,dz),side,kind,r:point.edge.r}
 })
}
