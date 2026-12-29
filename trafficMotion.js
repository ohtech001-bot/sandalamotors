// Deliberately fictional silhouettes and paint pairings. The first eight cover
// all four bodies even in villages with few spawn anchors. A larger share of
// light neutral finishes keeps the two distant and detailed meshes consistent.
const mix=[
 [0,0xf0eee8,2.12],[1,0xb8c1c7,1.92],[2,0x4c565c,2.25],[1,0xf1efeb,1.92],
 [3,0xe9e8df,1.52],[0,0x344c61,2.12],[2,0xd4d6d4,2.25],[0,0x883936,2.12],
 [1,0x24272c,1.92],[2,0xf0eee8,2.25],[1,0x758089,1.92],[3,0xbfc3bf,1.52]
]
export const trafficProfile=id=>mix[id%mix.length]

// Keep a continuous odometer through distance culling. Stop lamps remain on
// briefly as braking ends, even when the arrival speed equals the new limit.
export function advanceChassis(c,dt,oldSpeed,oldYaw){
 if(dt<=0)return
 c.travel=(c.travel||0)+c.speed*dt
 const acceleration=(c.speed-oldSpeed)/dt
 c.stopLamp=c.limit===0||acceleration<-.25 ? .16 : Math.max(0,(c.stopLamp||0)-dt)
 const change=oldYaw-c.a
 const blend=1-Math.exp(-dt*8)
 const yawRate=Math.atan2(Math.sin(change),Math.cos(change))/dt
 c.turnRate=(c.turnRate||0)+(yawRate-(c.turnRate||0))*blend
 c.load=(c.load||0)+(acceleration-(c.load||0))*blend
}

export function indicatorSide(c){
 const {lane,next,length}=c.link
 // At a roundabout signal at the exit, not on each curved survey segment.
 if(lane.edge.road.roundabout)return next.edge.road.roundabout?0:1
 if(lane.b.links.length<3||length-c.d>Math.max(13,c.speed*2.2))return 0
 const turn=lane.dx*next.dz-lane.dz*next.dx
 return Math.abs(turn)>.35?Math.sign(turn):0
}

// The traffic shell, glass and four axles share one indexed draw. Reuse
// streetFinish's wheel spin and lights, then steer front wheels around the
// centres of their hubs. Spring travel affects the shell only, so tyre
// contact stays on the road. No per-frame buffers or extra mesh draws.
export function addTrafficMotion(finish,profile){
 const [,width,radius,front,rear]=profile
 const compile=finish.onBeforeCompile
 const motion=finish.userData.drive.clone().set(0,1,0,0)
 finish.onBeforeCompile=shader=>{
   compile(shader)
   shader.uniforms.chassis={value:motion}
   shader.uniforms.halfTrack={value:width-.134}
   shader.vertexShader='uniform vec4 chassis; uniform float halfTrack;\n'+shader.vertexShader
    .replace('#include <defaultnormal_vertex>',`
      mat2 steerAxle=mat2(chassis.y,chassis.x,-chassis.x,chassis.y);
      if(axle.y<0.) objectNormal.xz=steerAxle*objectNormal.xz;
      else if(axle.x==0.) objectNormal.xz-=objectNormal.y*chassis.zw;
      #include <defaultnormal_vertex>`)
    .replace('#include <project_vertex>',`
      if(axle.y<0.) {
        vec2 hub=vec2(sign(position.x)*halfTrack,axle.y);
        transformed.xz=hub+steerAxle*(transformed.xz-hub);
      } else if(axle.x==0.) transformed.y+=dot(transformed.xz,chassis.zw);
      #include <project_vertex>`)
 }
 const drive=finish.userData.drive
 return (car,time,light)=>{
   const rate=car.turnRate||0
   const steer=Math.max(-.3,Math.min(.3,Math.atan2((rear-front)*rate,Math.max(2,car.speed))))
   const roll=Math.max(-.014,Math.min(.014,rate*car.speed*.003))
   const pitch=Math.max(-.01,Math.min(.01,-(car.load||0)*.0015))
   motion.set(Math.sin(steer),Math.cos(steer),roll,pitch)
   // Reduced motion supplies a frozen time. Keep the selected lamp steady
   // instead of freezing some drivers in the off phase of their blink.
   const flash=time===0||(time*1.4+car.id*.37)%1<.5
   drive.set(-((car.travel||0)/radius%(Math.PI*2)),light,car.stopLamp>0?2.5:0,flash?indicatorSide(car)*3:0)
 }
}
