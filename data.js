import streets from './assets/map/streets.json' with {type:'json'}
import sites from './assets/map/sites.json' with {type:'json'}
import ground from './assets/map/ground.json' with {type:'json'}
import {fictional} from './equipment.js'
export {sites,streets}
export const cx=423,cz=225
export const showroomPads=[[0,0,1.67],[-2.95,-3.7,1.46],[2.95,-3.7,1.46]]
export const places=[
 ['صالة ياماها',-108,-35,'dealer'],['الكراج',124,210,'garage'],['متجر المعدات',20,108,'shop'],
 ['مكتب التوصيل',-144,11,'delivery'],['المستشفى',-98,166,'hospital'],['مركز الشرطة',44,-152,'police'],
 ['المسجد',22,35,'mosque'],['حلبة صندلة',cx-100,cz,'race'],['طريق الجبل',-80,-550,'trail'],['القمة',trail(-1070),-1070,'peak']]
export function trail(z){return -80+85*Math.sin((z+550)/65)}
// Same grid, interpolation and origin as tools/ground.py and Sandala.blend.
export function sampleGrid(grid,x,z){
 const {x0,z0,step,width:w,depth:d,values}=grid
 const u=Math.max(0,Math.min(w-1,(x-x0)/step)),v=Math.max(0,Math.min(d-1,(z-z0)/step))
 const a=Math.min(w-2,Math.floor(u)),b=Math.min(d-2,Math.floor(v))
 const i=a+w*b,fx=u-a,fz=v-b
 const near=values[i]+fx*(values[i+1]-values[i])
 const far=values[i+w]+fx*(values[i+w+1]-values[i+w])
 return near+fz*(far-near)
}
export function height(x,z){
 const base=sampleGrid(ground,x,z)
 // The final street centre line ends at -550. Leave the rounded roadway
 // and kerb caps clear before starting the fictional mountain grade.
 if(z>=-555)return base
 const d=-z-555
 const edge=Math.max(0,Math.abs(x-trail(z))-14)
 return base+d*.19+Math.min(1,d/75)*(5*Math.sin(d/35)+2*Math.sin(x/30)+Math.min(1,(edge/62)**1.4)*(26+17*Math.cos(x/24)*Math.sin(z/39)))
}
export const trackY=height(cx,cz)
export const villageCircuit={
 id:6,length:200*Math.PI,halfWidth:10,surface:'asphalt',
 at(s,offset=0){
   const u=s/100,r=100+offset
   return {x:cx-r*Math.cos(u),z:cz+r*Math.sin(u),y:trackY,a:Math.PI+u,curvature:.01}
 },
 project(x,z){
   return {s:(Math.atan2(z-cz,cx-x)+2*Math.PI)%(2*Math.PI)*100,offset:Math.hypot(z-cz,x-cx)-100}
 }
}
// Each opponent uses its own line and accelerates off the grid.
export const opponents=[
 {bike:11,color:'#ff3822',helmet:2,suit:6},
 {bike:26,color:'#f6bd23',helmet:3,suit:4},
 {bike:8,color:'#25ddaa',helmet:1,suit:7}
]
export const bikes=[]
function add(brand,type,list,color){
 list.split('|').forEach((name,i)=>{
 const power=Math.min(10,2+Math.round(8*i/Math.max(1,list.split('|').length-1))+(brand==='Yamaha'?0:3))
 const pitch=({'كروزر':.68,'سياحية':.81,'سكوتر':1.29,'ترابية':.91,'مغامرات':.85}[type]||1.04)-power*.011
 bikes.push({brand,type,name:brand+' '+name,color,power,price:power*power*18+90,pitch})
 })
}
add('Yamaha','رياضية','YZF-R3|YZF-R125|YZF-R15|R15S|R15M|R2|R2M|YZF-R25|YZF-R6|YZF-R7|YZF-R9|YZF-R1|YZF-R1M','#185bff')
add('Yamaha','شوارع','MT-125|MT-15|FZ-Fi|FZ-S FI|FZ-X|FZ Rave|FZ25|MT-25|MT-03|FZ6|FZ8|MT-07|FZ1|MT-09|MT-09 SP|MT-10|MT-10 SP','#02c5c3')
add('Yamaha','كلاسيكية','XSR125|XSR155|SR400|XSR700|XSR900|XSR900 GP|VMAX','#bc3c26')
add('Yamaha','سياحية','TRACER 7|TRACER 7 GT|TRACER 9|TRACER 9 GT|TRACER 9 GT+|NIKEN GT|FJR1300|Star Venture','#b2bccd')
add('Yamaha','مغامرات','TW200|XT250|XT660Z|Ténéré 700|Ténéré 700 Rally|Ténéré 700 World Raid|Super Ténéré 1200','#ef992b')
add('Yamaha','ترابية','PW50|TT-R50E|TT-R110E|YZ65|YZ85|YZ85LW|TT-R125LE|YZ125|YZ125X|TT-R230|WR155R|WR250R|WR250F|YZ250|YZ250X|YZ250F|YZ250FX|WR450F|YZ450F|YZ450FX','#374afa')
add('Yamaha','كروزر','V Star 250|Bolt|Bolt R-Spec|V Star 650|V Star 950|Stryker|Road Star|Raider','#772848')
add('Yamaha','سكوتر','EC-06|NEO’s|Vino|Zuma 125|Fascino 125|RayZR 125|D’elight|NMAX 125|NMAX 155|Aerox 155|Aerox E|XMAX 125|XMAX 250|XMAX 300|XMAX 400|TMAX|TMAX Tech MAX','#eeeeee')
add('Honda','رياضية','CBR500R|CBR600RR|CBR1000RR-R','#ed2139')
add('Honda','مغامرات','CRF300L|Africa Twin','#fd432d')
add('Kawasaki','رياضية','Ninja 400|Ninja ZX-6R|Ninja ZX-10R|Ninja H2R','#65d822')
add('Ducati','رياضية','Panigale V2|Panigale V4 R','#ec2025')
add('Ducati','شوارع','Monster|Streetfighter V4','#ef2520')
add('Suzuki','رياضية','GSX-R600|GSX-R1000|Hayabusa','#ffc435')
add('BMW','رياضية','S 1000 RR|M 1000 RR','#f4f6ff')
add('BMW','مغامرات','F 900 GS|R 1300 GS','#245ddc')
add('KTM','ترابية','250 SX|450 EXC-F','#ff6814')
add('KTM','شوارع','390 Duke|1390 Super Duke R','#ff6814')
add('Harley-Davidson','كروزر','Iron 883|Fat Boy|Road Glide','#363740')
add('Triumph','كلاسيكية','Bonneville T120|Thruxton RS','#136048')
add('Aprilia','رياضية','RS 660|RSV4','#b42543')
add('Vespa','سكوتر','Primavera|GTS 300','#78cdc3')
// Different showroom paint choices for models which share a body.
for(const [i,bike] of bikes.entries()){
 if(bike.brand!=='Yamaha'||['Yamaha YZF-R3','Yamaha YZF-R1M','Yamaha YZ450F'].includes(bike.name))continue
 if(i%3===1)bike.color='#ac2535'
 if(i%3===2)bike.color=i%2?'#e6ecec':'#292e37'
}
bikes.push(...fictional)
export const gear=[['خوذة الكربون','#151928',0],['خوذة الثلج','#ffffff',95],['خوذة السباق','#f8202c',150],['خوذة ذهبية','#ffba19',250],['بدلة الليل','#171e30',0],['بدلة الصحراء','#ffa520',130],['بدلة الحلبة','#e32034',220],['بدلة المحترفين','#1551ff',300],['بدلة أبطال صندلة','#55c5c8',0]]
