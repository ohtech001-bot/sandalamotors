// Fictional villagers and their jobs. Names, shops and errands are invented.
export const people={
 samer:{ar:'أبو سامر',en:'Abu Samer',job:['خبّاز','Baker'],skin:'#c98d62',hair:'#d8d4cc',shirt:'#dcd8cd',cap:'#efece4',beard:'#c4beb3',wear:'apron',trousers:'#4a4640'},
 layan:{ar:'د. ليان',en:'Dr. Layan',job:['طبيبة','Doctor'],skin:'#e0ac82',scarf:'#3f7580',shirt:'#eceeee',wear:'coat',hem:.58,id:'layan',trousers:'#38424c'},
 heba:{ar:'المعلّمة هبة',en:'Heba',job:['معلّمة','Teacher'],skin:'#d99f74',scarf:'#a8677a',shirt:'#46526a',glasses:true,wear:'coat',hem:.3},
 rami:{ar:'رامي',en:'Rami',job:['فنّي كهرباء','Electrician'],skin:'#b97c52',hair:'#1c1713',shirt:'#c96a24',helmet:'#e8bd2c',wear:'work',vest:'#d9711f',trousers:'#2c3a52'},
 saleh:{ar:'العم صالح',en:'Uncle Saleh',job:['مزارع','Farmer'],skin:'#a96f47',keffiyeh:'#efebe2',shirt:'#a79c84',beard:'#d9d4ca',wear:'robe',vest:'#565444'},
 noor:{ar:'نور',en:'Noor',job:['مصوّرة','Photographer'],skin:'#d9a57c',hair:'#33201a',long:true,shirt:'#7d5c80',wear:'casual',camera:true,trousers:'#3b4a63'},
 yazan:{ar:'يزن',en:'Yazan',job:['ميكانيكي','Mechanic'],skin:'#c4875b',hair:'#120f0e',shirt:'#3a4d66',beard:'#211915',wear:'mechanic',sleeves:'short',trousers:'#333a42'},
 jiddo:{ar:'الجد أبو إبراهيم',en:'Grandpa Abu Ibrahim',job:['راوي القرية','Village storyteller'],skin:'#b67d55',keffiyeh:'#f3f0e9',shirt:'#c9c0ae',beard:'#e6e1d8',wear:'robe',vest:'#3d342d'}
}
const shop=(trade,n=0)=>({shop:trade,n}),stop=id=>({stop:id}),at=(x,z)=>({at:[x,z]})
export const missions=[
 {id:'bread',who:'samer',icon:'🥖',ar:'خبز الفجر',en:'Dawn bread',hour:6.4,weather:'clear',cargo:true,pay:240,
  say:['الفرن اشتغل من الساعة ثلاثة. وصّل الخبز وهو سخن، وانتبه عليه من المطبّات.','The oven has been on since three. Deliver the bread while it is hot, and mind the bumps.'],
  steps:[[shop('coffee'),'قهوة الدار','Courtyard Coffee'],[shop('market',2),'سوق البلد','Village Grocer'],[shop('coffee',1),'مقهى الحي الجنوبي','South quarter café']]},
 {id:'medicine',who:'layan',icon:'💊',ar:'دواء عاجل',en:'Urgent medicine',hour:22.4,weather:'rain',pay:280,tight:.86,start:at(-140,-67),
  say:['مريض في الحي الغربي يحتاج الدواء الليلة. الطريق مبلول، فوصولك سالمًا أهم من السرعة.','A patient in the west quarter needs this tonight. The road is wet: arriving safely matters more than speed.'],
  steps:[[shop('coffee',3),'بيت المريض، الحي الغربي','Patient, west quarter'],[shop('mobile',2),'صيدلية المناوبة','Night pharmacy']]},
 {id:'books',who:'heba',icon:'📚',ar:'حقيبة الصف الثالث',en:'Third-grade books',hour:7.5,weather:'clear',limit:32,pay:200,start:shop('market',2),
  say:['الكتب الجديدة وصلت! حول المدرسة أطفال، فلا تتجاوز ٣٠ كم في الساعة قربها.','The new books are here! There are children around the school, so stay under 30 km/h near it.'],
  steps:[[stop('w1078517344'),'مدرسة صندلة','Sandala school'],[stop('w1078517343'),'ملعب كرة السلة','Basketball court']]},
 {id:'lights',who:'rami',icon:'💡',ar:'دورية الإنارة',en:'Light patrol',hour:20.6,weather:'clear',hold:2.2,pay:300,start:shop('workshop'),
  say:['خمسة أعمدة إنارة انطفأت الليلة. قف عند كل عمود لحظات حتى أصلحه عن بُعد.','Five street lights went out tonight. Stop beside each one for a moment while I reset it.'],
  steps:[[shop('barber'),'العمود ١','Light 1'],[shop('mobile'),'العمود ٢','Light 2'],[shop('workshop',1),'العمود ٣','Light 3'],[shop('barber',2),'العمود ٤','Light 4'],[shop('market',2),'العمود ٥','Light 5']]},
 {id:'harvest',who:'saleh',icon:'🌾',ar:'موسم الحصاد',en:'Harvest run',hour:16.9,weather:'clear',cargo:true,pay:320,start:shop('produce'),
  say:['العمّال في السهل ينتظرون الغداء. الدرب ترابي بعد آخر بيت، فخفّف الغاز.','The workers in the valley are waiting for lunch. It is a dirt track after the last house, so ease off.'],
  steps:[[at(124,366),'درب الجنوب','South track'],[at(185,292),'درب الجنوب الشرقي','South-east track'],[shop('produce'),'خيرات المرج','Meadow Produce']]},
 {id:'lens',who:'noor',icon:'📷',ar:'عدسة نور',en:'Through Noor’s lens',hour:17.35,weather:'clear',pay:350,free:true,start:shop('flowers'),
  say:['الضوء الآن ذهبي. صوّر لي ثلاثة مشاهد لمعرض القرية، واملأ الإطار جيدًا.','The light is golden right now. Take three pictures for the village exhibition, and fill the frame.'],
  steps:[[stop('w1594609563'),'مسجد صندلة','Sandala Mosque',{photo:[40,35,6,17],range:[18,75]}],[shop('bakery'),'واجهة مخبز التنور','Tannour Bakery front',{photo:[3,-30,2,8],range:[5,26]}],[stop('w1078517344'),'المدرسة','The school',{photo:[-45,191,3,24],range:[14,80]}]]},
 {id:'loop',who:'yazan',icon:'🏁',ar:'لفّة صندلة',en:'Sandala lap',hour:15.2,weather:'clear',pay:380,tight:.74,start:shop('workshop',1),
  say:['ضبطت لك المحرك. أرني لفّة نظيفة حول القرية، بلا نقاط سقوط.','I tuned the engine. Show me one clean lap around the village without a fall.'],
  steps:[[shop('barber',2),'البوابة ١','Gate 1'],[shop('coffee',1),'البوابة ٢','Gate 2'],[shop('produce',1),'البوابة ٣','Gate 3'],[shop('mobile',2),'البوابة ٤','Gate 4'],[shop('flowers',1),'البوابة ٥','Gate 5'],[shop('market',1),'خط النهاية','Finish line']]},
 {id:'storm',who:'yazan',icon:'🔧',ar:'قطعة تحت المطر',en:'Part in the storm',hour:14,weather:'rain',pay:300,tight:.95,start:shop('workshop',2),
  say:['شاحنة العم صالح تعطّلت والمطر لا ينتظر. خذ له قطعة الغيار.','Uncle Saleh’s truck broke down and the rain will not wait. Take him the spare part.'],
  steps:[[stop('garage'),'الكراج','Garage'],[at(-305,113),'مدخل الغرب','West approach']]},
 ...[
  ['من البيت الأول','From the first house',['هنا كانت بيوت الطين الأولى، وكل حارة تعرف أهلها من صوت الباب.','The first mud houses stood here. Every lane knew its people by the sound of the door.']],
  ['طريق البيادر','The threshing road',['على هذا الدرب كانت الجمال تحمل القمح من المرج إلى البيادر.','Camels carried wheat along this road from the valley to the threshing floors.']],
  ['حارة الجوامع والمدارس','Mosque and school',['بنينا المسجد والمدرسة حجرًا فوق حجر، وكل عائلة حملت نصيبها.','We built the mosque and the school stone by stone, and every family carried its share.']],
  ['آخر الضوء','Last light',['ومن هنا كنا نرى فقوعة عند الغروب، والمرج كله لون الذهب.','And from here we watched Mount Gilboa at sunset, with the whole valley turned to gold.']]
 ].map(([ar,en,say],i)=>({id:'tale'+(i+1),who:'jiddo',icon:'🧿',ar:'حكاية الحارة '+'١٢٣٤'[i]+': '+ar,en:'Lane tale '+(i+1)+': '+en,hour:[8.5,11,15.8,17.7][i],weather:'clear',tale:i,free:true,pay:260,say}))
]
export function portrait(c){
 const s=c.skin
 return `<svg viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="g${c.en.length}${c.shirt.slice(1)}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#2b3b4c"/><stop offset="1" stop-color="#111a24"/></linearGradient></defs><rect width="80" height="80" fill="url(#g${c.en.length}${c.shirt.slice(1)})"/>
 ${c.long?`<path fill="${c.hair}" d="M20 66V34a20 21 0 0 1 40 0v32z"/>`:''}
 <path fill="${c.shirt}" d="M8 82c1-17 13-22 24-23h16c11 1 23 6 24 23z"/><path fill="${s}" d="M33 50h14v11q-7 7-14 0z"/><path fill="#0002" d="M33 55q7 5 14 0v3q-7 5-14 0z"/>
 <path fill="${s}" d="M24 33c0-12 7-18 16-18s16 6 16 18c0 13-8 22-16 22s-16-9-16-22z"/>
 ${c.beard?`<path fill="${c.beard}" d="M25 38c1 14 9 20 15 20s14-6 15-20c-2 5-5 6-8 6-3-3-11-3-14 0-3 0-6-1-8-6z"/><path fill="#8d4b3a" d="M35 48q5 3 10 0-5 5-10 0z"/>`:'<path fill="none" stroke="#8a3f36" stroke-width="1.8" stroke-linecap="round" d="M34 46q6 5 12 0"/>'}
 <g fill="#20140f"><circle cx="33" cy="35" r="2"/><circle cx="47" cy="35" r="2"/></g><g fill="none" stroke="${c.beard||c.hair||'#3b271c'}" stroke-width="2" stroke-linecap="round"><path d="M29 30q4-3 8-1M43 29q4-2 8 1"/></g><path fill="none" stroke="#0003" stroke-width="1.6" d="M40 36l-2 6h4"/>
 ${c.glasses?'<g fill="none" stroke="#1b2430" stroke-width="1.6"><circle cx="33" cy="35" r="5.4"/><circle cx="47" cy="35" r="5.4"/><path d="M38.400 35h3.200"/></g>':''}
 ${c.hair&&!c.helmet&&!c.cap?`<path fill="${c.hair}" d="M23 33c-2-16 8-22 18-21 11 0 18 8 16 21-3-8-7-11-12-11-8 1-15 1-22 11z"/>`:''}
 ${c.cap?`<path fill="${c.cap}" d="M23 27c-3-12 5-19 17-19s20 7 17 19q-17-6-34 0z"/>`:''}
 ${c.helmet?`<path fill="${c.helmet}" d="M21 27c0-13 8-19 19-19s19 6 19 19h4v3H17v-3z"/><path fill="#fff6" d="M37 8h6v18h-6z"/>`:''}
 ${c.scarf?`<path fill="${c.scarf}" fill-rule="evenodd" d="M40 8c-14 0-21 10-21 25 0 14 3 25 9 31 7 5 17 5 24 0 6-6 9-17 9-31C61 18 54 8 40 8zm0 11c9 0 14 6 14 16 0 11-7 18-14 18s-14-7-14-18c0-10 5-16 14-16z"/>`:''}
 ${c.keffiyeh?`<path fill="${c.keffiyeh}" fill-rule="evenodd" d="M40 7C24 7 18 18 18 32c0 12-3 22-7 31l14-3 3-22c-1-11 4-15 12-15s13 4 12 15l3 22 14 3c-4-9-7-19-7-31C62 18 56 7 40 7z"/><path fill="none" stroke="#1a1a1c" stroke-width="3.400" d="M20 23q20-9 40 0M21 28q19-9 38 0"/>`:''}</svg>`
}
