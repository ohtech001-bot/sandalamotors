import * as T from 'three'
import {bike as standardBike} from './bike'
import {realBike} from './superbike'
import {fitting} from './fitting'
import {graphics,resolution} from './graphics.js'
export function bike(...args){return realBike(...args)||standardBike(...args)}
import {createInteriors} from './interiors'
import panorama from './assets/fast/horizon.webp'
export const horizon=new T.TextureLoader().load(panorama)
horizon.mapping=T.EquirectangularReflectionMapping
horizon.colorSpace=T.SRGBColorSpace
// Only interiors own a secondary scene. The geographic district stays alive
// while a visitor inspects a bike, tries on gear, or receives care.
export function createRooms(){
 const renderer=graphics(),canvas=renderer.domElement
 let interiors,fittingRoom,rotation=0,drag
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0||!document.querySelector('dialog[open][data-panel="shop"]'))return
   drag={x:e.clientX,id:e.pointerId}
   canvas.setPointerCapture(e.pointerId)
 })
 canvas.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return
   rotation+=(e.clientX-drag.x)*.014
   drag.x=e.clientX
 })
 canvas.addEventListener('lostpointercapture',()=>{drag=null})
 return {
   inside(mode,state,save,time,dt){
     resolution(save)
     interiors??=createInteriors(renderer,bike)
     interiors.render(mode,state,save,time,dt)
   },
   fitting(save,time){
     resolution(save)
     fittingRoom??=fitting(horizon)
     fittingRoom.render(renderer,save,time,rotation)
   }
 }
}
