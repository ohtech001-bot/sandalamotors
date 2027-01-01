import {createElement,Check,X,Delete,Search,RotateCcw} from 'lucide'
import './landscapeControls.css'

// A picker drawn by iOS belongs to the screen, outside the transformed game
// viewport. Keep form values and validation on the real controls, but open
// an in-game modal on touch devices. Desktop keeps its usual browser UI.
export function setupLandscapeControls(){
 const root=document.documentElement
 const coarse=matchMedia('(pointer: coarse)')
 const t=(ar,en)=>root.lang==='en'?en:ar
 const selector='select:not([multiple]),input[type=color],input[type=search],#room-code'
 let active,point
 function target(node){
   if(active||!(node instanceof Element)||(!coarse.matches&&!root.hasAttribute('data-iphone-game')))return
   const field=node.closest(selector)||node.closest('label')?.control
   if(!field?.matches(selector)||field.matches(':disabled')||field.readOnly||field.size>1&&field.tagName==='SELECT')return
   if(field.id==='room-code'&&!root.hasAttribute('data-clockwise'))return
   return field
 }
 function mount(field){
   if(active||!field.isConnected)return
   const isSelect=field.tagName==='SELECT',color=field.matches('input[type=color]')
   const type=isSelect?'choices':color?'paint':'keyboard'
   const sheet=document.createElement('dialog')
   active=sheet
   sheet.id='landscapeTools'
   sheet.dataset.view=type
   sheet.setAttribute('aria-labelledby','pickerTitle')
   const header=document.createElement('div'),title=document.createElement('h2')
   header.className='pickerHead'
   title.id='pickerTitle'
   title.textContent=field.getAttribute('aria-label')||field.title||field.closest('label')?.firstChild?.textContent?.trim()||t('اختر','Select')
   header.append(title)
   const content=document.createElement('div')
   content.className='pickerContent'
   const cancel=key(t('إغلاق','Close'),X)
   cancel.className='pickerClose'
   cancel.onclick=()=>close()
   header.append(cancel)
   sheet.append(header,content)
   const owner=field.closest('dialog')
   const initial=field.value
   function close(value){
     if(active!==sheet)return
     owner?.removeEventListener('close',dismiss)
     active=null
     sheet.close()
     sheet.remove()
     if(value!==undefined&&field.isConnected&&value!==initial){
       field.value=value
       field.dispatchEvent(new Event('input',{bubbles:true}))
       field.dispatchEvent(new Event('change',{bubbles:true}))
     }
   }
   const dismiss=()=>close()
   owner?.addEventListener('close',dismiss,{once:true})
   sheet.oncancel=e=>{e.preventDefault();close()}
   sheet.addEventListener('click',e=>{
     if(e.target!==sheet)return
     const rect=sheet.getBoundingClientRect()
     if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close()
   })
   if(isSelect){
     for(const item of field.children){
       if(item.hidden)continue
       if(item.tagName==='OPTGROUP'){
         const group=document.createElement('h3')
         group.textContent=item.label
         content.append(group)
         for(const option of item.children)choice(option)
       }else choice(item)
     }
     function choice(option){
       if(option.hidden||option.tagName!=='OPTION')return
       const selected=option.selected
       const label=option.value===''?t('الكل','All'):option.label
       const b=key(label)
       b.disabled=option.matches(':disabled')
       b.dataset.option=option.value
       b.setAttribute('aria-pressed',String(selected))
       b.dir='auto'
       if(selected)b.append(icon(Check))
       b.onclick=()=>close(option.value)
       content.append(b)
     }
   }else if(color)paint(content,initial,close,t)
   else keyboard(content,field,close,t)
   document.body.append(sheet)
   sheet.showModal()
   const selected=content.querySelector('[aria-pressed=true]')
   if(selected){
     selected.focus({preventScroll:true})
     selected.scrollIntoView({block:'nearest'})
   }
 }
 // Cancel the native picker before focus; preserve swiping to scroll past a
 // control. Opening on touchend avoids leaking the same tap into the modal.
 window.addEventListener('pointerdown',e=>{
   const field=target(e.target)
   if(!field||e.button!==0)return
   if(e.pointerType==='touch')point={field,x:e.clientX,y:e.clientY}
   if(e.cancelable)e.preventDefault()
 },true)
 window.addEventListener('touchstart',e=>{
   const field=target(e.target),touch=e.touches[0]
   point=field&&e.touches.length===1?{field,x:touch.clientX,y:touch.clientY}:null
 },{capture:true,passive:true})
 window.addEventListener('touchcancel',()=>{point=null},true)
 window.addEventListener('touchend',e=>{
   const last=point
   point=null
   if(!last||e.touches.length||last.field!==target(e.target))return
   const touch=e.changedTouches[0]
   if(Math.hypot(touch.clientX-last.x,touch.clientY-last.y)>10)return
   e.preventDefault()
   e.stopImmediatePropagation()
   mount(last.field)
 },{capture:true,passive:false})
 window.addEventListener('click',e=>{
   const field=target(e.target)
   if(!field)return
   e.preventDefault()
   e.stopImmediatePropagation()
   mount(field)
 },true)
 window.addEventListener('keydown',e=>{
   if(active){
     e.stopImmediatePropagation()
     if(e.key==='Escape'){e.preventDefault();active.querySelector('.pickerClose').click()}
     else active.handleKey?.(e)
     return
   }
   const field=target(e.target)
   if(field&&['Enter',' ','ArrowDown'].includes(e.key)){
     e.preventDefault()
     e.stopImmediatePropagation()
     mount(field)
   }
 },true)
}

