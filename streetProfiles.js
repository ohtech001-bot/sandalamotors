// Street finishes interpreted from the drive. Coordinates are local metres.
// Only appearance changes. Widths, road positions and grip use the road graph.
export function streetFinish(road,x,z,seed){
 const id=road.id, lane=road.section==='lane'
 let binder=seed,dust=0
 if(id==='w678236166'&&x> -168){
   // 03:08–03:23. Continuous unlined, pale pavement around the bend.
   binder=229;dust=24
 }else if(id==='w123803818'&&z>=136&&z<194||id==='w123803812'&&x< -165||
    id==='w123803822'&&x< -95&&z<5){
   // 07:36, 09:00, 15:14 · darker stretches of newly sealed pavement.
   binder=162;dust=2
 }else if(id==='w123803820'||id==='w123803816'){
   // 06:33 and 10:30 · narrow drives with a loose, pale apron at the gates.
   binder=232;dust=53
 }else if(id==='w123803822'&&z< -52||id==='w123803810'&&x<22){
   // 03:30 and 16:24 · light aggregate at the north bend and mosque.
   binder=236;dust=33
 }else if(lane){
   dust=35
 }else if(id==='w123803822'&&z>196){
   dust=14
 }else if(id==='w123803815'){
   binder=209;dust=24
 }
 const rgb=(r,g,b=0)=>'rgb('+r+','+g+','+b+')'
 return {
   tone:rgb(binder,dust),
   wear:rgb(Math.max(149,binder-28),Math.floor(dust*.36),158),
   verge:rgb(Math.min(248,binder+9),lane?116:Math.min(95,dust+32))
 }
}

// Select only the painted stretches seen in the recording. Positive s is
// left of the direction in the map data, which may differ from the camera.
export function kerbPaint(road,x,z,s){
 const id=road.id
 if(id==='w678236166'&&x> -174){
   if(z> -166&&z< -144&&s===-1)return 'stop'
   if(z> -193&&z< -143&&s===1)return 'red'
   return 'black'
 }
 if(id==='w123803822'){
   if(x< -79&&z< -106)return 'black'
   if(s===1&&x>133&&x<153&&z< -96||
      s===1&&x>151&&z>130&&z<153||
      s===1&&x> -6&&x<9&&z< -135||
      s===-1&&x> -77&&x< -60&&z>279)return 'stop'
   if(x< -90&&z>149&&z<261&&s===1||z>295&&x>0&&x<24)return 'red'
   if(x< -95&&z>65&&z<210||x>112&&z>190&&z<277)return 'black'
 }
 if(id==='w123803810'){
   if(x>= -22&&x<=22||x>22&&x<55&&s===1)return 'red'
   if(x>75)return 'plain'
 }
 if(id==='w123803818'&&z>11&&z<42&&s===1||
    id==='w123803809'&&x> -80&&x< -10&&s===-1||
    id==='w123803821'&&s===-1&&x>18&&x<51||
    id==='w123803815'&&z>146&&x< -198)return 'red'
 if(id==='w123803812'&&x< -136||road.section==='centre')return 'black'
 return 'plain'
}
