export const places=[
['صالة ياماها',0,0,'dealer'],['الكراج',0,100,'garage'],['متجر المعدات',100,0,'shop'],['مكتب التوصيل',0,-100,'delivery'],['المستشفى',-100,0,'hospital'],['مركز الشرطة',100,-100,'police'],['المسجد',-100,-100,'mosque'],['حلبة صندلة',260,0,'race'],['طريق الجبل',0,-200,'trail'],['القمة',trail(-720),-720,'peak']]
export function trail(z){return 85*Math.sin((z+200)/65)}
export function height(x,z){
 const d=Math.max(0,-z-200)
 return d*.23+Math.min(1,d/75)*(10*Math.sin(d/35)+5*Math.sin(x/30)+Math.min(1,Math.abs(x-trail(z))/65)*(26+17*Math.cos(x/24)*Math.sin(z/39)))
}
export const bikes=[]
function add(brand,type,list,color){
 list.split('|').forEach((name,i)=>{
 const power=Math.min(10,2+Math.round(8*i/Math.max(1,list.split('|').length-1))+(brand==='Yamaha'?0:3))
 bikes.push({brand,type,name:brand+' '+name,color,power,price:power*power*18+90})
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
export const gear=[['خوذة الكربون','#151928',0],['خوذة الثلج','#ffffff',95],['خوذة السباق','#f8202c',150],['خوذة ذهبية','#ffba19',250],['بدلة الليل','#171e30',0],['بدلة الصحراء','#ffa520',130],['بدلة الحلبة','#e32034',220],['بدلة المحترفين','#1551ff',300]]
