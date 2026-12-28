import {onLine} from './wayfinding.js'

// Ordered matches from IMG_6218. Times are film time, never a speed target.
// Each point is projected to the playable road graph. Keep the intermediate
// turns even when two distant chapters meet at the very same intersection.
/** @type {Array<[number,number,number,string,string]>} */
const trace=[
 [0,126,218,'جنوب القرية','South of the village'],
 [18,129,292,'منعطف الحقول','Field bend'],
 [33,38,327,'محطة المركز','Centre stop'],
 [44,3,304,'مفرق الصعود','Uphill junction'],
 [61,-68,289,'محطة صندلة المركز','Sandala Centre stop'],
 [83,-101,211,'سياج الملعب الأخضر','Green pitch fence'],
 [110,-246,183,'المنعطف الغربي','Western bend'],
 [121,-233,106,'المفترق الغربي','West crossroads'],
 [152,-202,-23,'سور البستان','Orchard wall'],
 [181,-157,-205,'مدخل النخيل','Palm entrance'],
 [205,-105,-112,'تفرّع المدخل','Entrance fork'],
 [224,1,-145,'المحطة الشمالية','North stop'],
 [248,138,-119,'محطة الحي الشمالي الشرقي','Northeast stop'],
 [268,203,-39,'اللوحتان عند المنعطف','Twin billboards'],
 [281,204,13,'المظلّة الشمسية','Solar canopy'],
 [308,161,146,'محطة الحي الجنوبي الشرقي','Southeast stop'],
 [321,123,232,'مفرق بيتسا البلد','Pizza junction'],
 [336,129,292,'طريق النخيل','Palm lane'],
 [368,13,254,'السور الحجري','Stone wall'],
 [382,17,194,'الطريق إلى بيتسا البلد','Pizza street'],
 [413,123,232,'بيتسا البلد','Pizza Al Balad'],
 [428,139,179,'مدخل شارع المدرسة','School approach'],
 [452,20,136,'مفترق المدرسة','School crossing'],
 [476,3,304,'العودة إلى المركز','Back to the centre'],
 [493,-68,289,'ليوان كافيه','Liwan Café'],
 [509,-101,211,'بجانب الملعب','Pitch side'],
 [526,-102,93,'محطة الحي الغربي','Western stop'],
 [536,-167,100,'مفرق الحارة','Side street'],
 [548,-233,106,'نزلة الحي الغربي','Western descent'],
 [565,-246,183,'الزاوية الجنوبية الغربية','Southwest corner'],
 [575,-172,197,'الزقاق الصاعد','Uphill lane'],
 [594,-167,100,'البيت الأبيض','White house'],
 [608,-102,93,'بيت القرميد','Tiled terrace'],
 [625,-107,8,'نزلة البساتين','Orchard descent'],
 [650,-202,-23,'طرف الحقول','Field edge'],
 [660,-199,-53,'طريق السور المعدني','Metal fence'],
 [680,-106,-81,'تقاطع الصعود','Uphill crossing'],
 [704,-14,-92,'مدخل الكراج','Garage corner'],
 [725,71,-65,'البيوت قيد البناء','Houses under construction'],
 [736,99,-42,'تفرّع المحطة','Stop approach'],
 [752,138,-119,'المحطة والسياج الأبيض','White fence stop'],
 [778,205,-28,'منعطف اللوحتين','Billboard turn'],
 [791,127,-14,'الطريق الداخلي','Inner lane'],
 [800,112,-29,'المظلّة المعدنية','Steel carport'],
 [815,33,-21,'الحاوية الصفراء','Yellow skip'],
 [828,20,43,'أقواس المسجد','Mosque arches'],
 [838,67,61,'سور الصاج','Sheet metal fence'],
 [851,122,68,'مرآة التقاطع','Corner mirror'],
 [865,127,-14,'نهاية السقالات','Scaffolding'],
 [872,112,-29,'العودة إلى المظلّة','Return to the carport'],
 [884,33,-21,'المفرق المستقيم','Straight through'],
 [894,-40,-28,'نزلة الحارة','Downhill bend'],
 [898,-44,-6,'ممرّ الظل','Shaded lane'],
 [910,-107,8,'مفرق الشاحنة','Truck junction'],
 [936,-106,-81,'العودة إلى الصعود','Climb again'],
 [951,-14,-92,'المنعطف عند الكراج','Garage turn'],
 [968,-40,-28,'بيت الأعمدة','Pillared house'],
 [973,-44,-6,'منعطف المسجد','Mosque approach'],
 [982,-22,19,'المدخل الغربي','West approach'],
 [990,20,43,'واجهة المسجد','Mosque frontage'],
 [997,20,63,'النزلة الغربية','Western slope'],
 [1016,-102,73,'المفرق السفلي','Lower junction'],
 [1028,-98,138,'الصعود نحو المدرسة','School climb'],
 [1048,20,136,'عبور شارع المدرسة','Past the school'],
 [1068,139,179,'آخر منعطف','Final turn'],
 [1084,126,218,'نهاية جولة الفيديو','End of video ride']
]
const chapters=new Set([0,83,181,248,336,382,452,526,575,650,704,752,800,851,884,936,973,1028])
export function recordedRide(net){
 const stops=trace.map(([second,x,z,ar,en],index)=>{
   const stop=net.project(x,z)
   const time=[Math.floor(second/60),second%60].map(a=>String(a).padStart(2,'0')).join(':')
   return {kind:'video',id:'clip-'+second,ar,en,stop,x:stop.x,z:stop.z,time,second,index}
 })
 const points=[],sections=[]
 let meters=0
 for(let i=0;i<stops.length-1;i++){
   const start=stops[i],leg=net.route(start.x,start.z,stops[i+1].stop)
   if(!leg)throw Error('Broken video leg at '+start.time)
   start.stop.a=onLine(leg.points,Math.min(5,leg.meters)).a
   points.push(...leg.points.slice(1))
   sections.push(leg)
   meters+=leg.meters
 }
 const list=stops.filter(s=>chapters.has(s.second))
 function chapterFor(s){
   return list.findLast(entry=>entry.index<=s.index)
 }
 function begin(s){
   const site=s?.kind==='video'?s:list[0]
   return {start:site.stop,stops,index:site.index+1,video:true}
 }
 // Look beyond the next gate, so the rider knows which exit to take
 // before reaching it. Keep the distance to this gate on the HUD.
 function preview(leg,site){
   if(!leg||site?.kind!=='video')return leg
   const line=[...leg.points]
   let ahead=leg.meters
   for(let i=site.index;i<sections.length&&ahead<110;i++){
     line.push(...sections[i].points.slice(1))
     ahead+=sections[i].meters
   }
   return {...leg,points:line,meters:ahead}
 }
 return {stops,chapters:list,sections,points,meters,chapterFor,begin,preview}
}
