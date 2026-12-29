import {BoxGeometry,Group,MathUtils,Mesh,MeshStandardMaterial,MeshBasicMaterial} from 'three'

// The rider and the first-person view share the same normalized timeline.
// First reach the right pocket, then raise the wrist towards the visor.
export const reachPocket=t=>MathUtils.smoothstep(t,0,.28)
export const checkScreen=t=>MathUtils.smootherstep(t,.28,.925)

// At street scale the case is about six pixels wide. Keep the glint and
// emissive face, leaving the full close-up to the separate phone camera.
function createProp(parent){
 const phone=new Group()
 phone.name='Handheld phone'
 phone.add(new Mesh(new BoxGeometry(.075,.151,.009),new MeshStandardMaterial({
   color:0x2e3642,metalness:.52,roughness:.26
 })))
 const screen=new Mesh(new BoxGeometry(.07,.146,.001),new MeshBasicMaterial({color:0x62bdd8}))
 screen.position.z=.005
 phone.add(screen)
 parent.add(phone)
 return phone
}

export function carryPhone(actor,parent,hand,t,yaw=0,seated=false){
 if(t<.275){
   if(actor.handset)actor.handset.visible=false
   return
 }
 const lift=checkScreen(t)
 const phone=actor.handset??=createProp(parent)
 phone.visible=true
 const x=-.046,y=seated?.044+.03*lift:-.101+.213*lift,z=seated?-.047:-.05-.061*Math.sin(lift*Math.PI)
 phone.position.set(x*Math.cos(yaw)+z*Math.sin(yaw),y,z*Math.cos(yaw)-x*Math.sin(yaw)).add(hand)
 phone.rotation.set(-.12-.42*lift,yaw-1.4+1.06*lift,.043,'YXZ')
}
