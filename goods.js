// What each business really sells, when people order it and how it travels.
// A place without an entry here never sends a delivery: nobody orders a
// parcel from a car wash.
// Line: [Arabic, English, trait, load, from hour, to hour]. Load 1 fits a
// walker's bag, 2 needs a bike and 3 a car. Hours may wrap past midnight.
const food=(ar,en,trait='hot',load=1,from=0,to=24)=>({ar,en,trait,load,from,to})
export const goods={
 bakery:{icon:'🛒',open:[5.5,24],peaks:[[6,10,1.9],[16,20,1.4]],lines:[
   food('خبز طازج','Fresh bread','hot',1,5,13),food('لبنة وزيت وزعتر','Labneh, oil and za’atar','fresh',1,5,12),
   food('حليب وبيض','Milk and eggs','fragile',1),food('مشتريات البيت','Weekly groceries','dry',2),
   food('شوال رز وزيت','Rice sack and oil','dry',3),food('بوظة للأولاد','Ice cream for the kids','cold',1,13,24)]},
 market:{icon:'🛍️',open:[6.5,24],peaks:[[15,21,1.5]],lines:[
   food('مشتريات البيت','Household groceries','dry',2),food('عصير ومكسّرات','Juice and nuts','dry',1,15,24),
   food('حفاضات وحليب أطفال','Nappies and baby formula','dry',1),food('صناديق مياه','Crates of water','dry',3),
   food('أجبان وألبان','Cheese and yoghurt','cold',1,6,14)]},
 produce:{icon:'🥬',open:[6,20.5],peaks:[[8,13,1.8]],lines:[
   food('خضار للطبخة','Vegetables for lunch','fresh',1,6,14),food('بندورة وخيار','Tomatoes and cucumbers','fresh',2),
   food('صندوق برتقال','A crate of oranges','dry',3),food('فواكه الموسم','Seasonal fruit','fresh',1),
   food('بطيخة كبيرة','A large watermelon','fragile',2)]},
 deli:{icon:'🥩',open:[8,20],peaks:[[10,14,2],[16,18.5,1.3]],lines:[
   food('لحمة للمنسف','Lamb for mansaf','cold',1,8,14),food('مشاوي جاهزة للفحم','Skewers ready for the grill','cold',2,12,20),
   food('كفتة مفرومة','Minced kofta','cold',1),food('دجاج متبّل','Marinated chicken','cold',1)]},
 pizza:{icon:'🍕',open:[11.5,1.5],peaks:[[12,15,1.3],[18,24,2.4]],lines:[
   food('بيتسا عائلية وكولا','Family pizza and cola','hot',1),food('بيتسا مرغريتا ×2','Two margheritas','hot',1),
   food('بيتسا زيتون وفطر','Olive and mushroom pizza','hot',1),food('عرض السهرة: 4 بيتسات','Late deal: four pizzas','hot',2,19,2)]},
 liwan:{icon:'☕',open:[8,1],peaks:[[8,11,1.7],[17,23,1.5]],lines:[
   food('قهوة سادة وكنافة','Black coffee and knafeh','hot',1),food('كابتشينو ×3','Three cappuccinos','hot',1,8,13),
   food('كيك وقهوة للضيوف','Cake and coffee for guests','fragile',1,15,24),food('شاي بالنعنع ومعمول','Mint tea and maamoul','hot',1)]},
 piano:{icon:'🥤',open:[9,2],peaks:[[13,18,1.5],[20,24,1.8]],lines:[
   food('آيس كوفي ×2','Two iced coffees','cold',1,10,24),food('ميلك شيك وكريب','Milkshake and crêpe','cold',1,13,24),
   food('ليمون ونعنع بارد','Iced mint lemonade','cold',1,11,22),food('قهوة وكرواسون','Coffee and croissant','hot',1,9,12)]},
 nursery:{icon:'🌿',open:[7,18.5],peaks:[[8,12,1.3]],lines:[
   food('شتلات نعنع وزعتر','Mint and thyme seedlings','fragile',1),food('أصيص ورد','A potted rose','fragile',2),
   food('أكياس تراب زراعي','Bags of potting soil','dry',3)]},
 parcel:{icon:'📦',open:[8,20],peaks:[[9,13,1.4]],lines:[
   food('طرد من الإنترنت','An online parcel','dry',1),food('هاتف مغلّف','A boxed phone','fragile',1),
   food('أوراق رسمية','Official documents','dry',1),food('قطع غيار','Spare parts','dry',2)]}
}
const notes=[
 ['الجرس معطّل، اضغط الزمور عند الوصول.','The bell is broken, sound the horn.'],
 ['الأولاد نايمين، بهدوء لو سمحت.','The kids are asleep, quietly please.'],
 ['سيارة بيضاء أمام البيت.','There is a white car outside the house.'],
 ['عندي ضيوف، لا تتأخر.','I have guests, please hurry.'],
 ['بستناك على الباب.','I will wait at the door.'],
 ['الباقي إلك، يعطيك العافية.','Keep the change, and thank you.']
]
const words={
 hot:['ساخن','Hot','وصّله قبل أن يبرد','Get it there before it cools'],
 cold:['مبرّد','Chilled','لا تتركه في الشمس طويلًا','Keep it out of the sun'],
 fresh:['طازج','Fresh','','' ],
 fragile:['قابل للكسر','Fragile','قُد بهدوء وتجنّب الصدمات','Ride gently and avoid knocks'],
 dry:['عادي','Standard','','']
}
export const traitName=(trait,t)=>t(words[trait][0],words[trait][1])
export const traitAdvice=(trait,t)=>t(words[trait][2],words[trait][3])
const within=(h,from,to)=>to>from?h>=from&&h<to:h>=from||h<to%24
// The depot and player-made pickup points have no trade and send parcels.
export const tradeOf=shop=>shop.trade||(goods[shop.id]?shop.id:'parcel')
export const delivers=shop=>!!goods[tradeOf(shop)]
export const isOpen=(shop,hour)=>{const g=goods[tradeOf(shop)];return !!g&&within(hour,g.open[0],g.open[1]===24?24:g.open[1])}
// Interest in a shop at this hour. Breakfast bread, lunch meat, late pizza.
export function demand(shop,hour){
 const g=goods[tradeOf(shop)]
 if(!g)return 0
 if(hour==null)return 1
 if(!isOpen(shop,hour))return 0
 return g.peaks.reduce((best,[from,to,w])=>within(hour,from,to)?Math.max(best,w):best,1)
}
export const capacity=(vehicle,walking)=>walking||vehicle?.shape==='kick'?1:vehicle?.kind==='car'?3:2
// The same seed always packs the same bag, so reopening the list cannot be
// used to fish for another order.
export function packOrder(shop,{hour,vehicle,walking,seed=0}){
 const g=goods[tradeOf(shop)]
 if(!g)return null
 const room=capacity(vehicle,walking)
 const fits=g.lines.filter(l=>l.load<=room)
 const now=hour==null?fits:fits.filter(l=>within(hour,l.from,l.to))
 const pool=now.length?now:fits
 const heavy=room===3?pool.filter(l=>l.load===3):[]
 const from=heavy.length&&seed%2===0?heavy:pool
 const line=from[Math.abs(seed*7+3)%from.length],note=notes[Math.abs(seed*5+shop.id.length)%notes.length]
 return {icon:g.icon,ar:line.ar,en:line.en,trait:line.trait,load:line.load,note:{ar:note[0],en:note[1]}}
}
// Five stars for a careful, timely handover. The pay and the tip are fixed;
// stars only build the courier's reputation.
export function service(job){
 const left=job.remaining/job.offer.limit,trait=job.offer.cargo?.trait
 let stars=5
 if(left<.12)stars--
 if((trait==='hot'||trait==='cold')&&left<.3)stars--
 if(job.unsafe)stars-=trait==='fragile'?2:1
 return Math.max(1,stars)
}
