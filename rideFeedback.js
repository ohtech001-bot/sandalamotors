import {createElement,Banknote} from 'lucide'
import './rideFeedback.css'

// The world can also be rendered as a menu preview. Nothing is mounted or
// spoken until the first live ride. These effects never modify the wallet.
export function rideFeedback(save,sound,t){
 let mode='',moving=false,deadline=0,lastTime=0
 let caption,receipt,hideText,hideCash
 const waiting=new Set()
 function after(ms,fn){
   const timer=setTimeout(()=>{waiting.delete(timer);fn()},ms)
   waiting.add(timer)
 }
 function subtitle(text,role,duration){
   if(!caption){
     caption=document.createElement('div')
     caption.id='ride-dialogue'
     caption.setAttribute('role','status')
     document.body.append(caption)
   }
   const name=document.createElement('b')
   name.textContent=role
   caption.replaceChildren(name,document.createTextNode(text))
   caption.hidden=false
   clearTimeout(hideText)
   hideText=setTimeout(()=>caption.hidden=true,duration)
 }
 function speak(line,ar,en,duration,who=t('أنت','You')){
   const now=performance.now()
   const delay=Math.max(0,deadline-now)
   deadline=now+delay+duration
   const play=()=>{
     if(document.hidden||!document.body.classList.contains('exploring'))return
     sound.line?.(line)
     subtitle(t(ar,en),who,duration)
   }
   if(delay)after(delay,play)
   else play()
   return delay
 }
 function update(p,vehicle,parked){
   const next=parked?'walk':vehicle?.kind==='car'?'car':vehicle?.key!=null?'ride-'+vehicle.key:''
   if(next!==mode){
     mode=next;moving=false
     if(mode.startsWith('ride-'))speak('mount','بِسْمِ الله','In the name of God',1420)
   }
   // Starting off, not every stop at a junction or throttle input.
   if(!moving&&mode&&mode!=='car'&&(parked?p.walkSpeed:Math.abs(p.v))>.55){
     moving=true
     speak('depart','توكلت على الله','I put my trust in God',1710)
   }
 }
 function money(amount,label,total=save.cash){
   if(!(amount>0)||document.hidden)return
   sound.line?.('coins')
   if(!receipt){
     receipt=document.createElement('output')
     receipt.id='ride-receipt'
     receipt.setAttribute('aria-live','polite')
     document.body.append(receipt)
   }
   const icon=createElement(Banknote,{'aria-hidden':'true'})
   const sum=document.createElement('bdi'),detail=document.createElement('span')
   sum.dir='ltr';sum.textContent='+'+amount.toLocaleString('en-US')+' ₪'
   detail.textContent=label+' · '+t('الرصيد ','Balance ')+total.toLocaleString('en-US')+' ₪'
   receipt.replaceChildren(icon,sum,detail)
   receipt.dataset.paid=String(amount)
   receipt.hidden=false
   const wallet=document.querySelector('header .balance')
   if(!save.reduceMotion){
     receipt.animate?.([{opacity:0,transform:'translate(-50%,16px) scale(.87)'},{opacity:1,transform:'translate(-50%,-4px) scale(1.04)',offset:.55},{opacity:1,transform:'translate(-50%,0) scale(1)'}],{duration:420,easing:'ease-out'})
     if(wallet){
       const a=wallet.getBoundingClientRect(),b=receipt.getBoundingClientRect()
       if(a.width)for(let i=0;i<4;i++){
         const coin=document.createElement('i')
         coin.textContent='₪';coin.setAttribute('aria-hidden','true')
         receipt.append(coin)
         const x=a.left+a.width*.5-b.left-b.width*.5,y=a.top+a.height*.5-b.top-b.height*.5
         coin.animate?.([{transform:'translate(0,0) scale(.75)',opacity:0},{transform:'translate('+(x*.36-i*7)+'px,'+(y*.5-30)+'px)',opacity:1,offset:.43},{transform:'translate('+x+'px,'+y+'px) scale(.6)',opacity:0}],{duration:630,delay:i*95,easing:'ease-in'})
       }
       wallet.animate?.([{transform:'scale(1)'},{transform:'scale(1.14)',color:'#76ffd1'},{transform:'scale(1)'}],{delay:570,duration:480})
     }
   }
   clearTimeout(hideCash)
   hideCash=setTimeout(()=>{receipt.hidden=true;delete receipt.dataset.paid},2450)
 }
 function handoff(amount){
   speak('offer','تفضّل','Here you go',1030)
   const delay=speak('thanks','شكرًا','Thank you',1760,t('الزبون','Customer'))
   if(amount>0)after(delay+1400,()=>money(amount,t('تم تسليم الطلب','Order delivered')))
 }
 function order(job){lastTime=job.remaining}
 function countdown(job){
   for(const time of [60,15]){
     if(lastTime>time&&job.remaining<=time&&!job.finished){
       sound.cue('focus')
       subtitle(time===60?t('بقيت دقيقة','One minute left'):t('بقيت ١٥ ثانية','15 seconds left'),t('التوصيل','Delivery'),2200)
     }
   }
   lastTime=job.remaining
 }
 return {update,receipt:money,handoff,order,countdown,dispose(){
   for(const timer of waiting)clearTimeout(timer)
   clearTimeout(hideCash);clearTimeout(hideText)
   caption?.remove();receipt?.remove()
   sound.endLines?.()
 }}
}
