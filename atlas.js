import {gap,pin,onMap,onLine} from './wayfinding.js'
import {findStreet} from './sandalaStreets.js'
import {yardFootprint} from './liwanYard.js'
import {deliveryPin,legColor} from './deliveryMap.js'
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const groupColor={farmland:'#46573c',residential:'#34434b',forest:'#214b40',scrub:'#374e40',park:'#326552',pitch:'#488061',industrial:'#474956',school:'#4a5259',parking:'#4d595e'}
function outline(c,ring){
 c.moveTo(...ring[0])
 for(let i=1;i<ring.length;i++)c.lineTo(...ring[i])
}
function polygon(c,shape){
 c.beginPath();outline(c,shape.points)
 for(const hole of shape.holes||[])outline(c,hole)
 c.fill('evenodd')
}
function road(c,r,color,width){
 c.lineWidth=width;c.strokeStyle=color;c.beginPath();outline(c,r.points);c.stroke()
}
function base(c,geo,k){
 c.lineCap='round';c.lineJoin='round'
 const [l,t,r,b]=geo.playable
 c.fillStyle='#233c3c';c.fillRect(l,t,r-l,b-t)
 c.save();c.beginPath();c.rect(l,t,r-l,b-t);c.clip()
 for(const land of geo.landuse){
   c.fillStyle=groupColor[land.kind]||'#33474a'
   polygon(c,land);c.strokeStyle='#ffffff19';c.lineWidth=.7/k;c.stroke()
 }
 c.fillStyle='#a8b6c163'
 for(const house of geo.buildings)polygon(c,house)
 if(geo.village){
   c.setLineDash([5/k,5/k])
   road(c,{points:geo.village.ring},'#ffcd8aab',1.4/k)
   c.setLineDash([])
 }
 for(const s of geo.roads)if(s.section==='yard'){
   c.fillStyle='#85887c';polygon(c,s);road(c,s,'#85887c',7.3)
   c.fillStyle='#c0c3b9';polygon(c,yardFootprint)
 }
 for(const s of geo.roads)if(s.section!=='yard')road(c,s,'#17212a',Math.max(1.6/k,s.width)+1.7/k)
 for(const s of geo.roads){
   if(s.section==='yard')continue
   const paved=s.surface==='asphalt'
   road(c,s,paved?'#d5e2e5':s.surface==='path'?'#84918c':'#d69e61',Math.max((paved?1.65:1.2)/k,s.width))
 }
 for(const e of geo.exclusions||[]){c.fillStyle='#14202a';c.beginPath();outline(c,e);c.fill()}
 if(geo.village){
   for(const {x,z,r} of geo.village.circles){
     c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fillStyle='#56784f';c.fill()
   }
   for(const way of geo.roads){
     if(!way.oneway||k<.8)continue
     let next=way.roundabout?8:15
     for(let i=1;i<way.points.length;i++){
       const [a,b]=way.points[i-1],dx=way.points[i][0]-a,dz=way.points[i][1]-b,len=Math.hypot(dx,dz)
       while(next<len){
         c.save();c.translate(a+dx*next/len,b+dz*next/len);c.rotate(Math.atan2(dz,dx))
         c.scale(1/k,1/k);c.fillStyle='#194758'
         c.beginPath();c.moveTo(4.7,0);c.lineTo(-3,-3.4);c.lineTo(-1.7,0);c.lineTo(-3,3.4);c.fill();c.restore()
         next+=way.roundabout?22:42
       }
       next-=len
     }
   }
 }
 c.restore();c.lineWidth=1.1/k;c.strokeStyle='#b3d7da91';c.setLineDash([5/k,7/k]);c.strokeRect(l,t,r-l,b-t);c.setLineDash([])
}
export function viewport(width,height,focus,k){
 return {
   screen:(x,z)=>[width/2+k*(x-focus.x),height/2+k*(z-focus.z)],
   point:(x,y)=>[(x-width/2)/k+focus.x,(y-height/2)/k+focus.z]
 }
}
const dot=(c,x,y,r,fill,stroke='#101e2a')=>{
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()
 c.lineWidth=1.8;c.strokeStyle=stroke;c.stroke()
}
const service=s=>['facility','start','race','garage','delivery','lookout','trail'].includes(s.kind)
const distance=d=>d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m'
export function createAtlas(state){
 const {geo,p,net,t}=state
 const layers={facilities:state.facilities,stops:state.stops,local:state.local,shops:state.shops,entries:state.entries,streets:state.streets,video:state.video.chapters}
 let stops=state.stops
 const label=s=>t(s.ar,s.en)
 const cache=document.createElement('canvas')
 const [l,u,r,b]=geo.playable
 const cacheScale=.85,levels=[1,2,.5]
 let level=0
 document.getElementById('radarZoom').textContent='1×'
 function zoomRadar(){
   level=(level+1)%levels.length
   return levels[level]+'×'
 }
 function cacheMap(){
   cache.width=Math.ceil((r-l)*cacheScale)+2;cache.height=Math.ceil((b-u)*cacheScale)+2
   const c=cache.getContext('2d')
   c.scale(cacheScale,cacheScale);c.translate(-l,-u);base(c,geo,cacheScale)
 }
 cacheMap()
 function streetLabels(c,screen,k,w,h,selected){
   if(k<.52)return
   const boxes=[...stops,p].map(s=>[...screen(s.x,s.z),16,16])
   if(selected){
     const [x,y]=screen(selected.x,selected.z)
     boxes.push([x,y-36,78,19])
   }
   c.save()
   c.font='bold '+(k>1.35?14:12)+'px Cairo,Arial'
   c.strokeStyle='#102030';c.lineWidth=4;c.lineJoin='round';c.fillStyle='#faf4df'
   for(const s of layers.streets){
     if(s===selected)continue
     const text=label(s),half=c.measureText(text).width/2
     if(s.meters*k<half*2+12)continue
     for(const u of [.5,.24,.76,.38,.62,.12,.88]){
       const q=onLine(s.points,s.meters*u)
       let angle=Math.atan2(-Math.cos(q.a),-Math.sin(q.a))
       if(Math.abs(angle)>Math.PI/2)angle-=Math.sign(angle)*Math.PI
       const dx=Math.abs(Math.cos(angle))*half+10,dy=Math.abs(Math.sin(angle))*half+11
       const [x,y]=screen(q.x,q.z)
       if(x<dx||x>w-dx||y<dy+35||y>h-dy-27)continue
       if(boxes.some(([a,b,r,t])=>Math.abs(a-x)<r+dx&&Math.abs(b-y)<t+dy))continue
       c.save();c.translate(x,y);c.rotate(angle)
       c.strokeText(text,0,0);c.fillText(text,0,0);c.restore()
       boxes.push([x,y,dx,dy]);break
     }
   }
   c.restore()
 }
 function paint(canvas,focus,k,full,selected){
   const c=canvas.getContext('2d')
   const w=full?canvas.clientWidth:canvas.width,h=full?canvas.clientHeight:canvas.height
   if(!w||!h)return
   const dpr=full?Math.min(devicePixelRatio||1,2):1
   if(full){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
   c.setTransform(dpr,0,0,dpr,0,0)
   c.fillStyle='#101d27';c.fillRect(0,0,w,h)
   const {screen}=viewport(w,h,focus,k)
   c.save();c.translate(w/2,h/2);c.scale(k,k);c.translate(-focus.x,-focus.z)
   if(full)base(c,geo,k)
   else c.drawImage(cache,l,u,cache.width/cacheScale,cache.height/cacheScale)
   if(full&&selected?.kind==='street'){
     c.lineCap='round';c.lineJoin='round'
     road(c,selected,'#0d263e',10/k)
     road(c,selected,'#46dcef',6/k)
   }
   if(full&&selected?.kind==='video'){
     c.lineCap='round';c.lineJoin='round'
     road(c,state.video,'#0d263e',7/k)
     road(c,state.video,'#52cfbf',3.5/k)
     for(let i=selected.index;i<state.video.sections.length;i++){
       if(i>selected.index&&state.video.chapters.includes(state.video.stops[i]))break
       road(c,state.video.sections[i],'#ffad4e',5/k)
     }
   }
   if(state.preview&&state.preview!==state.route&&!full){
     road(c,state.preview,'#173143',6/k)
     road(c,state.preview,'#62d7cb',3.5/k)
   }
   if(full&&state.job){
     // Upcoming drop-offs are previews. Keep the active line solid.
     c.save()
     c.setLineDash([7/k,5/k]);c.lineCap='round'
     for(const leg of state.job.offer.legs.slice(state.job.index+1)){
       road(c,leg.path,'#0c1c2c',5/k)
       road(c,leg.path,'#ffc47a',2.75/k)
     }
     c.restore()
   }
   if(state.route){
     c.lineCap='round';c.lineJoin='round'
     road(c,state.route,'#19222dd1',7/k)
     road(c,state.route,state.job?legColor(state.job):'#ffd155',4/k)
   }
   c.restore()
   c.textAlign='center';c.textBaseline='middle'
   if(full&&geo.village){
     streetLabels(c,screen,k,w,h,selected)
     const markers=[]
     for(const s of geo.roads){
       if(s.ref!=='60'||s.roundabout)continue
       const [x,z]=s.points[Math.floor(s.points.length/2)]
       const [a,b]=screen(x,z)
       if(a<60||a>w-37||b<65||b>h-46||markers.some(y=>Math.abs(y-b)<142))continue
       const obstacles=[...stops,p]
       if(obstacles.some(o=>gap(o,{x,z})*k<37))continue
       markers.push(b)
       c.fillStyle='#a43835';c.strokeStyle='#eee9dc';c.lineWidth=1.4
       c.beginPath();c.roundRect(a-14,b-10,28,20,4);c.fill();c.stroke()
       c.fillStyle='#fff';c.font='bold 13px Arial';c.fillText('60',a,b+1)
     }
   }
   if(full&&selected?.kind==='shop'&&gap(selected,selected.stop)*k>15){
     const [a,b]=screen(selected.stop.x,selected.stop.z)
     c.save()
     c.beginPath();c.moveTo(...screen(selected.x,selected.z));c.lineTo(a,b)
     c.lineWidth=2.4;c.strokeStyle='#0c2133';c.stroke()
     c.strokeStyle='#57edff';c.setLineDash([3,3]);c.stroke()
     c.restore()
     dot(c,a,b,5,'#57edff')
   }
   for(let i=stops.length-1;i>=0;i--){
     const s=stops[i],[x,y]=screen(s.x,s.z),hot=selected===s
     const color=s.kind==='entry'?'#d8b6ff':s.provisional?'#edc17d':s.kind==='shop'?'#84e3b1':s.decor?'#ffda81':service(s)?'#ff9146':'#7cdbe7'
     if(x<-20||y<-20||x>w+20||y>h+20)continue
     if(full){
       dot(c,x,y,hot?13:9.5,hot?'white':color)
       c.fillStyle='#0d2533';c.font='bold 11px Arial';c.fillText(String(i+1),x,y+.5)
     }else dot(c,x,y,4.8,color)
   }
   if(state.trail>0)for(let i=state.trail;i<state.gates.length;i++){
     const s=state.gates[i];dot(c,...screen(s.x,s.z),5,'#fff4ae')
   }
   if(full&&state.job){
     const legs=state.job.offer.legs
     for(let i=state.job.index+1;i<legs.length;i++){
       const {x,z}=legs[i].site.stop
       const [a,b]=screen(x,z)
       dot(c,a,b,11,'#142331','#ffb054')
       c.fillStyle='#ffcc90';c.font='bold 12px Arial'
       c.fillText(String(i+(legs[0].pickup?0:1)),a,b+1)
     }
   }
   if(selected&&full){
     const [x,y]=screen(selected.x,selected.z)
     const text=label(selected)
     c.font='900 13px Cairo,Arial'
     const width=Math.min(w-10,c.measureText(text).width+22)
     c.fillStyle='#051524f5'
     const mid=clamp(x,width*.5+4,w-width*.5-4)
     const aboveRoad=selected.kind==='shop'&&selected.stop.z<selected.z&&gap(selected,selected.stop)*k>15
     const labelY=y+(aboveRoad&&y+58<h?36:-36)
     c.beginPath();c.roundRect(mid-width*.5,labelY-16,width,31,5);c.fill()
     c.fillStyle='white';c.fillText(text,mid,labelY,Math.max(width-15,1))
   }
   if(state.goal){
     const [x,y]=screen(state.goal.x,state.goal.z)
     const radius=state.job?Math.max(12,Math.min(w,h)/2-21):78
     const m=full||canvas.dataset.phoneMap!==undefined?1:Math.min(1,radius/Math.hypot(x-w/2,y-h/2))
     const a=w/2+(x-w/2)*m,b=h/2+(y-h/2)*m
     if(state.job)deliveryPin(c,state.job,a,b,full?1.24:.83)
     else dot(c,a,b,7,'#ffca35')
   }
   for(const unit of state.patrol.markers()){
     const [a,b]=screen(unit.x,unit.z)
     dot(c,a,b,6,'#205ad7','#fff')
     dot(c,a,b,3,'#ef414e','#ef414e')
   }
   for(const friend of state.peers?.()||[]){
     const [a,b]=screen(friend.x,friend.z)
     dot(c,a,b,full?8:6,'#b98cff','#fff')
     if(!full)continue
     c.save();c.textAlign='center';c.font='800 12px Cairo,Arial';c.lineWidth=3.5
     c.strokeStyle='#0c1b29';c.strokeText(friend.n,a,b-16);c.fillStyle='#e6d8ff';c.fillText(friend.n,a,b-16);c.restore()
   }
   if(state.parked&&!state.onFootOnly){
     const [x,y]=screen(state.parked.x,state.parked.z)
     dot(c,x,y,10,'#152433','#92e2ca')
     c.save();c.textAlign='center';c.fillStyle='#92e2ca';c.font='bold 12px Arial'
     c.fillText('P',x,y+4);c.restore()
   }
   c.save();c.translate(...screen(p.x,p.z));c.rotate(-p.a)
   c.beginPath();c.moveTo(0,-13);c.lineTo(9,11);c.lineTo(0,7);c.lineTo(-9,11);c.closePath()
   c.strokeStyle='#0c2230';c.lineWidth=5;c.stroke();c.fillStyle='#00e5ff';c.fill()
   c.strokeStyle='white';c.lineWidth=1.3;c.stroke();c.restore()
   const nx=full?w-28:w/2
   dot(c,nx,full?28:14,12,'#10222e','#c2ebec')
   c.fillStyle='#fff';c.font='bold 12px Arial';c.fillText('N',nx,full?28:14)
   if(full){
     const metres=[10,20,50,100,200,500,1000].find(m=>m*k>56)||1000
     c.fillStyle='#ffffff';c.fillRect(18,h-15,k*metres,3);c.textAlign='left'
     c.strokeStyle='#10222e';c.lineWidth=3;c.strokeText(distance(metres),18,h-28);c.fillText(distance(metres),18,h-28)
   }
 }
 function mini(canvas){paint(canvas,p,.69*levels[level],false)}
 function open({panel,close,dispose},layer){
   const button=(key,name,style='')=>'<button data-nav="'+key+'" class="'+style+'">'+name+'</button>'
   const select=(id,items,current)=>'<select aria-label="'+items[0]+'" data-opt="'+id+'">'+items[1].map(([v,text])=>'<option value="'+v+'" '+(v===current?'selected':'')+'>'+text+'</option>').join('')+'</select>'
   const o=state.life.profile
   const climate=`<details class="village-now">
      <summary aria-label="${t('طقس صندلة ومواقيت الأذان','Sandala weather and prayer times')}">
        <bdi data-local="time"></bdi><span data-local="weather"></span><span data-local="next"></span>
      </summary>
      <div class="village-report">
        <strong data-local="date"></strong>
        <div><span data-local="status"></span> · <a dir="ltr" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo ↗</a></div>
        <div data-local="sun"></div>
        <div data-local="prayers"></div>
        <label><input type="checkbox" data-local="adhan">${t('صوت الأذان','Adhan audio')}<small data-local="audio"></small></label>
        <small>${t('مواقيت محسوبة بطريقة رابطة العالم الإسلامي، وقد تختلف عن أذان المسجد.','Calculated by the Muslim World League method. Mosque times may vary.')}</small>
        <a href="https://mawaqit.net/en/masjid-omar-ibn-al-khattab-sandala-19353-palestine" target="_blank" rel="noopener noreferrer">${t('جدول مسجد عمر بن الخطاب في صندلة','Omar Ibn Al Khattab Mosque timetable')} ↗</a>
      </div></details><div class="district-env">`+
    select('season',[t('الفصل','Season'),[['now',t('فصل البلد','Season')],['spring',t('الربيع','Spring')],['summer',t('الصيف','Summer')],['autumn',t('الخريف','Autumn')],['winter',t('الشتاء','Winter')]]],o.season)+
    select('weather',[t('الطقس','Weather'),[['now',t('طقس حي','Live sky')],['clear',t('صحو','Clear')],['cloudy',t('غائم','Clouds')],['fog',t('ضباب','Fog')],['rain',t('مطر','Rain')]]],o.weather)+
    select('clock',[t('الوقت','Time'),[['now',t('وقت البلد','Local')],['live',t('وقت متحرّك','Cycle')],['6',t('شروق','Dawn')],['9',t('الصباح','Morning')],['13',t('الظهيرة','Midday')],['17.7',t('غروب','Sunset')],['22',t('الليل','Night')]]],o.clock)+'</div>'
   panel('district',t('صندلة  /  خريطة العالم','Sandala  /  World map'),
     '<div class="atlas"><div class="atlas-view"><canvas aria-label="'+t('اختر طريقًا لتحديد الوجهة','Select a road for directions')+'"></canvas><div class="atlas-pad">'+
     button('in','+')+button('out','−')+button('center','◎')+button('fit','⛶')+'</div>'+button('arrival',t('جولة من طريق 60','Ride in from Route 60'),'atlas-arrival')+
     button('walk',state.parked?t('عُد إلى الدراجة','Return to bike'):t('ترجّل وامشِ','Explore on foot'),'atlas-walk')+'<span class="atlas-coords" dir="ltr"></span></div>'+
     '<aside>'+climate+'<div class="atlas-place"></div><div class="atlas-tools">'+button('gps',t('ارسم المسار','Navigate'),'primary')+button('jump',t('انتقال','Go there'))+button('view',t('مشاهدة','View'))+'</div>'+
     '<div class="atlas-tools">'+button('reset',t('استعادة','Recover'))+button('clear',state.job?t('إلغاء الطلب','Cancel order'):t('إلغاء المسار','Clear route'))+button('home',t('الرئيسية','Home'))+'</div>'+
     '<div class="atlas-tools atlas-filter">'+button('stops',t('المحطات','Stops'))+button('facilities',t('المرافق','Facilities'))+button('video',t('الفيديو','Video'))+button('streets',t('الشوارع','Streets'))+button('entries',t('المداخل','Entries'))+button('local',t('البلد','Local'))+button('shops',t('المحلات','Shops'))+'</div>'+
     '<div class="atlas-list"></div><div class="atlas-legend"><span></span>'+
     ' <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a></div></aside></div>')
   const el=/** @type {HTMLElement} */ (document.querySelector('.atlas')),canvas=el.querySelector('canvas')
   const list=el.querySelector('.atlas-list'),info=el.querySelector('.atlas-place')
   const min=()=>Math.min(canvas.clientWidth/(r-l+90),canvas.clientHeight/(b-u+90))
   let k=Math.max(min(),Math.min(canvas.clientWidth/850,canvas.clientHeight/680)),focus={x:p.x,z:p.z},drag
   const goal=state.goal?.site
   const active=layer?layers[layer]?.[0]:goal?.kind==='video'?state.video.chapterFor(goal):goal
   const initial=active?.kind==='street'?'streets':Object.keys(layers).find(key=>layers[key].includes(active))||'stops'
   let selected=active||state.stops.find(s=>s.id==='fields')||state.stops[0]
   const repaint=()=>{
     paint(canvas,focus,k,true,selected)
     const {lat,lon}=pin(geo.origin,focus.x,focus.z)
     el.querySelector('.atlas-coords').textContent=lat.toFixed(5)+'° N  ·  '+lon.toFixed(5)+'° E'
   }
   function show(s,follow=true){
     selected=s
     if(follow)focus={x:s.x,z:s.z}
     info.replaceChildren()
     const title=document.createElement('b'),subtitle=document.createElement('small')
     title.textContent=label(s)
     const path=net.route(p.x,p.z,s.stop,p.a)
     if(stops===layers.video){
       const ride=el.querySelector('.atlas-arrival')
       ride.setAttribute('data-nav',s.kind==='video'?'videoride':'arrival')
       ride.textContent=s.kind==='video'?t('جولة الفيديو','Video ride')+'  \u2066▶ '+s.time+'\u2069':t('جولة من طريق 60','Ride in from Route 60')
     }
     subtitle.textContent=path?'\u2066'+distance(path.meters)+'\u2069 · '+(service(s)?t('نشاط في اللعبة','Game activity'):s.id==='pin'?t('طريق محدد','Road pin'):t('إلى أقرب طريق مناسب','To nearby road')):t('لا يوجد اتصال طرقي','Disconnected road')
     if(s.kind==='facility')subtitle.textContent=(path?distance(path.meters)+' · ':'')+t('مرفق خيالي · اركن واضغط E للدخول','Fictional · Park and press E to enter')
     if(s.kind==='entry'&&path)subtitle.textContent='\u2066'+distance(path.meters)+'\u2069 · '+(s.surface==='asphalt'?t('طريق معبّد','Paved road'):t('مسار زراعي','Farm track'))
     if(s.kind==='video'){
       subtitle.textContent='\u2066'+s.time+' / 18:04\u2069 · '+t('مسار تقريبي من الفيديو','Approximate film route')
     }else if(s.kind==='street'){
       const {lat,lon}=pin(geo.origin,s.x,s.z)
       const coord=lat.toFixed(6)+','+lon.toFixed(6)
       subtitle.textContent=path?distance(path.meters)+' · ':t('غير متصل · ','Disconnected · ')
       for(const [name,url] of [['Google','https://www.google.com/maps/search/?api=1&query='+coord],['Apple','https://maps.apple.com/?ll='+coord+'&z=18']]){
         const ref=document.createElement('a')
         ref.href=url;ref.rel='noopener noreferrer';ref.target='_blank';ref.dir='ltr'
         ref.textContent=name+' ↗'
         subtitle.append(ref,' ')
       }
     }else if(s.kind==='pin'&&path){
       const street=findStreet(geo,s.stop)
       if(street)subtitle.textContent=distance(path.meters)+' · '+label(street)
     }else if(s.corrected==='second-junction'){
       subtitle.textContent=(path?distance(path.meters)+' · ':'')+
         t('يمينًا بعد الانعطاف يسارًا من المفرق الثاني · موضع تقريبي','Right after the left turn at junction 2 · Approx.')
     }else if(s.provisional){
       subtitle.textContent=t('موقع مؤقت داخل اللعبة · غير مؤكّد','Temporary game location · Unverified')
     }else if(s.kind==='shop'){
       const ref=document.createElement('a')
       ref.href=s.source;ref.rel='noopener noreferrer';ref.target='_blank';ref.dir='ltr'
       ref.textContent='Google Maps ↗'
       ref.title=s.area||s.lat.toFixed(6)+', '+s.lon.toFixed(6)
       subtitle.textContent=(path?'\u2066'+distance(path.meters)+'\u2069 · ':'')+
         (s.corrected==='opposite'?t('الجهة المقابلة للدبوس · ','Opposite the listing pin · '):
           s.translated?t('اسم مترجم · ','Translated · '):'')
       subtitle.append(ref)
     }
     info.append(title,subtitle)
     el.querySelector('[data-nav=gps]').toggleAttribute('disabled',!path)
     Array.from(list.children).forEach((item,i)=>item.classList.toggle('current',stops[i]===s))
     repaint()
   }
   function showLayer(key,first=false){
    stops=layers[key]
    if(key==='streets')k=Math.max(k,Math.min(1.9,canvas.clientWidth/550))
    if(key==='video')k=Math.min(canvas.clientWidth/545,canvas.clientHeight/720)
    list.replaceChildren()
    const ride=el.querySelector('.atlas-arrival')
    ride.setAttribute('data-nav',key==='shops'?'marketride':key==='streets'?'streetride':'arrival')
    ride.textContent=key==='shops'?t('جولة المحلات','Market ride'):key==='streets'?t('جولة شوارع صندلة','Street ride'):t('جولة من طريق 60','Ride in from Route 60')
    el.querySelectorAll('.atlas-filter button').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-nav')===key)))
    el.querySelector('.atlas-legend span').textContent=key==='shops'?
      t('مواقع تقريبية. الواجهات ومهام التوصيل من تصميم اللعبة. اختر مشاهدة لاستلام طلب.','Approximate locations. Facades and deliveries are illustrative. Choose View for an order.'):
      key==='facilities'?t('مرافق خيالية داخل اللعبة. اختر المسار للقيادة أو انتقل إلى الشارع أمام المدخل.','Fictional sites. Navigate or travel to the road outside the entrance.'):
      key==='video'?t('اختر وقتًا ثم اضغط جولة الفيديو. البرتقالي للمقطع المختار، والأخضر للجولة الكاملة.','Select a time and press Video ride. Orange marks this chapter, green the full ride.'):
      key==='streets'?t('الأزرق يحدّد مقطع الشارع. حدود المقاطع والوصلات تقديرية.','Blue marks the street section. Extents and links are approximate.'):
      key==='entries'?t('النقاط عند تقاطع الطرق مع حدود القرية المرسومة.','Roads crossing the mapped village boundary.'):
      key==='local'?t('الواجهات تقريبية. المشتل من Overture · Meta · CDLA 2.0.','Illustrative designs. Nursery from Overture · Meta · CDLA 2.0.'):
      t('البرتقالي للأنشطة الخيالية والأزرق للمواقع المرسومة.','Orange game stops and blue mapped sites.')
    stops.forEach((s,i)=>{
     const item=document.createElement('button')
     const id=document.createElement('span'),name=document.createElement('b'),d=document.createElement('bdi')
     const meters=s.kind==='facility'||s.kind==='shop'||s.kind==='street'?net.route(p.x,p.z,s.stop,p.a)?.meters:gap(p,s.stop)
     id.textContent=i+1;name.textContent=label(s);d.textContent=meters==null?'—':distance(meters)
     if(s.kind==='video')d.textContent=s.time
     if(service(s))item.className='gamepoint'
     if(s.kind==='shop')item.className='shop-pin'
     if(s.provisional){item.classList.add('provisional');name.textContent+=t(' · مؤقت',' · Est.')}
     if(s.kind==='entry')item.className='entry-pin'
     if(s.decor&&s.kind!=='shop')item.className='local-pin'
     if(state.seen(s.id))name.textContent+=' ✓'
     item.append(id,name,d);item.onclick=()=>show(s);list.append(item)
    })
    show(first?selected:stops[0],!first)
    if(key==='video'){focus={x:-22,z:60};repaint()}
   }
   showLayer(initial,true)
   if(layer)show(selected)
   if(state.job&&state.route){
     const points=[...state.route.points,...state.job.offer.legs.slice(state.job.index+1).flatMap(s=>s.path.points)]
     const xs=points.map(q=>q[0]),zs=points.map(q=>q[1])
     const x0=Math.min(...xs),z0=Math.min(...zs),x1=Math.max(...xs),z1=Math.max(...zs)
     focus={x:(x0+x1)/2,z:(z0+z1)/2}
     k=Math.max(min(),Math.min(3,(canvas.clientWidth-136)/Math.max(x1-x0,1),(canvas.clientHeight-158)/Math.max(z1-z0,1)))
     el.querySelector('.atlas-legend span').textContent=t('الطرد للاستلام والعلم للتسليم. الخط المتقطّع يبيّن المحطات التالية.','Parcel for pickup, flag for delivery. Dashes show later stops.')
     repaint()
   }
   function zoom(factor,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
     const next=clamp(k*factor,min(),6)
     focus.x+=(x-canvas.clientWidth/2)*(1/k-1/next)
     focus.z+=(y-canvas.clientHeight/2)*(1/k-1/next)
     k=next;repaint()
   }
   canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.35:1/1.35,e.offsetX,e.offsetY)}
   canvas.onpointerdown=e=>{
     canvas.setPointerCapture(e.pointerId)
     drag={x:e.clientX,y:e.clientY,focus:{...focus},moved:false,id:e.pointerId}
   }
   canvas.onpointermove=e=>{
     if(drag?.id!==e.pointerId)return
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     if(!drag.moved&&Math.hypot(dx,dy)<5)return
     drag.moved=true
     focus={x:clamp(drag.focus.x-dx/k,l,r),z:clamp(drag.focus.z-dy/k,u,b)};repaint()
   }
   canvas.onpointerup=e=>{
     if(drag?.id!==e.pointerId||drag.moved)return
     drag=null
     const [x,z]=viewport(canvas.clientWidth,canvas.clientHeight,focus,k).point(e.offsetX,e.offsetY)
     const s=stops.slice().sort((a,b)=>gap(a,{x,z})-gap(b,{x,z}))[0]
     if(s&&gap(s,{x,z})*k<15)return show(s)
     if(!onMap(geo,x,z))return
     const stop=net.project(x,z)
     if(!stop||!state.safe(stop.x,stop.z)){state.toast(t('اختر نقطة أخرى على طريق آمن','Pick another safe road point'));return}
     show({id:'pin',kind:'pin',stop,x:stop.x,z:stop.z,ar:'وجهتي',en:'My pin'})
   }
   el.onchange=e=>{
     if(!(e.target instanceof HTMLSelectElement))return
     const key=e.target.dataset.opt
     if(key)state.life.change(key,e.target.value)
   }
   el.onclick=e=>{
     if(!(e.target instanceof Element))return
     const key=e.target.closest('[data-nav]')?.getAttribute('data-nav')
     if(!key)return
     if(Object.hasOwn(layers,key)){showLayer(key);return}
     if(key==='in'||key==='out')return zoom(key==='in'?1.7:1/1.7)
     if(key==='fit'){k=min();focus={x:(l+r)/2,z:(u+b)/2};repaint();return}
     if(key==='center'){focus={x:p.x,z:p.z};k=Math.max(k,1);repaint();return}
     close()
     state.command(key,selected)
   }
   const observer=new ResizeObserver(()=>{k=Math.max(k,min());repaint()})
   const unbind=state.life.bind(el)
   observer.observe(canvas);dispose(()=>{unbind();observer.disconnect()})
 }
 // Share the cached geographic layer with Sandala OS, drawing markers in
 // screen pixels so hit targets stay legible at any zoom.
 function phoneMap(canvas,focus,k,places){
   const w=canvas.width,h=canvas.height
   paint(canvas,focus,k,false)
   const c=canvas.getContext('2d'),v=viewport(w,h,focus,k)
   for(const site of places){
     const [x,y]=v.screen(site.x,site.z)
     if(x<0||y<0||x>w||y>h||gap(site,p)*k<17||site.id==='parked')continue
     dot(c,x,y,site.id==='parked'?11:7,site.id==='parked'?'#95baff':site.kind==='shop'?'#7cedb2':'#ffb85d')
   }
   return v
 }
 return {open,mini,zoomRadar,phoneMap}
}
