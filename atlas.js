import {gap,pin,onMap} from './wayfinding.js'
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
 if(geo.entries){
   c.beginPath();outline(c,geo.entries.ring)
   c.setLineDash([6/k,4/k]);c.strokeStyle='#95e9d1bb';c.lineWidth=1.25/k;c.stroke();c.setLineDash([])
 }
 for(const s of geo.roads)road(c,s,'#17212a',Math.max(1.6/k,s.width)+1.7/k)
 for(const s of geo.roads){
   const paved=s.surface==='asphalt'
   road(c,s,paved?'#d5e2e5':s.surface==='path'?'#84918c':'#d69e61',Math.max((paved?1.65:1.2)/k,s.width))
 }
 if(k>=1.2)for(const s of geo.roads){
   if(!s.oneway)continue
   let run=14
   for(let i=1;i<s.points.length;i++){
     const [a,b]=s.points[i-1],[x,z]=s.points[i],l=Math.hypot(x-a,z-b)
     for(;run<l;run+=31){
       c.save();c.translate(a+run*(x-a)/l,b+run*(z-b)/l)
       c.rotate(Math.atan2(z-b,x-a));c.scale(1/k,1/k)
       c.beginPath();c.moveTo(-3,-2.3);c.lineTo(3,0);c.lineTo(-3,2.3);c.closePath()
       c.fillStyle='#425364';c.fill();c.restore()
     }
     run-=l
   }
 }
 for(const e of geo.exclusions||[]){c.fillStyle='#14202a';c.beginPath();outline(c,e);c.fill()}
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
const service=s=>['start','race','garage','delivery','lookout','trail','storefront'].includes(s.kind)
const distance=d=>d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m'
export function createAtlas(state){
 const {geo,p,stops,net,t,shops=[],entries=[],local=[]}=state
 const layers={stops,entries,shops,local}
 const nearby=[...stops,...entries]
 let places=stops
 const label=s=>t(s.ar,s.en)
 const cache=document.createElement('canvas')
 const [l,u,r,b]=geo.playable
 const miniScale=Math.min(.74,2048/Math.max(r-l,b-u))
 const zooms=[1,2,.5]
 let level=0
 function cacheMap(){
   cache.width=Math.ceil((r-l)*miniScale)+2;cache.height=Math.ceil((b-u)*miniScale)+2
   const c=cache.getContext('2d')
   c.scale(miniScale,miniScale);c.translate(-l,-u);base(c,geo,miniScale)
 }
 cacheMap()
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
   else c.drawImage(cache,l,u,cache.width/miniScale,cache.height/miniScale)
   if(state.route){
     c.lineCap='round';c.lineJoin='round'
     road(c,state.route,'#19222dd1',7/k)
     road(c,state.route,'#ffd155',4/k)
   }
   c.restore()
   c.textAlign='center';c.textBaseline='middle'
   const marks=full?places:k>=1?nearby.concat(local):nearby
   for(let i=marks.length-1;i>=0;i--){
     const s=marks[i],[x,y]=screen(s.x,s.z),hot=selected===s
     const color=s.local?'#ffdc73':s.kind==='storefront'?'#77e0af':s.kind==='entry'?'#d7c1ff':service(s)?'#ff9146':'#7cdbe7'
     if(x<-20||y<-20||x>w+20||y>h+20)continue
     if(full){
       dot(c,x,y,hot?13:9.5,hot?'white':color)
       c.fillStyle='#0d2533';c.font='bold 11px Arial';c.fillText(String(i+1),x,y+.5)
     }else if(['garage','race','trail','entry'].includes(s.kind)){
       dot(c,x,y,8.7,color)
       c.fillStyle='#0c2230';c.font='900 12px Arial'
       c.fillText(({garage:'G',race:'⚑',trail:'◆',entry:'↟'})[s.kind],x,y+.8)
     }else dot(c,x,y,4.8,color)
   }
   if(state.trail>0)for(let i=state.trail;i<state.gates.length;i++){
     const s=state.gates[i];dot(c,...screen(s.x,s.z),5,'#fff4ae')
   }
   if(selected&&full){
     const [x,y]=screen(selected.x,selected.z)
     const text=label(selected)
     c.font='900 13px Cairo,Arial'
     const width=c.measureText(text).width+22
     c.fillStyle='#051524f5'
     const mid=clamp(x,width*.5+Math.min(63,w*.24),w-width*.5-4)
     const top=y>57?y-52:y+19
     if(x>=0&&y>=0&&x<=w&&y<=h){
       c.beginPath();c.roundRect(mid-width*.5,top,width,31,5);c.fill()
       c.fillStyle='white';c.fillText(text,mid,top+16)
     }
   }
   if(state.goal){
     const [x,y]=screen(state.goal.x,state.goal.z)
     const m=full?1:Math.min(1,78/Math.hypot(x-w/2,y-h/2))
     dot(c,w/2+(x-w/2)*m,h/2+(y-h/2)*m,7,'#ffca35')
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
 function mini(canvas){paint(canvas,p,miniScale*zooms[level],false)}
 function cycle(){
   level=(level+1)%zooms.length
   return zooms[level]
 }
 function open({panel,close,dispose}){
   places=state.goal?.site?.local?local:state.goal?.site?.kind==='storefront'?shops:state.goal?.site?.kind==='entry'?entries:stops
   const button=(key,name,style='')=>'<button data-nav="'+key+'" class="'+style+'">'+name+'</button>'
   const select=(id,items,current)=>'<select aria-label="'+items[0]+'" data-opt="'+id+'">'+items[1].map(([v,text])=>'<option value="'+v+'" '+(v===current?'selected':'')+'>'+text+'</option>').join('')+'</select>'
   const {options:o}=state
   const climate='<div class="district-env">'+
    select('season',[t('الفصل','Season'),[['spring',t('الربيع','Spring')],['summer',t('الصيف','Summer')],['autumn',t('الخريف','Autumn')],['winter',t('الشتاء','Winter')]]],o.season)+
    select('weather',[t('الطقس','Weather'),[['clear',t('صحو','Clear')],['cloudy',t('غائم','Clouds')],['fog',t('ضباب','Fog')],['rain',t('مطر','Rain')]]],o.weather)+
    select('clock',[t('الوقت','Time'),[['live',t('وقت متحرّك','Cycle')],['6',t('شروق','Dawn')],['9',t('الصباح','Morning')],['13',t('الظهيرة','Midday')],['17.7',t('غروب','Sunset')],['22',t('الليل','Night')]]],o.clock)+'</div>'
   panel('district',t('صندلة  /  خريطة العالم','Sandala  /  World map'),
     '<div class="atlas"><div class="atlas-view"><canvas aria-label="'+t('اختر طريقًا لتحديد الوجهة','Select a road for directions')+'"></canvas><div class="atlas-pad">'+
     button('in','+')+button('out','−')+button('center','◎')+button('fit','⛶')+'</div><span class="atlas-coords" dir="ltr"></span></div>'+
     '<aside>'+climate+'<div class="atlas-place"></div><div class="atlas-tools">'+button('gps',t('توجيه','Navigate'),'primary')+button('jump',t('انتقال','Go there'))+button('view',t('مشاهدة','View'))+'</div>'+
     '<div class="atlas-tools">'+button('reset',t('استعادة','Recover'))+button('clear',t('إلغاء المسار','Clear route'))+button('home',t('الرئيسية','Home'))+'</div>'+
     '<div class="atlas-tools atlas-filter" role="group" aria-label="'+t('نوع الوجهة','Destinations')+'">'+button('stops',t('المحطات','Stops'))+button('local',t('البلد','Local'))+button('entries',t('المداخل','Entries'))+button('shops',t('المحلات','Shops'))+'</div>'+
     '<div class="atlas-list"></div><div class="atlas-legend"><span></span>'+
     ' <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a></div></aside></div>')
   const el=/** @type {HTMLElement} */ (document.querySelector('.atlas')),canvas=el.querySelector('canvas')
   const list=el.querySelector('.atlas-list'),info=el.querySelector('.atlas-place')
   for(const [k,ar,en] of [['in','تكبير','Zoom in'],['out','تصغير','Zoom out'],['center','موقعي','My position'],['fit','عرض كامل المنطقة','Fit region']]){
     el.querySelector('[data-nav='+k+']').setAttribute('aria-label',t(ar,en))
   }
   const min=()=>Math.min(canvas.clientWidth/(r-l+90),canvas.clientHeight/(b-u+90))
   let k=Math.max(min(),Math.min(canvas.clientWidth/850,canvas.clientHeight/680)),focus={x:p.x,z:p.z},drag
   let selected=state.goal?.site||stops.find(s=>s.id==='fields')||stops[0]
   const paths=new Map()
   function pathTo(s){
     if(!paths.has(s))paths.set(s,net.route(p.x,p.z,s.stop))
     return paths.get(s)
   }
   // Leave space for the left toolbar, north marker and bottom scale.
   function fit(points){
     const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
     const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
     k=clamp(Math.min((canvas.clientWidth-134)/Math.max(x1-x0,1),(canvas.clientHeight-110)/Math.max(z1-z0,1)),min(),2)
     focus={x:(x0+x1)/2-15/k,z:(z0+z1)/2}
   }
   if(state.route)fit(state.route.points)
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
     const path=pathTo(s)
     const detail=s.local?(s.kind==='bus'?t('موقف حافلة','Bus stop'):t('موقع تقريبي','Approximate pin')):
       s.kind==='entry'?(s.paved?t('طريق معبّد','Paved road'):t('طريق زراعي','Farm track')):
       s.kind==='storefront'?t('توصيل طلبات','Local orders'):service(s)?t('نشاط في اللعبة','Game activity'):s.id==='pin'?t('طريق محدد','Road pin'):t('إلى أقرب طريق مناسب','To nearby road')
     subtitle.textContent=path?'\u2066'+distance(path.meters)+'\u2069 · '+detail:t('لا يوجد اتصال طرقي','Disconnected road')
     info.append(title,subtitle)
     el.querySelector('[data-nav=gps]').toggleAttribute('disabled',!path)
     Array.from(list.children).forEach((item,i)=>item.classList.toggle('current',places[i]===s))
     repaint()
   }
   function choices(){
    const stores=places===shops
    list.replaceChildren();list.scrollTop=0
    for(const [k,layer] of Object.entries(layers)){
      const tab=el.querySelector('[data-nav='+k+']')
      tab.setAttribute('aria-pressed',String(places===layer))
      tab.toggleAttribute('disabled',!layer.length)
    }
    el.querySelector('.atlas-legend span').textContent=places===local?
      t('مواقف من الخريطة وموقع تقريبي للمشتل. التصاميم توضيحية.','Mapped stops and approximate nursery location. Illustrative models.')+' Overture · Meta · CDLA 2.0':
      places===entries?
      t('نقاط تقاطع الطرق مع حدّ القرية المرسوم بالخط المتقطّع. اللافتات من تصميم اللعبة.','Road crossings of the dashed village boundary. Signs are illustrative.'):stores?
      t('محلات خيالية داخل اللعبة. اختر مشاهدة لاستلام طلب توصيل.','Fictional shops. Choose View to collect an order.'):
      t('البرتقالي لأنشطة اللعبة، والأزرق للمواقع المرسومة.','Orange game stops and blue mapped sites.')
    places.forEach((s,i)=>{
     const item=document.createElement('button')
     const id=document.createElement('span'),name=document.createElement('b'),d=document.createElement('bdi')
     const path=pathTo(s)
     id.textContent=i+1;name.textContent=label(s);d.textContent=path?distance(path.meters):'—'
     if(stores)item.className='merchant'
     else if(places===local)item.className='local-pin'
     else if(places===entries)item.className='crossing'
     else if(service(s))item.className='gamepoint'
     if(state.seen(s.id))name.textContent+=' ✓'
     item.append(id,name,d);item.onclick=()=>show(s);list.append(item)
    })
   }
   choices()
   show(selected,false)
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
     const s=places.slice().sort((a,b)=>gap(a,{x,z})-gap(b,{x,z}))[0]
     if(s&&gap(s,{x,z})*k<15)return show(s)
     if(!onMap(geo,x,z))return
     const stop=net.project(x,z)
     if(!stop||!state.safe(stop.x,stop.z)){state.toast(t('اختر نقطة أخرى على طريق آمن','Pick another safe road point'));return}
     show({id:'pin',kind:'pin',stop,x:stop.x,z:stop.z,ar:'وجهتي',en:'My pin'})
   }
   el.onchange=e=>{
     if(!(e.target instanceof HTMLSelectElement))return
     const key=e.target.dataset.opt
     if(key){o[key]=e.target.value;state.setClimate()}
   }
   el.onclick=e=>{
     if(!(e.target instanceof Element))return
     const key=e.target.closest('[data-nav]')?.getAttribute('data-nav')
     if(!key)return
     if(Object.hasOwn(layers,key)){
       places=layers[key]
       if(places===shops)k=Math.max(1.35,k)
       choices()
       if(places===entries||places===local){
         fit(places===entries?geo.entries.ring:local.map(s=>[s.x,s.z]))
         show(places[0],false)
       }else show(places[0])
       return
     }
     if(key==='in'||key==='out')return zoom(key==='in'?1.7:1/1.7)
     if(key==='fit'){k=min();focus={x:(l+r)/2,z:(u+b)/2};repaint();return}
     if(key==='center'){focus={x:p.x,z:p.z};k=Math.max(k,1);repaint();return}
     close()
     state.command(key,selected)
   }
   const observer=new ResizeObserver(()=>{k=Math.max(k,min());repaint()})
   observer.observe(canvas);dispose(()=>observer.disconnect())
 }
 return {open,mini,cycle}
}
