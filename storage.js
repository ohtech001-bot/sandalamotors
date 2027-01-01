import {phoneRecord} from './phoneData.js'
import {register,restoreFleet} from './fleet.js'
import { bikes, gear } from './data.js'
import { maxLevel, upgradeRates } from './equipment.js'

export const saveVersion = 7
export const saveKey = slot => [2,3,4].includes(slot) ? 'sandala.life.'+slot : 'sandala'
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const integer = (value, max) => Number.isInteger(value) && value >= 0 && value <= max
const color = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const ranges = {
  cash:[0,Number.MAX_SAFE_INTEGER], meters:[0,Number.MAX_SAFE_INTEGER], best:[0,86400],
  graphics:[0,3], fov:[50,85], camera:[0,3], sensitivity:[.5,1.5], padScale:[.85,1.25],
  shake:[0,1], volume:[0,1], lastVolume:[0,1], engineVolume:[0,1], effectsVolume:[0,1]
}
const flags = ['adaptive','simulation','autoGas','tilt','haptics','reduceMotion','assist','motionBlur']
/** @type {Record<string, (string | number)[]>} */
const choices = {
  lang:['ar','en'], season:['spring','late'], quality:[.6,.65,.8,1,1.25,1.5,1.65]
}

function parse(raw) {
  if (!raw) return null
  try {
    const value = JSON.parse(raw)
    if (record(value) && (value.version > saveVersion || Array.isArray(value.owned) ||
      Number.isFinite(value.cash) || record(value.career))) return value
  } catch { /* A corrupted primary is recovered from the mirror. */ }
  return null
}

function collection(source, base, length) {
  const valid = Array.isArray(source) ? source.filter(id => integer(id,length-1)) : []
  return [...new Set([...base,...valid])]
}

// Original releases wrote the unversioned record directly, with engine levels
// keyed by the permanent bike index. V5 also stores damage by that index.
// Never shallow-merge an arbitrary stored object into game state.
function migrate(source, defaults) {
  const save = {...defaults,version:saveVersion}
  for (const [key,[min,max]] of Object.entries(ranges)) {
    const value = source[key]
    if (Number.isFinite(value) && value >= min && value <= max &&
      (!['cash','camera','graphics'].includes(key) || Number.isInteger(value))) save[key] = value
  }
  for (const key of flags) if (typeof source[key] === 'boolean') save[key] = source[key]
  for (const [key,values] of Object.entries(choices)) if (values.includes(source[key])) save[key] = source[key]
  if (source.graphics === undefined && choices.quality.includes(source.quality)) {
    save.graphics = source.quality <= .65 ? 0 : source.quality <= 1 ? 1 : source.quality <= 1.25 ? 2 : 3
  }

  save.owned = collection(source.owned, source.version>=6?[]:Object.keys(source).length?[0]:defaults.owned||[0], bikes.length)
  save.items = collection(source.items, defaults.items || [0,4], gear.length)
  save.id = save.owned.includes(source.id) ? source.id : save.owned[0]??0
  const vehicleKeys=restoreFleet(save,source)
  save.damage = {}
  if (record(source.damage)) {
    for (const id of vehicleKeys) {
      const value = source.damage[id]
      if (value && integer(value,100)) save.damage[id] = value
    }
  }
  save.helmet = save.items.includes(source.helmet) && source.helmet<4 ? source.helmet : 0
  save.suit = save.items.includes(source.suit) && source.suit>=4 ? source.suit : 4
  for (const key of ['colors','wheels',...Object.keys(upgradeRates)]) {
    const values = source[key]
    const valid = key==='colors' || key==='wheels' ? color : n => integer(n,maxLevel)
    save[key] = {}
    for (const id of vehicleKeys) if (valid(values?.[id])) save[key][id] = values[id]
  }
  // Optional V9 counters are per owned vehicle. Old profiles start clean and full.
  for(const key of ['energy','grime']){
    save[key]={}
    for(const id of vehicleKeys){
      const value=source[key]?.[id]
      if(Number.isFinite(value)&&value>=0&&value<=100)save[key][id]=value
    }
  }
  const recordBook=source.incidents
  save.walkingJobs=integer(source.walkingJobs,Number.MAX_SAFE_INTEGER)?source.walkingJobs:0
  save.incidents={stops:0,fines:0}
  for(const key of ['stops','fines']){
    if(integer(recordBook?.[key],Number.MAX_SAFE_INTEGER))save.incidents[key]=recordBook[key]
  }
  // Career knows its current set of tracks, trophy IDs and achievement keys.
  save.career = record(source.career) ? source.career : structuredClone(defaults.career || {})
  save.courier={count:0,coins:0,tips:0}
  // Ratings began later. Older saves stay exactly as they were.
  const rated=integer(source.courier?.stars,source.courier?.rated*5)
  for(const key of ['count','coins','tips',...rated?['stars','rated']:[]]){
    const value=source.courier?.[key]
    if(integer(value,Number.MAX_SAFE_INTEGER))save.courier[key]=value
  }
  const district=source.district
  if(record(district)){
    const valid=(value,items)=>items.includes(value)?value:items[0]
    // Switch legacy morning presets to village time once, preserving progress.
    const live=district.liveSettings===true?district:{}
    save.district={liveSettings:true,adhan:live.adhan!==false,
      season:valid(live.season,['now','spring','winter','autumn','summer']),
      weather:valid(live.weather,['now','clear','cloudy','fog','rain']),
      clock:valid(live.clock,['now','9','live','6','13','17.7','22']),
      completed:district.completed===true,
      visits:Array.isArray(district.visits)?[...new Set(district.visits.filter(s=>typeof s==='string'&&/^[\w:-]{1,38}$/.test(s)))].slice(0,128):[]}
  }
  save.phone=phoneRecord(source.phone)
  return save
}

