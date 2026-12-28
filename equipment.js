import { Mesh, MeshStandardMaterial, RingGeometry, DoubleSide } from 'three'

/**
 * @typedef {[speed:number, acceleration:number, braking:number, agility:number, traction:number, kg:number, damping:number]} HandlingProfile
 * @typedef {{type:string, power:number, stockKph?:number, profile?:HandlingProfile, electric?:boolean, looseGrip?:number, wheelbase?:number}} Bike
 * @typedef {Partial<Record<'levels'|'tires'|'suspension'|'brakes',Record<number,number>>>} Upgrades
 */
// The ID in an existing collection is its index. Append editions only.
// A zero price denotes a championship award, granted by the career system.
/** @type {Array<[string, string, number, string, number, number, number, boolean, HandlingProfile]>} */
const editions = [
  // name, class, power, finish, pitch, coins, trophy, electric, handling profile
  ['Rift 400', 'رياضية', 4, '#f34623', 1.11, 320, 0, false, [45, 11.8, 17.6, 1.06, .94, 164, .94]],
  ['Dune MX', 'ترابية', 5, '#fbbe1b', 1.03, 440, 0, false, [39, 12.2, 16.5, 1.14, .89, 112, 1.08]],
  ['Atlas XT', 'مغامرات', 6, '#6d8c61', .88, 660, 0, false, [47, 11.6, 17.4, .96, .97, 213, 1.06]],
  ['Ion E4', 'شوارع', 6, '#13d2bd', 1.25, 790, 0, true, [46, 13.4, 17.1, 1.04, .96, 182, .96]],
  ['Kestrel 650', 'رياضية', 7, '#eae6dc', .99, 0, 1, false, [51, 12.4, 17.9, 1.02, .99, 177, .98]],
  ['Flint MXR', 'ترابية', 8, '#8e5ff8', .94, 0, 2, false, [43, 12.9, 16.9, 1.12, .92, 120, 1.09]],
  ['Ion GT', 'رياضية', 8, '#57c8ff', 1.32, 0, 3, true, [53, 13.8, 18.1, 1, 1, 191, .95]],
  ['Eclipse 1000', 'رياضية', 10, '#c51537', .86, 0, 4, false, [56, 13.6, 18.4, .98, 1.02, 188, .92]]
]

// Sandala Works is an original in-game collection. Distances in metres,
// velocities in m/s. Last two values describe the actual chassis and tyre
// compound. Colours belong to the bodywork and the fixed accent respectively.
export const worksBrand='Sandala Works'
/** @type {Array<[string, string, string, number, string, string, number, number, HandlingProfile, number, number]>} */
const lineup=[
  // model, build, class, power, paint, trim, engine pitch, coins, profile, wheelbase, loose grip ratio
  ['Thunder X1',  'thunder', 'رياضية',   7, '#1441c8','#ffc637',1.14, 480, [51,12.9,17.7,1.09,.99,168,.97],1.343,.95],
  ['Desert Beast','desert',  'ترابية',   6, '#f05b1b','#f2f2d3', .92, 420, [42,12.1,16.4,1.16,.89,114,1.1],1.476,1.39],
  ['Phantom R',   'phantom', 'رياضية',  10, '#291e45','#ff254e', .84,1650, [56,13.7,18.5,1.01,1.05,184,1.02],1.412,.87],
  ['Vela E',      'volt',    'شوارع',    6, '#10bfa8','#a9ffec',1.28, 640, [46,13.6,17.4,1.11,.96,177,.98],1.394,1],
  ['Copper Ace',  'cafe',    'كلاسيكية', 5, '#9c4327','#f5cb80', .78, 380, [44,11.2,16.9,1.03,.94,181,.93],1.445,1.03],
  ['Summit ADV',  'expedition','مغامرات',7, '#456446','#ffae2f', .86, 820, [48,11.9,17.3,.96,.98,222,1.07],1.59,1.16],
  ['Monarch GT',  'tourer',  'سياحية',   8, '#762842','#ddae6a', .74, 980, [52,12.3,18.1,.94,1.01,242,1],1.515,1],
  ['Nightfall',   'cruiser', 'كروزر',    7, '#202228','#af7c53', .63, 730, [47,11.5,17.2,.9,.97,277,.88],1.668,.98],
  ['Mica 125',    'city',    'سكوتر',    2, '#81b8ca','#fff3d6',1.34, 180, [36,10.1,16,1.21,.88,109,.91],1.28,.96],
  ['Talon 800',   'talon',   'شوارع',    9, '#e9bd1c','#d43321',1.07,1120, [54,13.3,18,1.08,1,173,.96],1.436,.97],
  ['Helix S',     'maxi',    'سكوتر',    5, '#405275','#5fcdfd',1.19, 460, [41,11.4,16.8,1.05,.95,167,.94],1.54,.96],
  ['Ridge 450',   'rally',   'مغامرات',  5, '#f0efe4','#c71a31', .97, 590, [45,12.6,17,1.12,.92,148,1.12],1.55,1.27]
]
export const works=lineup.map(([name,build,type,power,color,accent,pitch,price,profile,wheelbase,looseGrip])=>({
  name,build,type,power,color,accent,pitch,price,profile,wheelbase,looseGrip,brand:worksBrand,
  unlock:0,electric:build==='volt'
}))
export const fictional = [...editions.map(([model, type, power, color, pitch, price, unlock, electric, profile]) => ({
  brand:'Sandala', name:'Sandala ' + model, type, power, color, pitch, price, unlock, electric, profile
})),...works]

