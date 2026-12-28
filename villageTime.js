// The device supplies an instant. All civil fields and event labels belong
// to the village, including when the player is abroad or DST changes today.
export const VILLAGE_ZONE='Asia/Jerusalem'
export const VILLAGE_LAT=32.52312,VILLAGE_LON=35.32377

const minute=60000,day=1440*minute,rad=Math.PI/180
const {sin,cos,tan,asin,acos,atan,atan2,abs}=Math
const lat=VILLAGE_LAT*rad,sinLat=sin(lat),cosLat=cos(lat)
const mod=(a,m)=>((a%m)+m)%m
const calendar=new Intl.DateTimeFormat('en-GB',{
 timeZone:VILLAGE_ZONE,calendar:'gregory',numberingSystem:'latn',hourCycle:'h23',
 year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'
})
const seasons=['winter','spring','summer','autumn']
let lastMinute,fields
function civil(ms){
 const key=Math.floor(ms/minute)
 if(lastMinute===key)return fields
 const p=Object.fromEntries(calendar.formatToParts(ms).map(part=>[part.type,part.value]))
 const dateUTC=Date.UTC(+p.year,+p.month-1,+p.day)
 const minutes=+p.hour*60 + +p.minute
 fields={dateUTC,date:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute,
   minutes,offsetMinutes:dateUTC/minute+minutes-key,season:seasons[Math.floor(+p.month%12/3)]}
 lastMinute=key
 return fields
}

// Meeus solar coordinates at this instant (NOAA Solar Calculator convention).
// https://gml.noaa.gov/grad/solcalc/calcdetails.html
const epoch=Date.UTC(2000,0,1,12)
function orbit(ms){
 const t=(ms-epoch)/(36525*day)
 const L=mod(280.46646+t*(36000.76983+t*.0003032),360)*rad
 const M=(357.52911+t*(35999.05029-.0001537*t))*rad
 const e=.016708634-t*(.000042037+t*.0000001267)
 const center=(1.914602-t*(.004817+.000014*t))*sin(M)+
   (.019993-.000101*t)*sin(2*M)+.000289*sin(3*M)
 const omega=(125.04-1934.136*t)*rad
 const longitude=L+(center-.00569-.00478*sin(omega))*rad
 const tilt=(23+(26+(21.448-t*(46.815+t*(.00059-t*.001813)))/60)/60+.00256*cos(omega))*rad
 const decl=asin(sin(tilt)*sin(longitude))
 const y=tan(.5*tilt)**2
 const equation=4/rad*(y*sin(2*L)-2*e*sin(M)+4*e*y*sin(M)*cos(2*L)-
   .5*y*y*sin(4*L)-1.25*e*e*sin(2*M))
 return {decl,equation}
}

// Unit direction in the existing world axes (+X east, +Y up, +Z south).
// Elevation is the geometric centre, azimuth clockwise from north, in degrees.
/** @param {number|Date} [now] UTC epoch milliseconds or Date */
export function solarPosition(now=Date.now()){
 const ms=Number(now),{decl,equation}=orbit(ms)
 const h=(mod(ms/minute+equation+4*VILLAGE_LON,1440)/4-180)*rad
 const x=-cos(decl)*sin(h)
 const y=sinLat*sin(decl)+cosLat*cos(decl)*cos(h)
 const z=sinLat*cos(decl)*cos(h)-cosLat*sin(decl)
 return {x,y,z,elevation:asin(y)/rad,azimuth:mod(atan2(x,-z)/rad,360)}
}

// Solve the hour angle in UTC for the requested local calendar date. In
// Sandala all five events fall on that same UTC date. Re-evaluate the orbit
// at each estimate, including the changing declination during the afternoon.
/** @param {number|'asr'} [altitude] */
function event(dateUTC,side,altitude=0){
 let time=dateUTC+day*.4
 for(let i=0;i<4;i++){
   const {decl,equation}=orbit(time)
   const a=altitude==='asr'?atan(1/(1+tan(abs(lat-decl)))):Number(altitude)*rad
   const angle=side?side*acos((sin(a)-sinLat*sin(decl))/(cosLat*cos(decl)))/rad:0
   time=dateUTC+minute*(720+4*(angle-VILLAGE_LON)-equation)
 }
 return Math.round(time)
}

// Muslim World League angles and standard single-shadow Asr.
// https://praytimes.org/docs/calculation
// https://qurangallery.com/prayer/israel/northern-district/sandala
// Each trigger occurs at the first whole minute on or after the event.
// Local mosque adjustments and the local terrain horizon are not inferred.
function prayer(id,instant){
 const at=Math.ceil(instant/minute)*minute
 return Object.freeze({id,at,time:civil(at).time})
}
const dates=new Map()
function schedule(dateUTC){
 if(dates.has(dateUTC))return dates.get(dateUTC)
 const sunrise=event(dateUTC,-1,-.833)
 const solarNoon=event(dateUTC,0)
 const sunset=event(dateUTC,1,-.833)
 const prayers=Object.freeze([
   prayer('fajr',event(dateUTC,-1,-18)),
   prayer('dhuhr',solarNoon),
   prayer('asr',event(dateUTC,1,'asr')),
   prayer('maghrib',sunset),
   prayer('isha',event(dateUTC,1,-17))
 ])
 const result={sunrise,solarNoon,sunset,prayers}
 if(dates.size>=4)dates.delete(dates.keys().next().value)
 dates.set(dateUTC,result)
 return result
}

/** @param {number|Date} [now] UTC epoch milliseconds or Date */
export function prayerTimes(now=Date.now()){
 return schedule(civil(Number(now)).dateUTC).prayers
}

// The original sunVector uses four fixed declinations and noon at hour 12.
// Anchor its horizon crossings to the actual local sunrise and sunset.
// Interpolate the night from sunset to the following sunrise in elapsed UTC
// time so the engine neither skips nor repeats an hour on a DST transition.
const declinations={winter:-21,spring:8,summer:21,autumn:-8}
function skyHour(ms,dateUTC,season){
 const decl=(declinations[season]??8)*rad
 const half=acos(-tan(lat)*tan(decl))/(15*rad)
 const {sunrise,solarNoon,sunset}=schedule(dateUTC)
 if(ms>=sunrise&&ms<=sunset){
   const span=ms<solarNoon?solarNoon-sunrise:sunset-solarNoon
   return 12+half*(ms-solarNoon)/span
 }
 const start=ms<sunrise?schedule(dateUTC-day).sunset:sunset
 const end=ms<sunrise?sunrise:schedule(dateUTC+day).sunrise
 return mod(12+half+(24-2*half)*(ms-start)/(end-start),24)
}

/**
 * @param {number|Date} [now] UTC epoch milliseconds or Date
 * @param {string} [season] override for a manually chosen game season
 */
export function engineHour(now=Date.now(),season=undefined){
 const ms=Number(now),local=civil(ms)
 return skyHour(ms,local.dateUTC,season??local.season)
}

/** @param {number|Date} [now] UTC epoch milliseconds or Date */
export function villageTime(now=Date.now()){
 const ms=Number(now),{dateUTC,date,time,minutes,offsetMinutes,season}=civil(ms)
 return {date,time,hour:(minutes+mod(ms,minute)/minute)/60,offsetMinutes,season,
   ...schedule(dateUTC),sun:solarPosition(ms),engineHour:skyHour(ms,dateUTC,season)}
}