function savedRecord(slot) {
  const primary=saveKey(slot),mirror=primary+'.backup'
  try {
    return parse(localStorage.getItem(primary)) || parse(localStorage.getItem(mirror))
  } catch { return null }
}

export function readSave(defaults, slot=1) {
  return migrate(savedRecord(slot) || {}, defaults)
}

// Only grant the starter package on creation. A returning player may have
// sold their last vehicle, switched rides, or spent every coin.
export const startingCash=3000
export function readLife(defaults,slot=1){
  const data=savedRecord(slot)
  if(data)return migrate(data,defaults)
  const fresh=migrate({version:saveVersion,owned:[],cash:startingCash},defaults)
  register(fresh,'ebike')
  fresh.market.active='ebike'
  fresh.energy.ebike=100
  fresh.colors.ebike='#ffb52f'
  return fresh
}

export function writeSave(save, slot=1) {
  const primary=saveKey(slot),mirror=primary+'.backup'
  try {
    const current = localStorage.getItem(primary)
    const previous = parse(current)
    // An older cached app must never downgrade a newer release's data.
    const existing = previous || parse(localStorage.getItem(mirror))
    if (existing?.version > saveVersion || save.version > saveVersion) return false
    const next = JSON.stringify({...save,version:saveVersion})
    if (current !== next) {
      if (current && !previous) localStorage.setItem(primary+'.recovery', current)
      else if (previous && !(previous.version >= saveVersion) && !localStorage.getItem(primary+'.legacy')) {
        localStorage.setItem(primary+'.legacy', current)
      }
      localStorage.setItem(primary,next)
    }
    // Mirror the last successful write. A quota failure here must not turn
    // a successful primary write into a failed purchase or lost progress.
    try {
      if (localStorage.getItem(mirror) !== next) localStorage.setItem(mirror,next)
    } catch { /* Primary is already durable. */ }
    return true
  } catch {
    return false
  }
}
