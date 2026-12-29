// Keep the courier's position and the active handover distinct at every zoom.
// Use a parcel for collections, and a flag for drop-offs even without colour.
export const legColor=job=>job.offer.legs[job.index].pickup?'#63e8dc':'#ffb054'

export function deliveryPin(ctx,job,x,y,scale=1){
  const pickup=job.offer.legs[job.index].pickup
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(scale,scale)
  ctx.fillStyle=legColor(job)
  ctx.strokeStyle='#081728'
  ctx.lineWidth=1.9
  ctx.lineJoin='round'
  ctx.lineCap='round'
  ctx.beginPath()
  ctx.moveTo(0,4)
  ctx.bezierCurveTo(-2,1,-11,-4,-11,-12)
  ctx.arc(0,-12,11,Math.PI,2*Math.PI)
  ctx.bezierCurveTo(11,-4,2,1,0,4)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  if(pickup){
    ctx.rect(-5.6,-16.6,11.2,9.6)
    ctx.moveTo(0,-16.6)
    ctx.lineTo(0,-13)
    ctx.stroke()
  }else{
    ctx.moveTo(-4,-6)
    ctx.lineTo(-4,-18)
    ctx.lineTo(6,-16)
    ctx.lineTo(3,-13)
    ctx.lineTo(6,-10)
    ctx.lineTo(-4,-12)
    ctx.fillStyle=ctx.strokeStyle
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}
