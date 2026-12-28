import * as T from 'three'

// Fictional shops for game deliveries. Only use blank residential ground
// floors with a usable view across a mapped street, never landmark walls.
const stores=[
 ['مخبز التنور','Tannour Bakery'],['سوق الربيع','Spring Market'],['بنّ البلد','Village Coffee'],['أزهار الندى','Dew Flowers'],
 ['عصائر الواحة','Oasis Juice'],['دار الأناقة','Style House'],['خوذ الطريق','Road Helmets'],['ركن التقنية','Tech Corner'],
 ['خبز وحطب','Woodfire Bakery'],['ثمار السهل','Valley Produce'],['محامص الدار','House Roastery'],['ورد الجوري','Damask Rose'],
 ['رمانة','Pomegranate'],['خيوط','Threads'],['عالم الدراجات','Moto World'],['مدار للهواتف','Orbit Phones'],
 ['فرن الحارة','Quarter Oven'],['خيرات الأرض','Harvest Market'],['قهوة الساحة','Square Coffee'],['بتلات','Petals'],
 ['ليمون ونعناع','Lemon and Mint'],['نسيج','Weave'],['درب السباق','Race Trail'],['نقطة اتصال','Connect'],
 ['سنابل','Wheat Bakery'],['بستان الخضار','Greengrocer']
]
const colors=['#733319','#145743','#402e27','#803753','#b14717','#364558','#283443','#104463']
const accents=['#ffc979','#ddeb93','#e5bc8c','#ffd3cc','#ffe090','#e0d2b9','#ff8228','#97ddff']
const captions=['خبز طازج','خضار وفواكه','قهوة محمصة','ورد وهدايا','عصير طبيعي','أزياء','معدّات السائق','هواتف ذكية']

export function shopPlans(geo,habitat,net){
 const sites=[],taken=new Set()
 const [sx,sz]=geo.spawn
 for(const b of geo.buildings){
   if(b.kind!=='yes'||b.height<2.95)continue
   const points=b.points
   const winding=Math.sign(points.reduce((sum,[x,z],i)=>{
     const [a,c]=points[(i+1)%points.length]
     return sum+x*c-z*a
   },0))
   for(let j=0;j<points.length;j++){
     const [a,c]=points[j],[u,v]=points[(j+1)%points.length]
     const len=Math.hypot(u-a,v-c)
     if(len<6.8)continue
     const nx=(v-c)*winding/len,nz=(a-u)*winding/len
     const x=(u+a)/2,z=(v+c)/2
     const d=Math.hypot(x-sx,z-sz)
     if(d>520)continue
     const stop=net.project(x,z,net.segments,net.largest)
     const clearance=stop.distance-stop.edge.r
     if(clearance<.29||clearance>4.7||!['residential','unclassified','secondary','tertiary'].includes(stop.edge.road.kind))continue
     if((stop.x-x)*nx+(stop.z-z)*nz<.89*stop.distance||habitat.sanctuary(x,z,14))continue
     if(geo.landmarks.some(l=>Math.hypot(x-l.x,z-l.z)<16))continue
     const width=Math.min(8.8,len-.64)
     if([-.5,0,.5].some(t=>{
       const X=x+t*width*nz,Z=z-t*width*nx
       const edge=net.project(X,Z)
       return edge.distance-edge.edge.r<.27||
         habitat.blocked(X+nx*.6,Z+nz*.6,.24)
     }))continue
     sites.push({x,z,nx,nz,width,building:b.id,clearance,d,score:d*.08+clearance*3-(x>sx&&x<sx+60&&Math.abs(z-sz)<26?20:0)})
   }
 }
 sites.sort((a,b)=>a.score-b.score)
 const result=[]
 for(const s of sites){
   if(taken.has(s.building)||result.some(q=>Math.hypot(s.x-q.x,s.z-q.z)<10))continue
   taken.add(s.building)
   const i=result.length,[ar,en]=stores[i]
   result.push({...s,kind:'shop',id:'shop-'+i,ar,en})
   if(result.length===stores.length)break
 }
 return result
}

