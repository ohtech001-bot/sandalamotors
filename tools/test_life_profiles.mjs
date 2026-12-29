import assert from 'node:assert/strict'
import {test} from 'node:test'
import {profileSession} from '../lifeProfiles.js'
import {readSave,writeSave} from '../storage.js'

function memory(){
 const values=new Map()
 return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}
}
function fresh(){
 Object.defineProperty(globalThis,'localStorage',{value:memory(),configurable:true})
 Object.defineProperty(globalThis,'sessionStorage',{value:memory(),configurable:true})
}
test('Separate lives preserve existing records, preferences and road checkpoints',()=>{
 fresh()
 const original={cash:18500,owned:[0,12],damage:{12:16},id:12,graphics:0,reduceMotion:true,volume:0,lang:'en',
   district:{liveSettings:true,clock:'13',weather:'clear',adhan:false,visits:['piano'],completed:true}}
 writeSave(original)
 const raw=localStorage.getItem('sandala'),profile=profileSession()
 profile.checkpoint({x:4,z:7,a:1,foot:true})
 profile.checkpoint({x:NaN,z:1,a:1})
 assert.equal(profile.change(2,true,original),true)
 assert.equal(profile.change(2,true,original),false)
 assert.equal(profile.change(55,true,original),false)
 const second=profileSession()
 assert.equal(second.launch,'walk')
 assert.equal(profileSession().launch,'')
 assert.equal(second.slot,2)
 assert.equal(second.location(),null)
 const data=readSave({},2)
 assert.equal(data.cash,500)
 assert.deepEqual(data.owned,[])
 assert.equal(data.volume,0)
 assert.equal(data.district.adhan,false)
 assert.equal(data.district.completed,false)
 assert.deepEqual(data.district.visits,[])
 assert.equal(data.lang,'en')
 second.checkpoint({x:3,z:0,a:0})
 writeSave({...data,cash:901},2)
 assert.equal(localStorage.getItem('sandala'),raw)
 assert.equal(second.change(1,false),true)
 const back=profileSession()
 assert.equal(back.slot,1)
 assert.equal(back.launch,'resume')
 assert.deepEqual(back.location(),{x:4,z:7,a:1,foot:true})
 assert.equal(back.profiles()[1].cash,901)
})
test('Future and corrupt saves are never treated as empty slots',()=>{
 fresh()
 localStorage.setItem('sandala.life.2','broken')
 localStorage.setItem('sandala.life.3.backup','{"version":8000}')
 const profile=profileSession()
 for(const n of [2,3])assert.equal(profile.change(n,true,{}),false)
 assert.equal(writeSave({cash:0},3),false)
 assert.equal(localStorage.getItem('sandala.life.2'),'broken')
 assert.equal(localStorage.getItem('sandala.life.3.backup'),'{"version":8000}')
 assert.equal(profile.change(4,false),false)
 localStorage.setItem('sandala.road','junk')
 assert.equal(profile.location(),null)
})
