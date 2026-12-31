import './instruments.css'

// One segment per 500 rpm. Keep the strip on a single axis so speed and
// gear remain aligned even when the model name or speed changes length.
const sectors=24
const sector=n=>`<path transform="translate(${n*10} 0)" d="M0 11 3 1h7L7 11Z"/>`
const face=Array.from({length:sectors},(_,i)=>sector(i)).join('')
// A 270-degree sweep. The ticks represent fractions of the current vehicle's
// top speed. RPM and remaining charge keep independent readouts.
const sweep='M20.3 79.7 A42 42 0 1 1 79.7 79.7'
const ticks=Array.from({length:25},(_,i)=>
  '<path transform="rotate('+(i*11.25-135)+' 50 50)" d="M50 13v'+(i%3?2.2:5)+'" stroke-width="'+(i%3?1:2)+'"/>').join('')
const dial=`<svg class="road-dial" viewBox="0 0 100 100" aria-hidden="true" fill="none">
  <g stroke-linecap="round">
    <path d="${sweep}" class="dial-track" stroke-width="6"/>
    <path d="${sweep}" class="dial-sweep" stroke-width="6" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
  </g>
  <g stroke="#efefeb9d">${ticks}</g>
  <path class="dial-needle" transform="rotate(-135 50 50)" d="M47 1h6l-3 12Z" fill="#fff"/>
</svg>`
const footIcon=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
 <circle cx="15" cy="4" r="2"/><path d="m6 11 2-4 5 1 3 4h4m-7-4-3 6 5 3-1 5M2 18h5l3-4"/>
</svg>`
const put=(node,value)=>{
  const text=String(value)
  if(node.textContent!==text)node.textContent=text
}

export function createInstruments(host){
  const village=host.id==='speed'
  const id=key=>village?'id="'+key+'"':''
  if(village)host.insertAdjacentHTML('beforebegin',
    '<span id="foot-speed" dir="ltr">'+footIcon+'<b>0</b><span>KM/H</span></span>')
  host.classList.add('instruments')
  host.insertAdjacentHTML('afterbegin',`
    <span class="bike-cluster">
      <svg class="tach" viewBox="0 0 240 12" aria-hidden="true">
        <g class="tach-scale">${face}</g>
      </svg>
      <span class="drive-readout">
        <span class="speed-readout">${village?dial:''}<span class="speed-mask" aria-hidden="true">00</span><b ${id('km')}>0</b>${village?'<span class="dial-unit">KM/H</span>':''}</span>
        <span class="drive-units"><span>KM/H</span><span class="tach-readout"><span ${id('rpm')} class="engine-rpm">0</span> RPM</span></span>
        <span ${id('gear')} class="race-gear">N</span>
      </span>
      <span class="boost-readout">N₂O<progress ${id('fuel')} max="100" value="100" aria-label="N₂O"></progress>${village?'<span class="charge-left"></span>':''}</span>
    </span>`)
  const find=selector=>host.querySelector(selector)
  const speed=find('.speed-readout b'),mask=find('.speed-mask'),gear=find('.race-gear'),rpm=find('.engine-rpm')
  const bars=find('.tach-scale').children,fuel=find('progress')
  const arc=find('.dial-sweep'),needle=find('.dial-needle'),remaining=find('.charge-left')
  const footSpeed=village?document.querySelector('#foot-speed b'):null
  const touch=village?matchMedia('(pointer:coarse)'):null
  let lit=0,rev=-1,shape,level=-1
  return p=>{
    if(footSpeed&&document.body.classList.contains('on-foot')){
      put(footSpeed,Math.round(Math.abs(p.walkSpeed||0)*3.6))
      return
    }
    const vehicle=p.vehicle
    const cycle=vehicle?.kind==='cycle'
    if(shape!==vehicle?.shape){
      shape=vehicle?.shape
      const label=shape?(p.electric?'EV':'L'):'N₂O'
      fuel.parentNode.firstChild.textContent=label
      fuel.setAttribute('aria-label',label)
      host.classList.toggle('cycle-drive',cycle)
      host.classList.toggle('pedal-drive',shape==='bicycle')
      host.classList.toggle('electric-drive',!!(shape&&p.electric))
    }
    const km=Math.round(Math.abs(p.v)*3.6)
    put(speed,km)
    put(mask,km<10?'00':km<100?'0':'')
    put(gear,p.gear===-1?'R':p.gear||'N')
    if(touch?.matches){
      const full=vehicle?.physics?.top||100
      const ratio=Math.min(100,Math.round(Math.abs(p.v)/full*100))
      if(ratio!==level){
        arc.setAttribute('stroke-dashoffset',String(100-ratio))
        needle.setAttribute('transform','rotate('+(ratio*2.7-135)+' 50 50)')
        level=ratio
      }
    }
    const current=Math.max(0,Math.round(p.rpm||0))
    if(rev!==current){
      rev=current
      put(rpm,current)
      const fraction=Math.min(1,rev/12000),target=Math.round(fraction*sectors)
      while(lit<target)bars[lit++].classList.add('lit')
      while(lit>target)bars[--lit].classList.remove('lit')
      host.classList.toggle('redline',rev>=11000)
    }
    const charge=Math.round((shape?p.tank:p.fuel)??100)
    if(fuel.value!==charge)fuel.value=charge
    if(remaining)put(remaining,charge+'%')
    host.classList.toggle('boost-active',!!p.boost)
  }
}
