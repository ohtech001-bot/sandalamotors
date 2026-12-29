import {transfer} from './phoneData.js'
import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { createElement, Rotate3d, Plus, Minus, Scan, Gauge, PaintBucket, Shirt, ArrowRightLeft,
  Coins, Cog, Disc3, CircleDot, Layers, Warehouse, ShoppingBag, Check, Zap, Wrench } from 'lucide'
import {bikeDamage,repairCost,repairBike,repairRequired,shiftPay,wearSpec} from './damage.js'
import { bikes, gear } from './data.js'
import { bikeSpec, maxLevel, modelName, styleWheels, upgradeRates, worksBrand } from './equipment.js'
import {contactGrip} from './dynamics.js'
import {roadTest} from './roadTest.js'
import studioUrl from './assets/studio/studio_small_09_1k.hdr?url'
import floorUrl from './assets/studio/concrete.jpg'
import './paddock.css'

const icons = {Rotate3d, Plus, Minus, Scan, Gauge, PaintBucket, Shirt, ArrowRightLeft,
  Coins, Cog, Disc3, CircleDot, Layers, Warehouse, ShoppingBag, Check, Zap, Wrench}
const icon = name => createElement(icons[name], { 'aria-hidden':'true' }).outerHTML
const clamp = T.MathUtils.clamp
const palette = ['#ecede7','#171a21','#ea3828','#ff7930','#ffcc38','#46ba73','#14cdc4','#205bed','#9455ea']
const classes = {'شوارع':'Street','رياضية':'Sport','كلاسيكية':'Classic','سياحية':'Touring',
  'كروزر':'Cruiser','سكوتر':'Scooter','مغامرات':'Adventure','ترابية':'Motocross'}
const gearNames = ['Carbon','Snow','Racing red','Gold','Midnight','Desert','Circuit','Pro','Sandala Champion']

// The showroom and world have independent scenes. Reuse one lazy WebGL context
// for this view and render only on interaction, resize or texture arrival.
let renderer, environment
function release(root) {
  const resources = new Set()
  root.traverse(node => {
    if (node.geometry) resources.add(node.geometry)
    if (node.shadow) resources.add(node.shadow)
    if (node.material) for (const m of [node.material].flat()) resources.add(m)
  })
  resources.forEach(resource => resource.dispose())
}

