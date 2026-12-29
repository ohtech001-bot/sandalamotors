import {transfer} from './phoneData.js'
import {bikeDamage,repairCost,repairRequired,shiftPay} from './damage.js'
import './roadService.css'

const dock=document.getElementById('road-service')
let last=''
export function serviceNotice(save,eligible,t){
  if(!eligible||!repairRequired(save)){
    if(!dock.hidden)dock.hidden=true
    return
  }
  const damage=bikeDamage(save),price=repairCost(save),pay=shiftPay(save)
  const key=[save.id,damage,save.cash,save.lang].join('/')
  if(key!==last){
    last=key
    dock.querySelector('strong').textContent=t('توقفت الدراجة','Bike stopped')+' · '+damage+'%'
    dock.querySelector('[role=status] span').textContent=pay?
      t('الإصلاح ','Repair ')+price+t(' · ينقصك ',' · Short by ')+(price-save.cash)+' ₪':
      t('يلزم الإصلاح عند تلف 30٪','Repair required at 30% damage')
    dock.querySelector('button span').textContent=pay?t('عمل في الورشة','Workshop job'):
      t('ادفع وأصلح','Pay and repair')+'  '+price+' ₪'
  }
  if(dock.hidden)dock.hidden=false
}

// A five-fastener wheel service for the garage. The rider must finish the
// sequence before the wage is earned, and separately approve the repair.
export function workshopShift({save,t,panel,body,sync,sound,leave}){
  const bike=save.id
  if(!shiftPay(save))return
  const sequence=[0,2,4,1,3],abort=new AbortController()
  let done=0,finished=false
  panel('workshop',t('عمل في الورشة','Workshop job'),`
   <div class="wheel-job">
    <div class="hub" dir="ltr" role="group" aria-label="${t('صواميل العجلة','Wheel nuts')}">
     ${sequence.map((point,i)=>{
       const angle=point*Math.PI*.4
       return '<button type="button" data-nut="'+i+'" aria-label="'+t('صامولة ','Nut ')+(i+1)+'" style="left:'+(50+31*Math.sin(angle))+'%;top:'+(50-31*Math.cos(angle))+'%">'+(i+1)+'</button>'
     }).join('')}
    </div>
    <div class="job-terms">
     <b></b>
     <div role="status"></div>
     <p></p>
     <button type="button" class="primary" hidden></button>
    </div>
   </div>`)
  const terms=body.querySelector('.job-terms'),button=terms.querySelector('button')
  const nuts=Array.from(body.querySelectorAll('[data-nut]'))
  function draw(){
    const pay=shiftPay(save)
    terms.querySelector('b').textContent=t('رصيدك ','Balance ')+save.cash+' ₪ · '+t('الإصلاح ','Repair ')+repairCost(save)+' ₪'
    const status=terms.querySelector('[role=status]')
    if(finished){
      status.textContent=pay?t('تبقّى ','Still needed ')+(repairCost(save)-save.cash)+' ₪':
        t('رصيدك يكفي الآن للإصلاح','You can now pay for the repair')
    }else{
      status.textContent=t('شدّ الصواميل بالترتيب','Tighten the nuts in order')+' · '+done+'/5'
    }
    terms.querySelector('p').textContent=pay?t('أجر تركيب العجلة ','Wheel service pays ')+pay+' ₪':
      t('عد إلى دراجتك لإتمام الدفع.','Return to your bike to pay.')
    button.hidden=!finished
    button.textContent=pay?t('تركيب عجلة أخرى','Fit another wheel'):t('العودة للإصلاح','Return to repair')
    nuts.forEach((nut,i)=>{
      nut.disabled=i!==done
      nut.classList.toggle('tight',i<done)
      nut.textContent=i<done?'✓':String(i+1)
    })
    const focus=finished?button:nuts[done]
    focus.focus({preventScroll:true})
  }
  body.addEventListener('click',e=>{
    if(save.id!==bike)return
    if(e.target===button&&finished){
      if(!shiftPay(save)){leave();return}
      done=0;finished=false;draw()
      return
    }
    if(finished||e.target!==nuts[done])return
    done++
    sound.cue()
    if(done===nuts.length){
      finished=true
      transfer(save,shiftPay(save),'job')
      sync()
    }
    draw()
  },{signal:abort.signal})
  draw()
  return ()=>abort.abort()
}
