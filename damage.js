import {transfer} from './phoneData.js'
import {garageKey,hasRide,logFleet} from './fleet.js'
import * as T from 'three'

// Fraction of contact energy taken by the bike. A narrow rigid post
// concentrates the load. Map boundaries are invisible and cause no wear.
const hardness = {
  boundary:0, bin:.09, person:.17, ground:.4, stall:.4, car:.63, police:.63,
  rail:.73, tree:.9, wall:1, pole:1.13
}

export function bikeDamage(save) {
  const damage = save.damage?.[garageKey(save)]
  return Number.isInteger(damage) && damage > 0 && damage <= 100 ? damage : 0
}

// Both speeds are in m/s relative to the other object, before rebound.
// The caller reports the initial contact once, not every overlapping frame.
export function applyImpact(save, spec, {speed, normalSpeed, kind}) {
  const damage = bikeDamage(save)
  if (!hasRide(save) || !Number.isFinite(speed) ||
      !Number.isFinite(normalSpeed) || !Object.hasOwn(hardness,kind) ||
      !hardness[kind]) return {loss:0,damage}
  const normal = Math.min(Math.abs(speed), Math.abs(normalSpeed))
  const mass = Number.isFinite(spec.mass) && spec.mass > 0 ? spec.mass : 180
  // Allow for low-speed bumps and only transfer 10% of sliding energy.
  const energy = Math.max(0, .9*normal**2 + .1*speed**2 - 2.5**2)
  const load = energy * hardness[kind] * (spec.damageScale||1) * Math.sqrt((mass + 75) / 255)
  const loss = Math.min(100 - damage, Math.round(125 * (1 - Math.exp(-load / 1550))))
  if (loss) {
    save.damage ??= {}
    save.damage[garageKey(save)] = damage + loss
    const u=save.market?.units[garageKey(save)]
    if(u){u.body=Math.max(0,u.body-loss);if(loss>=10)u.crash=true}
  }
  return {loss, damage:damage + loss}
}

// Always derive from the tuned spec so wear never compounds per frame.
export function wearSpec(save, spec) {
  const wear = (bikeDamage(save) / 100) ** 1.45
  return {...spec,
    top:spec.top * (1 - .8*wear),
    accel:spec.accel * (1 - .68*wear),
    brake:spec.brake * (1 - .18*wear),
    handling:spec.handling * (1 - .21*wear),
    suspension:spec.suspension * (1 - .2*wear)
  }
}

export const repairThreshold=30
export const repairRequired=save=>bikeDamage(save)>=repairThreshold
export const repairCost=save=>bikeDamage(save)*(save.market?.units[garageKey(save)]?.insured?1:2)

// Stop the drivetrain only. Keep the position, wheel angles, order and
// police simulation intact while the player chooses how to pay.
export function holdBike(p) {
  Object.assign(p,{v:0,gear:0,rpm:0,throttle:0,gas:false,boost:false,brake:true,
    stuntTime:0,tilt:0,lean:0,riderLean:0,slip:0,driftAngle:0,slide:0,shift:0,
    yawRate:0,rollRate:0,acceleration:0,reverseTime:0})
}

// A workshop shift can only fund the missing amount on a stranded bike.
// Finishing a shift never changes damage or initiates a purchase.
export function shiftPay(save) {
  return repairRequired(save)&&hasRide(save)&&Number.isSafeInteger(save.cash)&&save.cash>=0?
    Math.max(0,Math.min(50,repairCost(save)-save.cash)):0
}

export function repairBike(save) {
  const cost = repairCost(save)
  if (!bikeDamage(save) || !hasRide(save) ||
      !Number.isSafeInteger(save.cash) || save.cash < cost) return false
  transfer(save,-cost,'repair')
  const k=garageKey(save),unit=save.market?.units[k]
  if(unit){unit.body=100;logFleet(save,k,'repair',cost)}
  delete save.damage[k]
  return true
}

// A soft particle mask, generated only once a bike starts smoking. Use the
// standard points material so fog, depth and colour management match the scene.
function engineSmoke() {
  const size = 32, pixels = new Uint8Array(size*size*4).fill(255)
  for (let i = 0; i < size*size; i++) {
    const x = (i%size + .5)/16 - 1, y = (Math.floor(i/size) + .5)/16 - 1
    pixels[4*i+3] = Math.round(255 * Math.max(0,1 - x*x - y*y)**2)
  }
  const map = new T.DataTexture(pixels,size,size)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const geometry = new T.BufferGeometry(), count = 16
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3))
  geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(count*4),4))
  const smoke = new T.Points(geometry,new T.PointsMaterial({
    vertexColors:true, map, transparent:true, depthWrite:false
  }))
  smoke.frustumCulled = false
  smoke.name = 'Damaged engine'
  return smoke
}

const dustTone=new T.Color(0xaa8864)
export function damageVisual(model) {
  // Only chassis paint, excluding the separate rider and wheel subtrees.
  const panels = []
  for (const child of model.g.children) {
    const mat = child.material
    if (mat?.userData.paint || (mat?.vertexColors && mat.roughness < .3 && mat.metalness > .25)) {
      panels.push({mat, roughness:mat.roughness, color:mat.color.clone()})
    }
  }
  // Both imported and procedural tail lamps have a centred X axis, but
  // different pivots. Bend one support without moving the courier rack.
  const lens = model.tail.geometry.attributes.position, original = lens.clone()
  let last = 0, lastDirt=0, smoke
  function update(damage, time, grime=0) {
    const dust=Math.round(grime)
    if (damage !== last||dust!==lastDirt) {
      lastDirt=dust
      const wear = damage / 100
      for (const {mat,color,roughness} of panels) {
        mat.roughness = roughness + (.92 - roughness)*Math.max(wear,dust*.006)
        mat.color.copy(color).multiplyScalar(1 - wear*.47).lerp(dustTone,dust*.0035)
      }
      for (let i = 0; i < lens.count; i++) {
        const drop = Math.max(0,-original.getX(i)) * Math.max(0,wear - .2)
        lens.setY(i,original.getY(i) - .48*drop)
        lens.setZ(i,original.getZ(i) + .18*drop)
      }
      lens.needsUpdate = true
      last = damage
    }
    if (damage < 50) {
      if (smoke) smoke.visible = false
      return
    }
    if (!smoke) {
      smoke = engineSmoke()
      model.g.add(smoke)
    }
    smoke.visible = true
    const heat = (damage - 50)/50
    smoke.material.opacity = .14 + .45*heat
    smoke.material.size = .38 + heat*.54
    const {position,color} = smoke.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const age = (time*.85 + i/position.count)%1
      const drift = Math.sin(i*13 + age*4)*age
      position.setXYZ(i,.24 + .18*drift,.42 + age*(.6 + .45*heat),-.54 + age*1.8)
      color.setXYZW(i,.08,.085,.09,4*age*(1-age))
    }
    position.needsUpdate = color.needsUpdate = true
  }
  return {update, dispose() {
    update(0,0)
    if (!smoke) return
    smoke.removeFromParent()
    smoke.geometry.dispose()
    smoke.material.map.dispose()
    smoke.material.dispose()
    smoke = undefined
  }}
}
