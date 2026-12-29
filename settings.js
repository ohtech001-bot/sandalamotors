import {presets} from './graphics.js'
import {applyPadScale} from './ridePads.js'
export function showSettings({save,panel,controls,sync,sound,setVolume,language,toast,active}){
 const t=(ar,en)=>save.lang==='en'?en:ar
 const button=(action,label,style='')=>`<button class="${style}" data-a="${action}">${label}</button>`
 const select=(id,label,list,current)=>`<label>${label}<select id="${id}">${list.map((v,i)=>`<option ${current===i?'selected':''}>${v}</option>`).join('')}</select></label>`
 const range=(id,label,value,min=0,max=100)=>`<label>${label}<input type="range" id="${id}" min="${min}" max="${max}" value="${Math.round(value)}"></label>`
 const toggle=(id,label)=>`<label>${label}<input type="checkbox" id="${id}" ${save[id]?'checked':''}></label>`
 const content=()=>`<div class="prefs">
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