// The signs occupy two columns. The lower half holds eight trade windows
// and a shared view through the double doors. UV insets protect mip edges.
function windowArt(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=2048
 const c=canvas.getContext('2d')
 function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function oval(color,x,y,w,h,a=0){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill()
 }
 function ramp(y,h,...inks){
   const g=c.createLinearGradient(0,y,0,y+h)
   inks.forEach((ink,i)=>g.addColorStop(i/(inks.length-1),ink))
   return g
 }
 function text(label,x,y,sz,color,max){
   c.font='900 '+sz+'px Cairo, Tahoma, sans-serif'
   c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(label,x,y,max)
 }
 for(let i=0;i<stores.length;i++){
   const k=i%8,t=accents[k]
   c.save()
   c.translate(i%2*1024,Math.floor(i/2)*88)
   rect(colors[k],0,0,1024,88)
   rect(ramp(0,88,'#ffffff2a','#00000000','#00000040'),0,0,1024,88)
   for(const y of [5,81])rect(t,4,y,1016,2)
   for(const x of [118,906]){
     oval(t,x,44,36,33)
     oval(colors[k],x,44,33,30)
     if(k===0){
       oval(t,x,44,24,14,-.3)
       for(const d of [-10,0,10])oval(colors[k],x+d,40-d*.3,2,6,-.65)
     }else text(['','✦','☕','✿','✺','✦','⚡','◆'][k],x,43,36,t,46)
   }
   text(stores[i][0],512,44,61,'#fff5df',384)
   text(captions[k],232,44,23,t,130)
   text(stores[i][1].toUpperCase(),792,45,20,t,130)
   c.restore()
 }
 const fruits=['#ec5031','#f49824','#7fba35','#ffcf36','#b83e44','#719242']
 const goods=['#efcf9e','#b4633b','#db8d43','#793827','#a6683a','#f5bd72']
 const cloth=['#cc4632','#dbac63','#e9dcc0','#305354','#5d7994','#28242a']
 for(let k=0;k<9;k++){
   c.save()
   c.translate(k===8?1800:k%4*450,1152+(k>=4&&k<8?448:0))
   const width=k===8?248:450
   c.beginPath();c.rect(0,0,width,448);c.clip()
   rect(ramp(0,448,'#19141a','#845a39','#211d20','#150f0c'),0,0,width,448)
   for(let x=0;x<width;x+=24)rect('#00000040',x,0,3,448)
   for(let x=53;x<width;x+=115){
     const g=c.createRadialGradient(x,68,1,x,68,86)
     g.addColorStop(0,'#ffde9190');g.addColorStop(1,'#ffbd5300')
     rect(g,x-86,0,172,160)
     rect('#171717',x-1,0,2,44)
     oval('#2d2624',x,48,18,10)
     oval('#fff2bc',x,53,17,4)
   }
   for(let j=0;j<3;j++){
     const y=164+j*102
     const count=[8,15,9,7,12,6,5,9,6][k],w=width/count
     for(let i=0;i<count;i++){
       const x=(i+.5)*w,n=(j*3+i)%6
       const tint=cloth[n]
       if(k===0){
         for(let r=2;r>=0;r--){
           const cy=y-14-r*21,rx=x+r*1.2
           oval('#382015',rx,cy+2,26,14)
           oval(ramp(cy-14,26,'#f4cf8b',goods[(i+r+j)%3],'#873812'),rx,cy,25,13,-.1)
           for(let d=-10;d<11;d+=10)oval('#ffedb9',rx+d,cy-3,2.5,7,-.55)
         }
       }else if(k===1||k===3){
         for(let r=0;r<3;r++){
           const cy=y-15-r*21
           if(k===1){
             oval(fruits[(Math.floor(i/4)+j*2)%6],x+r*3,cy,14,14)
             oval('#ffffff70',x-4+r*3,cy-5,3,3)
           }else{
             oval('#38894c',x-12,cy,19,8,.34)
             oval('#478530',x+9,cy-5,14,9,-.78)
             for(let a=0;a<6;a++)oval(['#f7e6ba','#de5461','#ec9cc2'][n%3],x+9*Math.cos(a),cy+8*Math.sin(a),7,6)
             oval('#ffbe61',x,cy,6,6)
           }
         }
         rect('#714a2b',x-w/2,y-15,w,15)
         rect('#c5985c',x-w/2,y-15,w,3)
       }else if(k===6){
         oval(tint,x,y-37,39,37)
         oval('#0e1525',x-10,y-35,33,22)
         oval('#85b8e0',x-16,y-46,18,4,-.15)
         rect(tint,x-37,y-14,49,11)
       }else if(k===5){
         rect(tint,x-25,y-68,50,66)
         rect(tint,x-34,y-65,68,23)
         oval('#251b16',x,y-68,11,9)
         rect('#ffffff45',x-20,y-53,6,46)
       }else{
         const h=k===8?41:k===7?66:55+8*(n%3)
         rect(k===4?fruits[n]:k===2?goods[n]:'#15161d',x-w*.34,y-h,w*.68,h)
         if(k===4)rect('#fff7cd',x-w*.17,y-h-7,w*.34,8)
         if(k===7)rect(ramp(y-h,h,tint,'#181c32'),x-w*.3,y-h+3,w*.6,h-8)
         else rect('#f3deb4',x-w*.34,y-h*.66,w*.68,h*.32)
         rect('#ffffff36',x-w*.28,y-h,3,h)
       }
     }
     rect('#170f0a',0,y,width,17)
     rect('#b68355',0,y,width,5)
     for(let x=32;x<width;x+=105)rect('#f3dcad',x,y+3,23,10)
   }
   rect('#101b3054',0,0,width,448)
   rect(ramp(0,448,'#172637ac','#91c5fb26','#ffb05000','#1b172559'),0,0,width,448)
   if(k===8){
     rect('#1113268c',0,0,width,448)
     rect('#253026',23,137,79,41)
     text('مفتوح',63,157,22,'#ffe7b4',69)
   }else{
     rect(colors[k],0,376,width,72)
     text(captions[k],width/2,410,30,accents[k],294)
   }
   c.transform(1,0,-.31,1,0,0)
   rect('#c6ecff13',150,0,64,448)
   rect('#c6ecff15',233,0,15,448)
   c.restore()
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}

export function createShops(scene,geo,height,habitat,net){
 const places=shopPlans(geo,habitat,net),group=new T.Group(),map=windowArt()
 habitat.setShops?.(places)
 const signs={xyz:[],uv:[],idx:[]},glass={xyz:[],uv:[],idx:[]},items=[]
 const helper=new T.Object3D()
 places.forEach(({x,z,nx,nz,width,clearance},i)=>{
   const k=i%8,h=height(x,z)+.12,angle=Math.atan2(nx,nz),depth=clearance>1.75?.47:.18
   function box(color,u,y,d,w,b,l){
     helper.position.set(x+nz*u+nx*d,h+y,z-nx*u+nz*d)
     helper.scale.set(w,b,l)
     helper.rotation.y=angle;helper.updateMatrix()
     items.push([helper.matrix.clone(),color])
   }
   function quad(batch,u,y,d,w,b,a,t,W,H){
     const start=batch.xyz.length/3
     for(const [s,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const offset=u+s*w/2
       batch.xyz.push(x+nz*offset+nx*d,h+y+v*b/2,z-nx*offset+nz*d)
       batch.uv.push((a+(s>0?W-3:3))/2048,1-(t+(v<0?H-3:3))/2048)
     }
     batch.idx.push(start,start+1,start+2,start,start+2,start+3)
   }
   const frame='#2c2624',tint=colors[k],metal='#ccb490'
   const span=(width-1.7)*.5
   box(frame,0,1.39,depth*.45,width,2.87,depth)
   box('#9d9382',0,-.25,depth*.54,width,.77,depth+.1)
   box(metal,0,.13,depth+.02,width,.047,.068)
   quad(glass,0,1.18,depth,1.65,2.30,1800,1152,248,448)
   for(const s of [-1,1]){
     const pos=s*(span*.5+.85)
     quad(glass,pos,1.24,depth,span-.07,2.20,k%4*450,1152+Math.floor(k/4)*448,450,448)
     for(const u of [s*(width/2-.045),s*.85])box(frame,u,1.24,depth+.025,.069,2.34,.066)
     box(frame,pos,1.48,depth+.03,.055,1.82,.055)
     box(metal,s*.11,1.1,depth+.065,.03,.53,.042)
     box(frame,s*.017,1.18,depth+.028,.032,2.34,.055)
     for(const y of [.57,1.84])box(frame,pos,y,depth+.016,span,.035,.04)
   }
   box(tint,0,2.78,depth+.01,width+.08,.746,.16)
   quad(signs,0,2.78,depth+.096,width,.72,i%2*1024,Math.floor(i/2)*88,1024,88)
   box(frame,0,3.174,depth+.033,width+.13,.054,.29)
   box(tint,0,2.381,depth+.08,width+.1,.077,.37)
   for(let j=0;j<26;j++)box(j%2?tint:accents[k],((j+.5)/26-.5)*width,2.286,depth+.239,width/26,.145,.064)
 })
 const sign=new T.MeshStandardMaterial({map,metalness:.14,roughness:.49,emissiveMap:map,emissive:0xffffff})
 const pane=new T.MeshStandardMaterial({map,metalness:.25,roughness:.18,envMapIntensity:.74,emissiveMap:map,emissive:0xffd19a})
 for(const [layer,material] of [[signs,sign],[glass,pane]]){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(layer.xyz,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(layer.uv,2))
   g.setIndex(layer.idx);g.computeVertexNormals()
   const m=new T.Mesh(g,material)
   m.receiveShadow=true;group.add(m)
 }
 const trim=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({metalness:.28,roughness:.51}),items.length)
 const tone=new T.Color()
 items.forEach(([matrix,color],i)=>{trim.setMatrixAt(i,matrix);trim.setColorAt(i,tone.set(color))})
 trim.receiveShadow=true
 group.name='Village storefronts'
 group.add(trim);scene.add(group)
 function update(p,options){
   group.visible=places.some(s=>(p.x-s.x)**2+(p.z-s.z)**2<240**2)
   const night=1-T.MathUtils.smoothstep(Math.sin(((options.hour??12)-6)*Math.PI/12),-.1,.24)
   sign.emissiveIntensity=.25+night*.67
   pane.emissiveIntensity=.29+night*.8
   pane.roughness=options.weather==='rain'?.115:.18
 }
 return {places,update,dispose(){
   group.removeFromParent()
   for(const m of group.children){m.geometry.dispose();m.material.dispose()}
   trim.dispose();map.dispose()
 }}
}
