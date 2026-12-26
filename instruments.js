import './instruments.css'

// One sector per 500 rpm. The last six sectors are amber and red even
// when unlit, so riders can see how much room is left before a shift.
const sectors=24
const sector=(n)=>`<path transform="rotate(${(n+.5)*10-120} 60 60)" d="M56 5 L64 5 L63 16 L57 16 Z"/>`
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
      <span class="tach">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <g class="tach-scale">${face}</g>
          <path class="tach-tip" d="M55.5 17 L64.5 17 L60 26 Z"/>
        </svg>
        <span ${id('gear')} class="race-gear">N</span>
        <span class="tach-readout"><span ${id('rpm')} class="engine-rpm">0</span> RPM</span>
      </span>
      <span class="speed-readout"><b ${id('km')}>0</b><span>KM/H</span></span>
      <span class="boost-readout">N₂O<progress ${id('fuel')} max="100" value="100" aria-label="N₂O"></progress></span>
    </span>`)
  const find=selector=>host.querySelector(selector)
  const speed=find('.speed-readout b'),gear=find('.race-gear'),rpm=find('.engine-rpm')
  const tip=find('.tach-tip'),bars=find('.tach-scale').children,fuel=find('progress')
  let lit=0,rev=-1
  return p=>{
    put(speed,Math.round(Math.abs(p.v)*3.6))
    put(gear,p.gear===-1?'R':p.gear||'N')
    const current=Math.max(0,Math.round(p.rpm||0))
    if(rev!==current){
      rev=current
      put(rpm,current)
      const fraction=Math.min(1,rev/12000),target=Math.round(fraction*sectors)
      while(lit<target)bars[lit++].classList.add('lit')
      while(lit>target)bars[--lit].classList.remove('lit')
      tip.setAttribute('transform','rotate('+(fraction*240-120)+' 60 60)')
      host.classList.toggle('redline',rev>=11000)
    }
    const charge=Math.round(p.fuel)
    if(fuel.value!==charge)fuel.value=charge
    host.classList.toggle('boost-active',!!p.boost)
  }
}
