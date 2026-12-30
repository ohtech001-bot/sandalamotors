import {presets} from './graphics.js'
import {applyPadScale} from './ridePads.js'
import {version} from './package.json'
import {checkForUpdate} from './pwa.js'

function showRelease(t,sync){
 const {release}=document.documentElement.dataset
 const line=document.querySelector('.release-info')
 const name=line.querySelector('bdi')
 name.textContent='v'+version+(release?' · '+release.slice(0,7):'')
 if(!release)return
 const status=line.querySelector('[role=status]')
 const button=/** @type {HTMLButtonElement} */(line.querySelector('#checkUpdate'))
 const inGame=document.body.matches('.riding,.inseries,.crossing,.exploring,.indoor')
 function render(state){
   const ready=state==='ready'
   button.hidden=ready&&inGame
   button.disabled=state==='checking'
   button.textContent=ready?t('فتح التحديث','Open update'):t('تحقّق من التحديثات','Check for updates')
   status.textContent=ready?(inGame?t('تحديث متاح من القائمة الرئيسية','Update available from the main menu'):t('تحديث متاح','Update available')):
    state==='current'?t('لديك أحدث إصدار','Up to date'):
    state==='unavailable'?t('تعذّر التحقّق. حاول عند الاتصال بالإنترنت.','Unable to check. Try again when online.'):
    state==='checking'?t('جارٍ التحقّق…','Checking…'):''
   button.onclick=ready?()=>{
     sync()
     const url=new URL('./play.html',location.href)
     url.search=location.search
     url.searchParams.set('update',String(Date.now()))
     url.hash=location.hash
     location.replace(url)
   }:async()=>{
     render('checking')
     render(await checkForUpdate())
   }
 }
 render(document.documentElement.dataset.update==='ready'?'ready':'')
}

export function showSettings({save,panel,controls,sync,sound,setVolume,language,toast,active}){
 const t=(ar,en)=>save.lang==='en'?en:ar
 const button=(action,label,style='')=>`<button class="${style}" data-a="${action}">${label}</button>`
 const select=(id,label,list,current)=>`<label>${label}<select id="${id}">${list.map((v,i)=>`<option ${current===i?'selected':''}>${v}</option>`).join('')}</select></label>`
 const range=(id,label,value,min=0,max=100)=>`<label>${label}<input type="range" id="${id}" min="${min}" max="${max}" value="${Math.round(value)}"></label>`
 const toggle=(id,label)=>`<label>${label}<input type="checkbox" id="${id}" ${save[id]?'checked':''}></label>`
 const content=()=>`<div class="release-info">
 <div><bdi dir="ltr"></bdi><span role="status"></span></div>
 <button type="button" id="checkUpdate" hidden></button></div>
 <div class="prefs">
 <button type="button" class="settings-install" data-install>${t('تثبيت اللعبة','Install game')}</button>
 <button type="button" class="display-toggle" data-a="full">
   <span>${t('ملء الشاشة','Full screen')}</span>
   <span>${t('الخروج من ملء الشاشة','Exit full screen')}</span>
 </button>
 ${select('lang','العربية / English',['العربية','English'],+(save.lang==='en'))}
 ${select('quality',t('الرسوم','Graphics'),t(['اقتصادية','متوسطة','عالية','فائقة'],['Low','Medium','High','Ultra']),save.graphics)}
 ${toggle('adaptive',t('دقّة تلقائية','Adaptive resolution'))}
 ${select('handling',t('القيادة','Handling'),t(['مبسّطة','محاكاة'],['Arcade','Simulation']),+save.simulation)}
 ${toggle('assist',t('مساعدة المنعطفات في الحلبات','Circuit steering assist'))}
 ${toggle('autoGas',t('تسارع تلقائي','Auto throttle'))}
 ${range('sensitivity',t('حساسية التوجيه','Steering sensitivity'),save.sensitivity*100,50,150)}
 ${range('padScale',t('حجم أزرار اللمس','Touch control size'),(save.padScale??1)*100,85,125)}
 ${toggle('tilt',t('التوجيه بإمالة الهاتف','Tilt steering'))}
 ${save.tilt?'<button id="calibrate">'+t('ثبّت الهاتف واضغط للمعايرة','Hold still and calibrate')+'</button>':''}
 ${toggle('haptics',t('اهتزاز عند الاصطدام','Impact vibration'))}
 ${range('volume',t('الصوت العام','Master volume'),save.volume*100)}
 ${button('soundmix',t('الصوت والهاتف','Sound & phone'))}
 ${range('engineVolume',t('المحرك','Engine'),save.engineVolume*100)}
 ${range('effectsVolume',t('المؤثرات','Effects'),save.effectsVolume*100)}
 ${range('view',t('زاوية الرؤية','Field of view'),save.fov,50,85)}
 ${range('shake',t('اهتزاز الكاميرا','Camera shake'),save.shake*100)}
 ${toggle('motionBlur',t('تمويه الحركة · عالية وفائقة','Motion blur · High and Ultra'))}
 ${toggle('reduceMotion',t('تقليل الحركة','Reduced motion'))}
 </div>`+button('credits',t('الخريطة وحقوق النماذج','Sources and credits'))+button('help',t('طريقة اللعب','Controls'))+
 (active?button('map',t('خريطة القرية','Village map'))+button('home',t('القائمة الرئيسية','Main menu')):'')+button('close',active?t('متابعة القيادة','Resume'):t('تم','Done'),'primary')
 function show(){
   panel('settings',t('الإعدادات','Settings'),content())
   showRelease(t,sync)
   const form=document.querySelector('.prefs')
   form.addEventListener('input',async e=>{
     const el=e.target
     if(!(el instanceof HTMLInputElement||el instanceof HTMLSelectElement))return
     const id=el.id
     if(el instanceof HTMLSelectElement){
       if(id==='lang'){
         save.lang=el.selectedIndex?'en':'ar'
         language();show()
       }else if(id==='quality'){
         save.graphics=el.selectedIndex;save.quality=presets[save.graphics]
       }else if(id==='handling')save.simulation=!!el.selectedIndex
     }else if(id==='tilt'){
       const enable=el.checked
       el.disabled=true
       if(!enable)controls.disableTilt()
       save.tilt=enable&&await controls.requestTilt()
       if(el.isConnected)show()
       if(enable&&!save.tilt)toast(t('تعذّر قراءة مستشعر الإمالة. استخدم الأسهم.','Tilt unavailable. Use the arrows.'))
     }else if(el.type==='checkbox')save[id]=el.checked
     else if(id==='view')save.fov=+el.value
     else if(id==='volume')setVolume(+el.value/100)
     else save[id]=+el.value/100
     if(id==='padScale')applyPadScale(save.padScale)
     sound.mix(save.engineVolume,save.effectsVolume)
     sync()
   })
   const calibrate=form.querySelector('#calibrate')
   calibrate?.addEventListener('click',()=>toast(controls.calibrate()?t('تمّت المعايرة','Calibrated'):t('لا توجد إشارة','No signal')))
 }
 show()
}