export function studio(host, bike, save, label, signal) {
  renderer ??= new T.WebGLRenderer({antialias:true, powerPreference:'low-power'})
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.07
  const canvas = renderer.domElement
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label',label)
  host.prepend(canvas)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32,1,.08,40)
  const pivot = new T.Group()
  const key = new T.DirectionalLight(0xfff3e1,2.25)
  const rim = new T.DirectionalLight(0xadceff,3.15)
  key.position.set(-4,5,2)
  rim.position.set(4,3,-4)
  scene.add(pivot,key,rim,new T.HemisphereLight(0xd4e2f7,0xb69d88,.9))
  scene.background = new T.Color(0x222c38)
  scene.fog = new T.FogExp2(0x141b26,.057)
  let frame, disposed = false, model, rider = false, tilt = .18, zoom = 1
  let car=false,cockpit=false
  const initialYaw = 2.13
  pivot.rotation.y = initialYaw
  function draw() {
    if (frame || disposed) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const w = host.clientWidth, h = host.clientHeight
      if (!w || !h) return
      camera.aspect = w/h
      const target = car?.8:rider ? .83 : .57
      const scale = car?Math.max(3.15,5.9/camera.aspect):Math.max(rider ? 2.35 : 1.95, 2.96/camera.aspect)
      const distance = Math.max(3.5,scale/(2*Math.tan(16*Math.PI/180)))
      camera.position.set(0,target+distance*Math.sin(tilt),distance*Math.cos(tilt))
      camera.lookAt(0,target,0)
      camera.fov=cockpit?76:32
      if(cockpit){
        pivot.rotation.y=0
        const eye=model.g.userData.eye
        camera.position.copy(eye)
        camera.lookAt(eye.x,eye.y-.22,eye.z-1)
      }
      camera.zoom = cockpit?1:zoom
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
    })
  }
  const resize = new ResizeObserver(() => {
    const quality = save.graphics === 0 ? 1 : 1.6
    renderer.setPixelRatio(Math.min(quality,window.devicePixelRatio))
    renderer.setSize(Math.max(1,host.clientWidth),Math.max(1,host.clientHeight),false)
    draw()
  })
  resize.observe(host)
  environment ??= new HDRLoader().loadAsync(studioUrl).then(tex => {
    tex.mapping = T.EquirectangularReflectionMapping
    return tex
  }).catch(() => null)
  environment.then(tex => {
    if (disposed) return
    scene.environment = tex
    scene.environmentIntensity = .83
    scene.environmentRotation.y = 1.38
    draw()
  })

  const floor = new T.TextureLoader().load(floorUrl,draw)
  floor.colorSpace = T.SRGBColorSpace
  floor.wrapS = floor.wrapT = T.RepeatWrapping
  floor.repeat.set(4,4)
  floor.anisotropy = 4
  function mesh(geometry, material, position, ground=false, parent=scene) {
    const m = new T.Mesh(geometry,material)
    m.position.set(...position)
    if (ground) m.rotation.x = -Math.PI/2
    parent.add(m)
    return m
  }
  const concrete = new T.MeshStandardMaterial({map:floor,color:0x6e7a87,roughness:.62,metalness:.32})
  mesh(new T.PlaneGeometry(18,18),concrete,[0,-.055,0],true)
  mesh(new T.PlaneGeometry(18,9),new T.MeshStandardMaterial({map:floor,color:0x485163}),[0,4.4,-2.95])
  const amber = new T.MeshBasicMaterial({color:0xff6714,toneMapped:false})
  const chalk = new T.MeshBasicMaterial({color:0xd1e8fc,toneMapped:false})
  const black = new T.MeshStandardMaterial({color:0x1d232b,metalness:.6,roughness:.4})
  for (const side of [-1,1]) {
    for (const [x,w,mat] of [[1.83,.15,black],[1.83,.047,chalk],[2.03,.028,amber],[2.28,.27,black]]) {
      const strip = mesh(new T.PlaneGeometry(w,5.6),mat,[x*side,2.25,mat===black?-2.89:-2.86])
      strip.rotation.z = -.37*side
    }
    const light = new T.PointLight(side===1 ? 0x6999ff : 0xff8b3b,4,4)
    light.position.set(side*1.95,.73,-2.28)
    scene.add(light)
  }
  mesh(new T.BoxGeometry(14,.18,.11),black,[0,.05,-2.8])
  mesh(new T.BoxGeometry(14,.012,.012),chalk,[0,.073,-2.74])
  mesh(new T.CylinderGeometry(1.49,1.5,.055,128),black,[0,-.032,0])
  for (const [r,w,material] of [[1.45,.006,amber],[1.41,.002,concrete],[1.22,.005,concrete]]) {
    mesh(new T.RingGeometry(r-w,r,160),material,[0,-.003,0],true)
  }

  // Soft elliptical contact patches under the frame and each tire follow the
  // turntable, including different wheelbases, without a real-time shadow pass.
  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 128
  const ctx = shadowCanvas.getContext('2d')
  const falloff = ctx.createRadialGradient(64,64,2,64,64,64)
  falloff.addColorStop(0,'#000')
  falloff.addColorStop(.42,'#000b')
  falloff.addColorStop(1,'#0000')
  ctx.fillStyle = falloff
  ctx.fillRect(0,0,128,128)
  const map = new T.CanvasTexture(shadowCanvas)
  const shadow = new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  const shade=mesh(new T.PlaneGeometry(1.1,2.6),shadow,[0,-.001,0],true,pivot)
  const contacts = [1,-1].map(() => mesh(new T.PlaneGeometry(.37,.54),shadow,[0,0,0],true,pivot))
  let wheelbase = 0, basePaint, activeId, paints
  function show(id, draft, withRider) {
    if (model) {
      pivot.remove(model.g)
      release(model.g)
    }
    car=cockpit=false
    shade.scale.setScalar(1)
    activeId = id
    rider = withRider
    basePaint = bikes[id].color
    model = bike(id,draft.color || basePaint,draft.helmet,draft.suit,{rider})
    wheelbase = Math.abs(model.wheels[1].position.z-model.wheels[0].position.z)
    model.g.position.z = wheelbase/2
    contacts[0].position.z = wheelbase/2
    contacts[1].position.z = -wheelbase/2
    pivot.add(model.g)
    paints = new Set()
    model.g.traverse(({material}) => {
      if (material?.userData.paint) paints.add(material)
    })
    finish(draft)
  }
  function finish(draft) {
    styleWheels(model,activeId,{wheels:{[activeId]:''}})
    for (const material of paints) material.color.set(draft.color || basePaint)
    if (draft.wheel) styleWheels(model,activeId,{wheels:{[activeId]:draft.wheel}})
    draw()
  }

  function adjust(action, amount) {
    if(action==='interior'&&car)cockpit=!cockpit
    else if(cockpit){cockpit=false;pivot.rotation.y=initialYaw}
    if (action==='reset') {
      zoom = 1
      pivot.rotation.y = initialYaw
      tilt = .18
    } else if (action==='rotate') pivot.rotation.y += amount
    else if (action==='tilt') tilt = clamp(tilt+amount,.015,.92)
    else if(action!=='interior')zoom = clamp(zoom * amount,.78,2.7)
    host.classList.toggle('pit-detail',zoom>1.15)
    draw()
  }
  const points = new Map()
  const span = () => {
    const [a,b] = points.values()
    return Math.max(4,Math.hypot(a[0]-b[0],a[1]-b[1]))
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId,[e.clientX,e.clientY])
  },{signal})
  canvas.addEventListener('pointermove', e => {
    const prev = points.get(e.pointerId)
    if (!prev) return
    const pinch = points.size === 2 ? span() : 0
    points.set(e.pointerId,[e.clientX,e.clientY])
    if (pinch) adjust('zoom',span()/pinch)
    else {
      adjust('rotate',(e.clientX-prev[0]) * 6/host.clientWidth)
      adjust('tilt',(e.clientY-prev[1]) * 1.7/host.clientHeight)
    }
  },{signal})
  canvas.addEventListener('lostpointercapture',e=>points.delete(e.pointerId),{signal})
  canvas.addEventListener('wheel',e => {
    e.preventDefault()
    adjust('zoom',Math.exp(-e.deltaY*.0013))
  },{passive:false,signal})
  canvas.addEventListener('keydown',e=>{
    const change = {ArrowLeft:['rotate',-.18],ArrowRight:['rotate',.18],ArrowUp:['tilt',.08],
      ArrowDown:['tilt',-.08],Home:['reset'],'+':['zoom',1.14],'-':['zoom',1/1.14]}[e.key]
    if (!change) return
    e.preventDefault()
    e.stopPropagation()
    adjust(...change)
  },{signal})
  function display(g,isCar){
    if(model){pivot.remove(model.g);release(model.g)}
    model={g};pivot.add(g)
    car=isCar;cockpit=false;rider=false
    shade.scale.set(isCar?2.9:1,isCar?2.3:1,1)
    for(const [i,spot] of contacts.entries())spot.position.z=(i?1:-1)*(isCar?1.3:.54)
    draw()
  }
  return {show,finish,adjust,display,dispose() {
    disposed = true
    cancelAnimationFrame(frame)
    resize.disconnect()
    canvas.remove()
    release(scene)
    floor.dispose()
    map.dispose()
    renderer.renderLists.dispose()
    renderer.setSize(1,1,false)
  }}
}