function icon(shape){return createElement(shape,{'aria-hidden':'true',width:20,height:20})}
function key(name,shape){
 const b=document.createElement('button')
 b.type='button'
 if(shape){b.setAttribute('aria-label',name);b.append(icon(shape))}
 else b.textContent=name
 return b
}
function keyboard(content,field,close,t){
 const numeric=field.id==='room-code'
 let value=field.value,ar=false
 const display=document.createElement('div'),word=document.createElement('bdi')
 display.className='pickerQuery'
 word.dir='auto'
 word.setAttribute('aria-live','polite')
 const clear=key(t('مسح الكل','Clear'),RotateCcw)
 display.append(icon(Search),word,clear)
 const board=document.createElement('div')
 board.className='pickerKeys'
 board.dir='ltr'
 content.parentElement.querySelector('.pickerHead').insertBefore(display,content.parentElement.querySelector('.pickerClose'))
 content.append(board)
 const read=()=>{
   word.textContent=value||field.placeholder
   word.classList.toggle('empty',!value)
   clear.disabled=!value
   word.scrollLeft=getComputedStyle(word).direction==='rtl'?-word.scrollWidth:word.scrollWidth
 }
 const enter=char=>{
   if(numeric&&!/^[0-9]$/.test(char))return
   if(value.length<(field.maxLength>0?field.maxLength:64))value+=char
   read()
 }
 const erase=()=>{value=value.slice(0,-1);read()}
 clear.onclick=()=>{value='';read()}
 const apply=()=>close(value)
 function draw(){
   board.replaceChildren()
   const rows=numeric?['12345','67890']:ar?
     ['1234567890','ضصثقفغعهخحجد','شسيبلاتنمكط','ئءؤرلىةوزظذ']:
     ['1234567890','QWERTYUIOP','ASDFGHJKL','ZXCVBNM-.']
   for(const row of rows){
     const line=document.createElement('div')
     for(const char of row){
       const b=key(char)
       b.onclick=()=>enter(char)
       line.append(b)
     }
     board.append(line)
   }
   const actions=document.createElement('div')
   if(!numeric){
     const language=key(ar?'ABC':'عربي')
     language.onclick=()=>{ar=!ar;draw()}
     const space=key(t('مسافة','Space'))
     space.onclick=()=>enter(' ')
     space.className='pickerSpace'
     actions.append(language,space)
   }
   const back=key(t('حذف حرف','Backspace'),Delete)
   back.onclick=erase
   const done=key(numeric?t('تم','Done'):t('بحث','Search'))
   done.className='pickerApply'
   done.onclick=apply
   actions.append(back,done)
   board.append(actions)
 }
 content.parentElement.handleKey=e=>{
   if(e.ctrlKey||e.altKey||e.metaKey)return
   if(e.key==='Enter')apply()
   else if(e.key==='Backspace')erase()
   else if(e.key.length===1)enter(e.key)
   else return
   e.preventDefault()
 }
 read()
 draw()
}
function paint(content,value,close,t){
 const preview=document.createElement('div'),hex=document.createElement('bdi')
 preview.className='paintSample'
 preview.append(hex)
 const sliders=document.createElement('div')
 sliders.className='paintChannels'
 const channels=[t('أحمر','Red'),t('أخضر','Green'),t('أزرق','Blue')].map((name,i)=>{
   const label=document.createElement('label'),input=document.createElement('input'),n=document.createElement('bdi')
   input.type='range';input.min='0';input.max='255';input.dir='ltr'
   input.value=String(parseInt(value.slice(1+i*2,3+i*2),16))
   input.oninput=update
   label.append(name,input,n)
   sliders.append(label)
   return {input,n}
 })
 function update(){
   const rgb=channels.map(({input,n})=>{n.textContent=input.value;return +input.value})
   const color='#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('')
   preview.style.background=color
   hex.textContent=color.toUpperCase()
   channels.forEach(({input},i)=>{
     const stop=n=>'rgb('+rgb.map((c,j)=>j===i?n:c).join(',')+')'
     input.style.backgroundImage='linear-gradient(to right,'+stop(0)+','+stop(255)+')'
   })
 }
 const apply=key(t('اعتماد اللون','Apply color'))
 apply.className='pickerApply'
 apply.onclick=()=>close(hex.textContent.toLowerCase())
 sliders.append(apply)
 content.append(preview,sliders)
 update()
}
