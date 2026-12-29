// Run after test_life.mjs --before, test_life.mjs and both benchmark runs.
// Output is self-contained. Only screenshots of synthetic game sessions are used.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const unified=process.argv.includes('--v9')
const folder='.local-tools'
const street=['entrance','junction-1','junction-2','cafe','deli']
const scenes={home:'القائمة',cafe:'بيانو كافيه',ride:'القيادة',walk:'المشي',notice:'التنبيهات',help:'الدليل',pause:'الإيقاف',settings:'الإعدادات',entrance:'المدخل','junction-1':'المفرق الأول','junction-2':'المفرق الثاني',deli:'الملحمة'}
const files={}
for(const mobile of [false,true]){
 const device=mobile?'phone':'desktop',profile=mobile?'mobile-emulation':'desktop'
 files[device]={}
 for(const id of Object.keys(scenes)){
   const isRoad=street.includes(id)
   files[device][id]=['before','after'].map((stage,i)=>{
     const dir=isRoad?(unified?(i?'v9-after':'v8-after'):(i?'v8-after':'v7-after')):(unified&&!i?'v8-life':'life-'+stage)
     const file=isRoad?profile+'-'+id+'.png':device+'-'+id+'.jpg'
     const data=readFileSync(join(folder,dir,file)).toString('base64')
     return 'data:image/'+(isRoad?'png':'jpeg')+';base64,'+data
   })
 }
}
const template=`<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>صندلة | المقارنة البصرية</title>
<style>
*{box-sizing:border-box}body{background:#101b22;color:#f8f6ef;font:16px/1.6 system-ui,Arial;margin:auto;width:min(96%,1440px);padding:1rem 0}
header,nav,footer,.compare{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}
h1{font-size:1.35rem;margin:0 auto 0 0;color:#ffc364}p{margin:.55rem 0;color:#ced6db}nav{margin-bottom:1.1rem}
button,select{padding:.35rem .8rem;background:#253541;color:inherit;font:inherit;cursor:pointer;border:0;border-radius:4px;min-height:42px}
button:is(:hover,[aria-pressed=true]){background:#ffc364;color:#101b22}*:focus-visible{outline:3px solid #78dfce;outline-offset:3px}
#stage{position:relative;direction:ltr;background:#17222f;isolation:isolate;--split:36%}
img{width:100%;display:block}#before{position:absolute;inset:0;height:100%;object-fit:cover;clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#divider{position:absolute;inset:0 auto 0 var(--split);width:2px;background:#ffc364}
#slider{width:100%;cursor:ew-resize;accent-color:#ffc364;direction:ltr;height:40px}
.compare{display:grid;grid-template-columns:auto 1fr auto;margin:.35rem 0;font-weight:700}footer{font-size:.88rem;color:#ced6db}
</style>
<header><h1 dir="ltr">SANDALA LIFE</h1><select id="device" aria-label="الجهاز"><option value="desktop">كمبيوتر</option><option value="phone">محاكاة هاتف</option></select></header>
<p>اسحب المؤشر لمقارنة اللقطتين. يظهر التحديث على اليمين والنسخة السابقة على اليسار.</p>
<nav aria-label="اختيار المشهد">${Object.entries(scenes).map(([id,label])=>'<button data-view="'+id+'">'+label+'</button>').join('')}</nav>
<main><div id="stage"><img alt="بعد التعديل" id="after"><img alt="قبل التعديل" id="before"><div id="divider"></div></div>
<label class="compare">بعد<input type="range" min="0" max="100" value="36" id="slider" aria-label="المقارنة بين النسختين">قبل</label></main>
${unified?'<div id="reference"><label for="file">قارن المشهد بصورة محلية</label> <input type="file" id="file" accept="image/*"> <button id="discard" hidden>عودة إلى V8</button><p id="notes"></p></div>':''}
<footer>لقطات من المتصفح بحفظ تجريبي. استُخدمت الإحداثيات نفسها في لقطات الشارع قبل التعديل وبعده. صور الهاتف من محاكاة على الكمبيوتر.</footer>
<script>
const files=${JSON.stringify(files)}
let view=${unified?"'junction-2'":"'home'"}
const el=id=>document.getElementById(id)
const cue={
 'junction-1':'02:57 – 03:09 · افحص انحناء المدخل وشرفات البيوت والقرميد.',
 'junction-2':'03:19 – 03:24 · قارن حافة الرصيف والشريط العرضي وفتحات البيت الأيسر.',
 cafe:'03:25 – 03:29 · قارن زاوية المبنى وارتفاع اللافتة عند الانعطاف.',
 deli:'01:42 – 01:51 · الجهة من تصحيح صاحب المشروع. ينقصنا تصوير مباشر للواجهة.',
 entrance:'نحتاج إلى صورة من المدخل باتجاه الدوار.'
}
let reference=''
function discard(){
 if(!el('file'))return
 if(reference)URL.revokeObjectURL(reference)
 reference='';el('file').value=''
 el('discard').hidden=true
 el('notes').textContent=cue[view]||'اختر صورة من الجهاز. تُعرض محليًا ولا تُرفع.'
}
if(el('file')){
 el('file').onchange=()=>{
   const file=el('file').files[0]
   if(!file)return
   discard()
   reference=URL.createObjectURL(file)
   el('before').src=reference;el('discard').hidden=false
 }
 el('discard').onclick=()=>show()
}
function show(){
 discard()
 const pair=files[el('device').value][view]
 el('before').src=pair[0]
 el('after').src=pair[1]
 for(const button of document.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',String(view===button.dataset.view))
}
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>{view=button.dataset.view;show()}
el('device').onchange=show
el('slider').oninput=()=>el('stage').style.setProperty('--split',el('slider').value+'%')
show()
</script></html>`
writeFileSync(join(folder,unified?'Sandala-Life-V9.html':'Sandala-Life-V8.html'),template)
console.log('Comparison made with',Object.keys(scenes).length,'views on two devices.')
