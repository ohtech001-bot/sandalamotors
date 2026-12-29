import assert from 'node:assert/strict'
import test from 'node:test'
import {VILLAGE_LAT,VILLAGE_ZONE,engineHour,prayerTimes,solarPosition,villageTime} from '../villageTime.js'

const minute=60000,day=minute*1440
const local=iso=>villageTime(Date.parse(iso))
const minutes=label=>Number(label.slice(0,2))*60+Number(label.slice(3))
function near(value,expected,tolerance){
 assert.ok(Math.abs(value-expected)<=tolerance,value+' expected within '+tolerance+' of '+expected)
}

test('local date and decimal hour cross midnight in Sandala, including leap day',()=>{
 assert.equal(VILLAGE_ZONE,'Asia/Jerusalem')
 const leap=local('2028-02-28T22:00:30.500Z')
 assert.equal(leap.date,'2028-02-29')
 assert.equal(leap.time,'00:00')
 near(leap.hour,30.5/3600,1e-8)
 assert.equal(local('2028-02-29T22:00:00Z').date,'2028-03-01')
 assert.equal(local('2026-07-05T21:07:00Z').date,'2026-07-06')
 assert.equal(local('2026-12-31T22:07:00Z').date,'2027-01-01')
})

// https://www.timeanddate.com/time/change/israel/jerusalem?year=2026
test('Jerusalem clock changes do not repeat, advance or shift the astronomical events',()=>{
 for(const [instant,before,after,start,end] of [
   ['2026-03-27T00:00:00Z','01:59','03:00',120,180],
   ['2026-10-24T23:00:00Z','01:59','01:00',180,120]
 ]){
   const t=Date.parse(instant),a=villageTime(t-1000),b=villageTime(t)
   assert.deepEqual([a.time,b.time,a.offsetMinutes,b.offsetMinutes],[before,after,start,end])
   assert.deepEqual(a.prayers,b.prayers)
   assert.equal(a.sunrise,b.sunrise)
   assert.ok(b.engineHour>a.engineHour&&b.engineHour-a.engineHour<.001)
   for(const p of a.prayers){
     assert.equal(villageTime(p.at).offsetMinutes,end)
     assert.equal(villageTime(p.at).time,p.time)
   }
 }
})

test('winter sunrise, transit and sunset agree with the Sandala daily table',()=>{
 // https://kolil.co.il/en/shabbat/sandala — 28 December 2026
 const d=local('2026-12-28T00:00Z')
 for(const [at,time] of [[d.sunrise,'06:40'],[d.solarNoon,'11:40'],[d.sunset,'16:41']]){
   near(villageTime(at).hour*60,minutes(time),1)
 }
 assert.equal(d.season,'winter')
})

test('summer angles and event times agree with nearby Jenin across the valley',()=>{
 // https://www.timeanddate.com/sun/palestine/jenin?month=6 — 19 June 2026
 const d=local('2026-06-19T10:00Z')
 assert.equal(d.season,'summer')
 for(const [at,time,az] of [[d.sunrise,'05:31',61],[d.solarNoon,'12:40',180],[d.sunset,'19:48',299]]){
   near(villageTime(at).hour*60,minutes(time),1.5)
   near(solarPosition(at).azimuth,az,1)
 }
 near(solarPosition(d.solarNoon).elevation,81,.3)
})

test('the five MWL prayers match the published Sandala timetable within minute rounding',()=>{
 // https://qurangallery.com/prayer/israel/northern-district/sandala — 1 November 2026
 const times=prayerTimes(Date.parse('2026-11-01T10:00Z'))
 assert.deepEqual(times.map(p=>p.id),['fajr','dhuhr','asr','maghrib','isha'])
 const published=['04:33','11:22','14:25','16:48','18:07']
 times.forEach((p,i)=>near(minutes(p.time),minutes(published[i]),1))
})

test('full leap year has ordered daily prayers and continuous sunrise-aware engine input',()=>{
 const rad=Math.PI/180,lat=VILLAGE_LAT*rad
 const seasonAngles={winter:-21,spring:8,summer:21,autumn:-8}
 for(let t=Date.UTC(2028,0,1);t<Date.UTC(2029,0,1);t+=day){
   const d=villageTime(t)
   const [fajr,dhuhr,asr,maghrib,isha]=d.prayers.map(p=>p.at)
   assert.ok(fajr<d.sunrise&&d.sunrise<dhuhr&&dhuhr<asr&&asr<maghrib&&maghrib<isha)
   assert.ok(dhuhr>=d.solarNoon&&dhuhr-d.solarNoon<minute)
   assert.ok(maghrib>=d.sunset&&maghrib-d.sunset<minute)
   near(solarPosition(fajr).elevation,-18,.26)
   near(solarPosition(isha).elevation,-17,.26)
   const shadow=instant=>1/Math.tan(rad*solarPosition(instant).elevation)
   near(shadow(asr)-shadow(d.solarNoon),1,.042)
   for(const at of [d.sunrise,d.sunset]){
     const {x,y,z,elevation}=solarPosition(at)
     near(elevation,-.833,.00001)
     near(Math.hypot(x,y,z),1,1e-10)
     assert.equal(x>0,at===d.sunrise)
     const decl=seasonAngles[d.season]*rad
     const angle=15*rad*(engineHour(at,d.season)-12)
     near(Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(angle),0,1e-9)
   }
   assert.equal(engineHour(d.solarNoon),12)
   assert.ok(d.engineHour>=0&&d.engineHour<24)
 }
})
