import './wantedHud.css'

// DOM for the stars, the siren glow at the screen edges, the closing banner
// and the pay rate. The pursuit rules live in villagePatrol.js.
export function createWantedHud(t,reduced){
 const host=document.getElementById('pursuit')
 const edge=document.createElement('div'),rate=document.createElement('div')
 edge.id='siren-edge';rate.id='ride-rate'
 edge.setAttribute('aria-hidden','true');rate.setAttribute('aria-hidden','true')
 document.body.append(edge,rate)
 let stars,note,banner,shown=-1,lastRate=-1
 function build(){
   const row=document.createElement('span');row.className='stars';row.setAttribute('role','img')
   stars=Array.from({length:5},()=>row.appendChild(document.createElement('i')))
   note=document.createElement('span');note.className='note'
   host.replaceChildren(row,note)
 }
 function update(s,text=''){
   if(!s){
     if(shown!==0){shown=0;host.className='';edge.classList.remove('live')}
     if(stars||host.textContent!==text){host.textContent=text;stars=null}
     return
   }
   if(!stars)build()
   const part=s.alert-s.level
   stars.forEach((el,i)=>{
     el.classList.toggle('on',i<s.level)
     el.style.setProperty('--fill',i===s.level?Math.round(part*100)+'%':i<s.level?'100%':'0%')
   })
   if(shown!==s.level){shown=s.level;stars[0].parentNode.setAttribute('aria-label',t('مستوى المطاردة ','Wanted level ')+s.level+'/5')}
   if(note.textContent!==s.label)note.textContent=s.label
   host.classList.toggle('hidden-rider',s.hidden)
   host.classList.toggle('stopping',s.stopping>0)
   host.style.setProperty('--away',(s.stopping||s.escape||0).toFixed(2))
   edge.classList.toggle('live',!s.hidden)
   edge.style.setProperty('--heat',(reduced()?.14:.2+.09*s.level).toFixed(2))
 }
 function finish(kind,title,detail){
   banner?.remove()
   const el=banner=document.createElement('div')
   el.id='chase-banner';el.className=kind;el.textContent=title
   const small=document.createElement('small');small.textContent=detail;el.append(small)
   document.body.append(el)
   setTimeout(()=>el.remove(),2850)
 }
 function pay(value){
   if(value===lastRate)return
   lastRate=value
   rate.classList.toggle('on',value>0);rate.classList.toggle('double',value>2)
   if(!value)return
   rate.textContent='+'+value+' ₪/s'
   const box=document.querySelector('header .balance')?.getBoundingClientRect()
   if(box?.width){rate.style.left=Math.round(box.right+8)+'px';rate.style.top=Math.round(box.top+box.height/2-10)+'px'}
 }
 return {update,finish,pay,dispose(){host.textContent='';host.className='';edge.remove();rate.remove();banner?.remove()}}
}
