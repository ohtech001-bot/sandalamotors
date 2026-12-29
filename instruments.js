import './instruments.css'

// One segment per 500 rpm. Keep the strip on a single axis so speed and
// gear remain aligned even when the model name or speed changes length.
const sectors=24
const sector=n=>`<path transform="translate(${n*10} 0)" d="M0 11 3 1h7L7 11Z"/>`
const face=Array.from({length:sectors},(_,i)=>sector(i)).join('')
const put=(node,value)=>{
  const text=String(value)
  if(node.textContent!==text)node.textContent=text
}

export function createInstruments(host){
  const village=host.id==='speed'
  const id=key=>village?'id="'+key+'"':''
  host.classList.add('instruments')
  host.insertAdjacentHTML('afterbegin',`
    <span class="bike-cluster">
      <svg class="tach" viewBox="0 0 240 12" aria-hidden="true">
        <g class="tach-scale">${face}</g>
      </svg>
      <span class="drive-readout">
        <span class="speed-readout"><span class="speed-mask" aria-hidden="true">00</span><b ${id('km')}>0</b></span>
        <span class="drive-units"><span>KM/H</span><span class="tach-readout"><span ${id('rpm')} class="engine-rpm">0</span> RPM</span></span>
        <span ${id('gear')} class="race-gear">N</span>
      </span>
      <span class="boost-readout">N₂O<progress ${id('fuel')} max="100" value="100" aria-label="N₂O"></progress></span>
    </span>`)
  const find=selector=>host.querySelector(selector)
  const speed=find('.speed-readout b'),mask=find('.speed-mask'),gear=find('.race-gear'),rpm=find('.engine-rpm')
  const bars=find('.tach-scale').children,fuel=find('progress')
  let lit=0,rev=-1,shape
  return p=>{
    const vehicle=p.vehicle
    const cycle=vehicle?.kind==='cycle'
    if(shape!==vehicle?.shape){
      shape=vehicle?.shape
      const label=shape?(p.electric?'EV':'L'):'N₂O'
      fuel.parentNode.firstChild.textContent=label
      fuel.setAttribute('aria-label',label)
      host.classList.toggle('cycle-drive',cycle)
      host.classList.toggle('pedal-drive',shape==='bicycle')
    }
    const km=Math.round(Math.abs(p.v)*3.6)
    put(speed,km)
    put(mask,km<10?'00':km<100?'0':'')
    put(gear,p.gear===-1?'R':p.gear||'N')
    const current=Math.max(0,Math.round(p.rpm||0))
    if(rev!==current){
      rev=current
      put(rpm,current)
      const fraction=Math.min(1,rev/12000),target=Math.round(fraction*sectors)
      while(lit<target)bars[lit++].classList.add('lit')
      while(lit>target)bars[--lit].classList.remove('lit')
      host.classList.toggle('redline',rev>=11000)
    }
    const charge=Math.round(shape?p.tank:p.fuel)
    if(fuel.value!==charge)fuel.value=charge
    host.classList.toggle('boost-active',!!p.boost)
  }
}
