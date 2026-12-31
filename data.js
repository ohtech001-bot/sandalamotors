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
// Preserve catalog order and price tiers for existing saves. The second
// value is a dry-road stock target in km/h. Trim, gearing and test conditions
// vary, so these are game estimates rather than certification figures.
// Calibration examples (tested mph converted to km/h where applicable)
// https://motostatz.com/yamaha-yzf-r3-acceleration/
// https://motostatz.com/yamaha-yzf-r7-top-speed-acceleration/
// https://motostatz.com/15-19-yamaha-yzf-r1-acceleration/
// https://motostatz.com/yamaha-mt-07-acceleration/
// https://ev.yamaha-motor-india.com/assets/pdf/ev-06-brochure.pdf#page=7
// https://mediahouse.ducati.com/new-panigale-v4-r-the-maximum-expression-of-ducati-racing-technology
function add(brand,type,list,color){
 list.forEach(([name,stockKph],i)=>{
   const power=Math.min(10,2+Math.round(8*i/Math.max(1,list.length-1))+(brand==='Yamaha'?0:3))
   const pitch=({'كروزر':.68,'سياحية':.81,'سكوتر':1.29,'ترابية':.91,'مغامرات':.85}[type]||1.04)-power*.011
   const electric=['EC-06','NEO’s','Aerox E'].includes(name)
   bikes.push({brand,type,name:brand+' '+name,color,power,price:power*power*18+90,pitch,stockKph,electric})
 })
}
add('Yamaha','رياضية',[
  ['YZF-R3',181],['YZF-R125',126],['YZF-R15',140],['R15S',140],
  ['R15M',140],['R2',155],['R2M',158],['YZF-R25',175],
  ['YZF-R6',258],['YZF-R7',224],['YZF-R9',266],['YZF-R1',307],
  ['YZF-R1M',307]
],'#185bff')
add('Yamaha','شوارع',[
  ['MT-125',120],['MT-15',130],['FZ-Fi',115],['FZ-S FI',115],
  ['FZ-X',110],['FZ Rave',113],['FZ25',136],['MT-25',165],
  ['MT-03',174],['FZ6',227],['FZ8',235],['MT-07',215],
  ['FZ1',250],['MT-09',238],['MT-09 SP',238],['MT-10',258],
  ['MT-10 SP',258]
],'#02c5c3')
add('Yamaha','كلاسيكية',[
  ['XSR125',120],['XSR155',132],['SR400',145],['XSR700',205],
  ['XSR900',228],['XSR900 GP',233],['VMAX',220]
],'#bc3c26')
add('Yamaha','سياحية',[
  ['TRACER 7',200],['TRACER 7 GT',200],['TRACER 9',218],['TRACER 9 GT',218],
  ['TRACER 9 GT+',218],['NIKEN GT',197],['FJR1300',250],['Star Venture',185]
],'#b2bccd')
add('Yamaha','مغامرات',[
  ['TW200',107],['XT250',122],['XT660Z',164],['Ténéré 700',188],
  ['Ténéré 700 Rally',188],['Ténéré 700 World Raid',184],['Super Ténéré 1200',209]
],'#ef992b')
add('Yamaha','ترابية',[
  ['PW50',45],['TT-R50E',48],['TT-R110E',72],['YZ65',84],
  ['YZ85',103],['YZ85LW',104],['TT-R125LE',80],['YZ125',111],
  ['YZ125X',113],['TT-R230',110],['WR155R',125],['WR250R',137],
  ['WR250F',132],['YZ250',122],['YZ250X',126],['YZ250F',128],
  ['YZ250FX',133],['WR450F',150],['YZ450F',142],['YZ450FX',147]
],'#374afa')
add('Yamaha','كروزر',[
  ['V Star 250',131],['Bolt',165],['Bolt R-Spec',165],['V Star 650',145],
  ['V Star 950',165],['Stryker',180],['Road Star',175],['Raider',195]
],'#772848')
add('Yamaha','سكوتر',[
  ['EC-06',79],['NEO’s',45],['Vino',55],['Zuma 125',94],
  ['Fascino 125',90],['RayZR 125',91],['D’elight',95],['NMAX 125',100],
  ['NMAX 155',119],['Aerox 155',119],['Aerox E',90],['XMAX 125',110],
  ['XMAX 250',132],['XMAX 300',138],['XMAX 400',153],['TMAX',175],
  ['TMAX Tech MAX',175]
],'#eeeeee')
add('Honda','رياضية',[
  ['CBR500R',188],['CBR600RR',258],['CBR1000RR-R',298]
],'#ed2139')
add('Honda','مغامرات',[
  ['CRF300L',132],['Africa Twin',200]
],'#fd432d')
add('Kawasaki','رياضية',[
  ['Ninja 400',187],['Ninja ZX-6R',264],['Ninja ZX-10R',304],['Ninja H2R',380]
],'#65d822')
add('Ducati','رياضية',[
  ['Panigale V2',280],['Panigale V4 R',318.4]
],'#ec2025')
add('Ducati','شوارع',[
  ['Monster',225],['Streetfighter V4',290]
],'#ef2520')
add('Suzuki','رياضية',[
  ['GSX-R600',259],['GSX-R1000',304],['Hayabusa',299]
],'#ffc435')
add('BMW','رياضية',[
  ['S 1000 RR',303],['M 1000 RR',304]
],'#f4f6ff')
add('BMW','مغامرات',[
  ['F 900 GS',205],['R 1300 GS',225]
],'#245ddc')
add('KTM','ترابية',[
  ['250 SX',125],['450 EXC-F',150]
],'#ff6814')
add('KTM','شوارع',[
  ['390 Duke',171],['1390 Super Duke R',280]
],'#ff6814')
add('Harley-Davidson','كروزر',[
  ['Iron 883',170],['Fat Boy',177],['Road Glide',177]
],'#363740')
add('Triumph','كلاسيكية',[
  ['Bonneville T120',193],['Thruxton RS',215]
],'#136048')
add('Aprilia','رياضية',[
  ['RS 660',237],['RSV4',305]
],'#b42543')
add('Vespa','سكوتر',[
  ['Primavera',93],['GTS 300',129]
],'#78cdc3')
// Different showroom paint choices for models which share a body.
for(const [i,bike] of bikes.entries()){
 if(bike.brand!=='Yamaha'||['Yamaha YZF-R3','Yamaha YZF-R1M','Yamaha YZ450F'].includes(bike.name))continue
 if(i%3===1)bike.color='#ac2535'
 if(i%3===2)bike.color=i%2?'#e6ecec':'#292e37'
}
bikes.push(...fictional)
// Append only. Index 150 uses the existing approximate sport body.
bikes.push({brand:'Kawasaki',type:'رياضية',name:'Kawasaki Ninja 500 SE',color:'#83b833',power:5,price:47985,pitch:1.03,stockKph:188,electric:false})
export const gear=[['خوذة الكربون','#151928',0],['خوذة الثلج','#ffffff',95],['خوذة السباق','#f8202c',150],['خوذة ذهبية','#ffba19',250],['تي شيرت وجينز','#e7e3d7',0],['بدلة الصحراء','#ffa520',130],['بدلة الحلبة','#e32034',220],['بدلة المحترفين','#1551ff',300],['بدلة أبطال صندلة','#55c5c8',0]]