export function openPaddock({dialog, body, save, bike, sync, toast, dealer, gearShop, workshop}) {
  const en = save.lang === 'en'
  const t = (ar,english) => en ? english : ar
  const direction = en ? 'ltr' : 'rtl'
  const events = new AbortController()
  const {signal} = events
  const find = selector => body.querySelector(selector)
  const tabs = [
    ['tune','Gauge',t('الأداء','Tuning')],
    ['paint','PaintBucket',t('الطلاء','Paint')],
    ['gear','Shirt',t('الملابس','Gear')],
    ['compare','ArrowRightLeft',t('مقارنة','Compare')]
  ]
  const parts = [
    ['levels','Cog',t('المحرك','Engine')],
    ['brakes','Disc3',t('المكابح','Brakes')],
    ['tires','CircleDot',t('الإطارات','Tires')],
    ['suspension','Layers',t('التعليق','Suspension')]
  ]
  const roads = [
    ['asphalt',t('جاف','Dry')],['wet',t('مبلّل','Wet')],['sand',t('رمل','Sand')]
  ]
  const kmh=t('كم/س','km/h')
  const tests = [
    ['sprint','<bdi dir="ltr">0–100</bdi> '+kmh,t('ث','s'),t('زمن التسارع من السكون','Time from a standing start')],
    ['stop','<bdi dir="ltr">90–0</bdi> '+kmh,t('م','m'),t('مسافة التوقف','Stopping distance')],
    ['dive',t('انضغاط الشوكة','Fork dive'),t('مم','mm'),t('أقصى انضغاط للشوكة الأمامية عند الفرملة','Peak front fork compression under braking')]
  ]
  let road='asphalt'
  const tested=new Map()
  function runTest(spec){
    const key=JSON.stringify([spec,road,save.simulation])
    if(!tested.has(key)){
      if(tested.size>=64)tested.clear()
      tested.set(key,roadTest(spec,save.simulation,road))
    }
    return tested.get(key)
  }
  function trialControls(){
    const style=save.simulation?t('محاكاة','Sim'):t('مبسّطة','Arcade')
    return `<div class="pit-trial"><span>${t('اختبار','Test')} · ${style}</span>
      <div role="group" aria-label="${t('سطح الاختبار','Test surface')}">
        ${roads.map(([key,label])=>`<button data-a="surface" data-v="${key}" aria-pressed="${road===key}">${label}</button>`).join('')}
      </div></div>`
  }
  function trialData(before,after){
    const baseline=runTest(before),forecast=after?runTest(after):null
    const format=(key,v)=>v==null?'—':v.toFixed(key==='dive'?1:2)
    const rows=tests.map(([key,name,unit,hint])=>{
      const a=format(key,baseline[key]),b=format(key,forecast?.[key])
      // Fork dive describes suspension travel. A stronger brake can increase
      // it, so that change is intentionally neutral.
      const change=key==='dive'||a==='—'||b==='—'?0:Number(a)-Number(b)
      const reading=(v,cls='')=>`<span dir="ltr"><b class="${cls}">${v}</b>${v==='—'?'':' <small>'+unit+'</small>'}</span>`
      return `<div class="pit-result" data-metric="${key}" title="${hint}">
        <span>${name}</span>${reading(a)}${reading(b,change>0?'pit-up':change<0?'pit-down':'')}</div>`
    }).join('')
    const missing=baseline.sprint==null||forecast&&forecast.sprint==null
    return rows+(missing?'<small class="pit-missing">'+t('— لم تصل إلى ١٠٠ كم/س خلال ١٤ ثانية.','— 100 km/h not reached within 14 seconds.')+'</small>':'')
  }
  const measurements = {
    top:[t('السرعة القصوى','Top speed'),t('كم/س','km/h'),3.6],
    accel:[t('التسارع','Acceleration'),t('م/ث²','m/s²'),1],
    brake:[t('قوة الكبح','Braking'),t('م/ث²','m/s²'),1],
    grip:[t('التماسك','Grip'), '%', 100],
    sand:[t('تماسك الرمل','Sand grip'), '%', 100],
    suspension:[t('امتصاص الصدمات','Damping'), '%', 100],
    handling:[t('مؤشر التحكم','Handling index'), '', 100],
    mass:[t('الوزن','Mass'),t('كغ','kg'),1]
  }
  const format = (key,value) => (value*measurements[key][2]).toFixed(key==='mass'?0:1)
  const ctrl = (name,pic,title) => '<button data-a="'+name+'" title="'+title+'" aria-label="'+title+'">'+icon(pic)+'</button>'
  const options = (list,selected) => list.map(i =>
    '<option value="'+i+'"'+(i===selected?' selected':'')+'>'+bikes[i].name+'</option>').join('')
  const dragTitle = t('اسحب لتدوير الدراجة أو استخدم الأسهم','Drag or use arrow keys to rotate')
  const label = dialog.querySelector('h2')
  const closeButton = dialog.querySelector('.top button')
  const oldLabel = closeButton.getAttribute('aria-label')
  label.textContent = t('الكراج','Garage')
  closeButton.setAttribute('aria-label',t('إغلاق','Close'))
  const funds = document.createElement('div')
  funds.className = 'pit-funds'
  funds.innerHTML = '₪ <b dir="ltr"></b>'
  funds.setAttribute('aria-live','polite')
  label.after(funds)
  const updateFunds = () => { funds.lastElementChild.textContent = save.cash.toLocaleString('en-US') }
  updateFunds()
  const ownedTitle = t('دراجاتي','My bikes')
  body.innerHTML = `
    <div class="pit">
      <div class="pit-stage">
        <div class="pit-banner"><span></span><b></b></div>
        <div class="pit-tools">
          <span>${icon('Rotate3d')} ${t('اسحب للتدوير','Drag to rotate')}</span>
          ${ctrl('out','Minus',t('تصغير','Zoom out'))}
          ${ctrl('reset','Scan',t('إعادة ضبط العرض','Reset view'))}
          ${ctrl('in','Plus',t('تكبير','Zoom in'))}
        </div>
      </div>
      <div class="pit-panel" dir="${direction}">
        <label class="pit-fleet">
          <span>${ownedTitle}<b dir="ltr">${save.owned.length}</b></span>
          <select aria-label="${ownedTitle}" dir="ltr" data-pick="owned">${options(save.owned,save.id)}</select>
        </label>
        <div class="pit-service" role="status" hidden></div>
        <div class="pit-tabs">${tabs.map(([key,pic,title]) =>
          `<button data-a="${key}">${icon(pic)}${title}</button>`).join('')}</div>
        <div class="pit-content"></div>
        <div class="pit-links">
          <button data-a="dealer">${icon('Warehouse')}${t('صالة الدراجات','Showroom')}</button>
          <button data-a="gearShop">${icon('ShoppingBag')}${t('متجر المعدات','Gear shop')}</button>
        </div>
      </div>
    </div>`
  const view = studio(find('.pit-stage'),bike,save,dragTitle,signal)
  const panel = find('.pit-content')
  let id = save.id, tab = 'tune', part = 'levels', draft, other
  function resetDraft() {
    draft = {color:save.colors[id] || bikes[id].color, wheel:save.wheels[id] || '',
      suit:save.suit, helmet:save.helmet}
  }
  function selectBike() {
    const b = bikes[id]
    const type = b.electric ? t('كهربائية','Electric') :
      b.type==='رياضية' && b.power>=9 ? t('سوبر بايك','Superbike') : en ? classes[b.type] : b.type
    find('.pit-banner span').innerHTML = (b.electric?icon('Zap'):'') + b.brand + ' &nbsp; / &nbsp; ' + type
    find('.pit-banner b').textContent = modelName(b)
    other = save.owned.find(i=>i!==id) ?? bikes.findIndex(b=>b.brand===worksBrand && b!==bikes[id])
    if (other<0) other = id===0 ? 1 : 0
    resetDraft()
    view.show(id,draft,tab==='gear')
  }
  const level = key => save[key][id] || 0
  const cost = () => (level(part)+1)*upgradeRates[part]
  function values(before,after,comparing) {
    const surface={surface:'sand',simulation:save.simulation}
    before={...before,sand:contactGrip(before,surface)}
    after={...after,sand:contactGrip(after,surface)}
    return Object.keys(measurements).map(key => {
      if (!comparing && before[key]===after[key]) return ''
      const [text,unit] = measurements[key]
      const delta = Math.sign(after[key]-before[key]) * (key==='mass' ? -1 : 1)
      return `<div><span>${text} <small>${unit}</small></span>
        <b>${format(key,before[key])}</b>
        <b class="${delta===1?'pit-up':delta===-1?'pit-down':''}">${format(key,after[key])}</b></div>`
    }).join('')
  }
  function serviceBay() {
    const bay=find('.pit-service')
    const damage=bikeDamage(save),price=repairCost(save)
    bay.hidden=!damage
    if(!damage){bay.replaceChildren();return}
    const required=repairRequired(save)
    bay.innerHTML=`
      <div><span>${t('التلف','Damage')} <b dir="ltr">${damage}%</b></span>
        <div class="pit-wear"><i style="width:${damage}%"></i></div>
      </div>
      <button data-a="repair" ${price>save.cash?'disabled':''}>
        ${icon('Wrench')}${t('إصلاح','Repair')}₪ <b dir="ltr">${price}</b>
      </button>
      ${required?'<small>'+t('توقّفت الدراجة. يلزم الإصلاح عند تلف 30٪.','Bike stopped. Repair required at 30% damage.')+'</small>':''}
      ${price>save.cash?'<small>'+t('ينقصك ','Short by ')+(price-save.cash)+t(' ₪',' ₪')+'</small>':''}
      ${shiftPay(save)?'<button class="pit-work" data-a="workshop">'+t('اعمل في الورشة','Work in the garage')+' +'+shiftPay(save)+' ₪</button>':''}`
  }
  function repair() {
    if(!repairBike(save))return
    sync()
    updateFunds()
    renderPanel()
    find('[data-pick=owned]').focus({preventScroll:true})
    toast(t('تم إصلاح الدراجة بالكامل','Bike fully repaired'))
  }
  const roadSpec=(i,state=save)=>wearSpec({id:i,damage:save.damage},bikeSpec(bikes[i],i,state))
  function upgradeTab() {
    const selected = parts.find(([key])=>key===part)[2]
    const full = level(part)===maxLevel
    const afford = save.cash>=cost()
    const old = roadSpec(id)
    const next = full ? null : roadSpec(id,{...save,[part]:{[id]:level(part)+1}})
    return `
      <div class="pit-parts">${parts.map(([key,pic,title]) => `
        <button data-a="${key}" aria-pressed="${key===part}">${icon(pic)}${title}
          <span dir="ltr" class="pit-pips">${Array.from({length:maxLevel},(_,i)=>
            '<i class="'+(i<level(key)?'built':i===level(key)&&key===part?'preview':'')+'"></i>').join('')}</span>
          <b dir="ltr">${level(key)} / ${maxLevel}</b>
        </button>`).join('')}</div>
      ${trialControls()}
      <div class="pit-stats" aria-live="polite" aria-atomic="true">
        <div class="pit-legend"><span>${selected}</span><span>${t('الآن','Current')}</span>
          <span>${full?t('مكتمل','Max'):t('بعد الترقية','Next')}</span></div>
        ${trialData(old,next)}${full?'':values(old,next,false)}
      </div>
      <button data-a="upgrade" class="pit-primary" ${full || !afford?'disabled':''}>
        ${full ? icon('Check')+selected : (afford ? t('ترقية','Upgrade')+' '+selected : t('تحتاج إلى','Need'))+
          ' '+'₪ <b>'+ (afford?cost():cost()-save.cash) +'</b>'}
      </button>`
  }
  function compareTab() {
    const indices = bikes.map((_,i)=>i).filter(i=>i!==id)
    const brands=[...new Set([worksBrand,'Sandala',...bikes.map(b=>b.brand)])]
    const groups=brands.map(name=>{
      const ids=indices.filter(i=>bikes[i].brand===name)
      return ids.length?`<optgroup label="${name}">${options(ids,other)}</optgroup>`:''
    }).join('')
    const mine=roadSpec(id),comparison=roadSpec(other)
    return `<label class="pit-compare">${t('قارن دراجتك مع','Compare your bike to')}
      <select dir="ltr" data-pick="compare">${groups}</select></label>
      ${trialControls()}
      <div class="pit-stats" aria-live="polite">
        <div class="pit-legend"><span>${t('المواصفات','Specs')}</span>
          <span>${t('دراجتي','Mine')}</span><span>${t('المقارنة','Other')}</span></div>
        ${trialData(mine,comparison)}${values(mine,comparison,true)}
      </div>`
  }
  const swatch = (key,value,color,text,on) => `<button data-a="${key}" data-v="${value}"
    aria-pressed="${on}" aria-label="${text}" title="${text}" style="--finish:${color}"></button>`
  function colorSet(key,name) {
    const hex = draft[key] || draft.color
    const linked = key==='wheel'
    return `<div class="pit-colors"><div><label for="pit-${key}">${name}</label>
      <button data-a="${linked?'link':'factory'}" aria-pressed="${linked?!draft.wheel:draft.color===bikes[id].color}">
        ${linked?t('جنوط المصنع','Factory trim'):t('لون المصنع','Original')}</button></div>
      <div class="pit-chips">${palette.map(color=>swatch(key,color,color,color,draft[key]===color)).join('')}
        <input type="color" id="pit-${key}" data-finish="${key}" value="${hex}" title="${t('لون خاص','Custom color')}">
      </div></div>`
  }
  function outfit(key,name) {
    const ids = save.items.filter(i=>key==='helmet'?i<4:i>=4)
    const gearName = i => en ? gearNames[i] : gear[i][0]
    return `<div class="pit-colors"><div>${name}<b>${gearName(draft[key])}</b></div><div class="pit-chips">
      ${ids.map(i=>swatch(key,i,gear[i][1],gearName(i),i===draft[key])).join('')}</div></div>`
  }
  function renderPanel() {
    serviceBay()
    const focus = document.activeElement
    const pick = focus instanceof HTMLElement && panel.contains(focus) ? focus.dataset : null
    for (const child of find('.pit-tabs').children) child.setAttribute('aria-pressed',child.dataset.a===tab)
    const apply = `<button data-a="apply" class="pit-primary">${icon('Check')}${t('تثبيت التغييرات','Apply changes')}</button>`
    if (tab==='tune') panel.innerHTML = upgradeTab()
    if (tab==='paint') panel.innerHTML = colorSet('color',t('لون الهيكل','Bodywork')) +
      colorSet('wheel',t('لون الجنوط','Wheel trim')) + apply
    if (tab==='gear') panel.innerHTML = outfit('helmet',t('الخوذة','Helmet')) +
      outfit('suit',t('البدلة','Suit')) + apply
    if (tab==='compare') panel.innerHTML = compareTab()
    if (pick?.a || pick?.pick) {
      const selector = pick.pick ? `[data-pick="${pick.pick}"]` :
        `[data-a="${pick.a}"]` + (pick.v!==undefined ? `[data-v="${pick.v}"]` : '')
      panel.querySelector(selector)?.focus({preventScroll:true})
    }
  }
  function upgrade() {
    const price = cost()
    if (level(part)>=maxLevel || save.cash<price) return
    transfer(save,-price,'tuning')
    save[part][id] = level(part)+1
    sync()
    updateFunds()
    toast(t('تم تركيب القطعة','Upgrade fitted'))
    renderPanel()
  }
  function apply() {
    if (tab==='gear') {
      save.helmet = draft.helmet
      save.suit = draft.suit
    } else if (tab==='paint') {
      save.colors[id] = draft.color
      if (draft.wheel) save.wheels[id] = draft.wheel
      else delete save.wheels[id]
    }
    sync()
    toast(t('تم تثبيت التغييرات','Changes applied'))
  }
  body.addEventListener('click',e=>{
    e.stopPropagation()
    const button = e.target.closest('button')
    if (!button) return
    const {a,v} = button.dataset
    if (a==='dealer') return dealer()
    if (a==='gearShop') return gearShop()
    if (a==='upgrade') return upgrade()
    if (a==='repair') return repair()
    if (a==='workshop') return workshop()
    if (a==='apply') return apply()
    if (a==='in' || a==='out' || a==='reset') return view.adjust(a,a==='in'?1.18:1/1.18)
    if (tabs.some(([key])=>a===key)) {
      if (tab===a) return
      const previous = tab
      tab = a
      resetDraft()
      if (previous==='gear' || tab==='gear') view.show(id,draft,tab==='gear')
      else view.finish(draft)
    } else if (a==='surface'&&roads.some(([key])=>key===v)) road=v
    else if (parts.some(([key])=>a===key)) part = a
    else if (a==='suit' || a==='helmet') {
      draft[a] = Number(v)
      view.show(id,draft,true)
    } else {
      if (a==='wheel' || a==='color') draft[a] = v
      if (a==='factory') draft.color = bikes[id].color
      if (a==='link') draft.wheel = ''
      view.finish(draft)
    }
    renderPanel()
  },{signal})
  body.addEventListener('change',({target}) => {
    if (target.dataset.pick==='owned' && save.owned.includes(Number(target.value))) {
      save.market.active = ''
      save.id = id = Number(target.value)
      selectBike()
      sync()
    } else if (target.dataset.pick==='compare') other = Number(target.value)
    else if (!target.dataset.finish) return
    renderPanel()
  },{signal})
  body.addEventListener('input',({target}) => {
    if (!target.dataset.finish) return
    draft[target.dataset.finish] = target.value
    view.finish(draft)
  },{signal})
  selectBike()
  renderPanel()
  return () => {
    events.abort()
    view.dispose()
    funds.remove()
    closeButton.setAttribute('aria-label',oldLabel || t('إغلاق','Close'))
  }
}