export function modelName(bike){
  return bike.name.startsWith(bike.brand+' ')?bike.name.slice(bike.brand.length+1):bike.name
}

// Tuning targets in the game's units. These are not manufacturer data.
// Power changes within a class also affect the weight, agility and traction.
/** @type {Record<string, HandlingProfile>} */
const classes = {
  // top speed, acceleration, braking, steering, grip, kg, suspension
  'رياضية':   [39, 10.6, 17, 1.06, .96, 162, .92],
  'شوارع':    [38, 10.7, 16.8, 1.1, .94, 144, .96],
  'ترابية':   [36, 10.8, 16, 1.15, .87, 94, 1.08],
  'مغامرات':  [37, 10.1, 16.4, 1.01, .93, 181, 1.04],
  'كلاسيكية': [37, 10.2, 16.1, 1, .91, 171, .9],
  'كروزر':    [37, 10, 16, .9, .93, 241, .88],
  'سياحية':   [38, 10.1, 16.5, .95, .97, 212, .99],
  'سكوتر':    [36, 10.3, 16.2, 1.14, .88, 112, .91]
}
export const upgradeRates = {levels:100, brakes:70, tires:60, suspension:80}
export const maxLevel = 5

/**
 * @param {Bike} bike
 * @param {number} id
 * @param {Upgrades} [save]
 */
export function bikeSpec(bike, id, save={}) {
  const [speed, acceleration, braking, agility, traction, kg, damping] =
    bike.profile || classes[bike.type] || classes['شوارع']
  const tier = bike.profile ? 0 : (bike.power - 2) / 8
  const engine = save.levels?.[id] || 0
  const tires = save.tires?.[id] || 0
  const suspension = save.suspension?.[id] || 0
  const brakes = save.brakes?.[id] || 0
  const stock = bike.stockKph ? bike.stockKph / 3.6 : speed
  // Keep small scooters and learner bikes in their own performance band.
  // A short-geared MX bike can still accelerate hard at a lower top speed.
  const launch = bike.stockKph ? Math.min(1,bike.stockKph/(bike.type==='ترابية'?110:180)) : 1
  return {
    top: stock + engine * Math.min(1.8,stock*.04),
    accel: (acceleration + 2.9 * tier + engine * .64) * launch,
    brake: braking + 1.4 * tier + brakes * 1.1,
    handling: agility - tier * .074 + suspension * .01,
    grip: traction + tier * .055 + tires * .036,
    looseGrip: bike.looseGrip??(bike.type==='ترابية'?1.28:bike.type==='مغامرات'?1.13:1),
    wheelbase: bike.wheelbase??(bike.type==='رياضية'?(id>=8?1.412:1.343):
      ({'كروزر':1.63,'مغامرات':1.59,'ترابية':1.476,'سياحية':1.515,'سكوتر':1.36}[bike.type]||1.43)),
    mass: kg + Math.round(tier * (bike.type==='ترابية' ? 24 : 39)),
    suspension: damping - tier * .024 + suspension * .022,
    electric: !!bike.electric
  }
}

// Most models have dedicated paintable rim strips. Laced and cruiser wheels
// have a fixed chrome rim, so fit a pair of thin coloured bands over the lip.
export function styleWheels(model, id, save) {
  const color = save.wheels?.[id]
  for (const wheel of model.wheels) {
    if (!color && !wheel.userData.customRim) continue
    let found = false
    wheel.traverse(mesh => {
      const {material} = mesh
      if (material?.userData.rimBand) {
        mesh.visible = !!color
        if (color) material.color.set(color)
        found = true
      } else if (material?.userData.paint) {
        material.userData.original ??= material.color.getHex()
        material.color.set(color || material.userData.original)
        found = true
      }
    })
    wheel.userData.customRim = !!color
    if (found) continue
    const front = wheel.position.z !== 0
    const cruiser = wheel.userData.radius > .32
    const rim = cruiser ? (front ? .241 : .204) : .216
    const rubber = wheel.children[0].geometry
    if (!rubber.boundingBox) rubber.computeBoundingBox()
    const width = rubber.boundingBox.max.x
    const geometry = new RingGeometry(rim-.015, rim-.003, 72)
    const material = new MeshStandardMaterial({color, side:DoubleSide, metalness:.4, roughness:.26})
    material.userData.rimBand = true
    for (const sign of [-1,1]) {
      const strip = new Mesh(geometry, material)
      strip.rotation.y = Math.PI/2
      strip.position.x = sign * (width * .84 + .004)
      wheel.add(strip)
    }
  }
}
