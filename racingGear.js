import * as T from 'three'
const {sin,cos,PI}=Math
const ink=0x0d1117,tar=0x181f28,metal=0x586471,graphite=0x303948
const off=([x,y,z],u,v,w)=>[x+u,y+v,z+w]

// Both finishes use the existing two batched meshes. A one-byte mask
// distinguishes the lens from the painted shell without a transparent pass.
export function gearFinish(leather,armor,windowRange){
 const mask=new Uint8Array(armor.geometry.attributes.position.count)
 mask.fill(1,...windowRange)
 armor.geometry.setAttribute('lens',new T.BufferAttribute(mask,1))
 const lacquer=armor.material
 lacquer.roughness=.32;lacquer.metalness=.12
 lacquer.customProgramCacheKey=()=>'sandala-iridium-2'
 lacquer.onBeforeCompile=s=>{
   s.vertexShader='attribute float lens; varying float vLens;\n'+s.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\nvLens=lens;')
   s.fragmentShader='varying float vLens;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    roughnessFactor=mix(roughnessFactor,.12,vLens);
    metalnessFactor=mix(metalnessFactor,.86,vLens);
    vec3 eye=normalize(vViewPosition);
    vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    float rim=pow(1.-clamp(dot(normal,eye),0.,1.),2.);
    vec3 metalTint=mix(vec3(.028,.04,.07),vec3(.083,.181,.245),smoothstep(.08,.65,ray.y+rim*1.27));
    diffuseColor.rgb=mix(diffuseColor.rgb,metalTint,vLens);
   `).replace('#include <opaque_fragment>',`
    float sky=smoothstep(-.18,.58,ray.y);
    float horizon=1.-smoothstep(.0,.11,abs(ray.y-.075));
    float strip=pow(max(0.,dot(ray,normalize(vec3(.3,.93,-.22)))),55.);
    vec3 hue=mix(vec3(.009,.014,.021),vec3(.062,.145,.222),sky);
    outgoingLight+=vLens*((.27+sky*.58)*hue+vec3(.58,.69,.73)*horizon*.26);
    outgoingLight+=(.034+vLens*.42+rim*.22)*(strip*vec3(1.,.94,.81)+sky*vec3(.039,.075,.094));
    #include <opaque_fragment>
   `)
 }
 const hide=leather.material
 hide.metalness=.025;hide.roughness=.58
 hide.customProgramCacheKey=()=>'sandala-hide-1'
 hide.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 vCut;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCut=position;')
   s.fragmentShader='varying vec3 vCut;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 weave=vec2(vCut.x+vCut.z*.63,vCut.y+.26*vCut.z)*482.;
    float fade=1.-smoothstep(.42,1.2,length(fwidth(weave)));
    float stitch=sin(weave.x+weave.y)*cos(weave.y-weave.x)*fade;
    diffuseColor.rgb*=.97+.12*stitch;
    roughnessFactor+=.12*stitch;
   `).replace('#include <opaque_fragment>',`
    float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    outgoingLight+=vec3(.044,.053,.062)*edge*edge*edge;
    #include <opaque_fragment>
   `)
 }
}

// Thin curved impact plates wrap the outside of a joint. The dark rubber
// lip sits below the slider and its coloured stripe follows the same curve.
export function slider(p,s,base,w,h,d,angle,c){
 const a=cos(angle),b=sin(angle)
 const ring=(band,t)=>{
   const [q,depth]=band
   const v=h*q*cos(t),x=w*depth
   // Taper towards the lower edge. The moulded knee and shoulder cups
   // follow the limb instead of ending in concentric metal discs.
   const rim=d*q*sin(t)*(.91+.12*cos(t))+.22*v
   return off(base,s*(x*a-b*v),x*b+a*v,rim)
 }
 const bands=[[.53,-.64,ink],[1,.03,ink],[.91,.41,tar],[.86,.52,c],[.77,.65,graphite],[.45,.86,tar],[0,.92,tar]]
 for(let k=1;k<bands.length;k++)p.grid(bands[k][2],2,12,(i,j)=>ring(bands[k-1+i],j*PI/6))
}

// Curled fingers close around the grip. The thumb crosses underneath the
// index finger, while hard knuckle protectors stay outside the palm.
export function gauntlet(m,p,wrist,s,c){
 const at=(x,y,z)=>off(wrist,s*x,y,z)
 m.shell(tar,[[-.044,.029,.039,.011],[-.018,.031,.051,.025],[.028,.019,.054,.037],
   [.051,.015,.05,.041],[.079,.009,.048,.038]].map(([z,y,w,h])=>[wrist[2]+z,wrist[1]+y,w,h,wrist[0]]),10,.74)
 for(let i=0;i<4;i++){
   const x=(i-1.5)*.024,small=i===3?.85:1
   m.grid(i===3?tar:ink,6,7,(k,j)=>{
     const a=.03+k*.625,b=j*2*PI/7,r=.0117*small
     return at(x+cos(b)*r,.004+cos(a)*(.037+sin(b)*r),-.008-sin(a)*(.039+sin(b)*r))
   })
   p.oval(i===0?c:graphite,at(x,.052-i*.001,.002),.0114,.009,.019,6)
   m.pipe(metal,at(x-.008,.019,-.055),at(x+.008,.019,-.055),.0019,.0019,4)
 }
 m.pipe(tar,at(-.039,.014,.043),at(-.043,-.021,.009),.018,.015,8)
 m.pipe(tar,at(-.043,-.021,.009),at(-.023,-.027,-.021),.015,.011,8)
 p.shell(graphite,[[.009,.052,.038,.004],[.024,.056,.044,.009],
   [.041,.053,.039,.006],[.052,.052,.026,.002]].map(([z,y,w,h])=>[wrist[2]+z,wrist[1]+y,w,h,wrist[0]]),8,.61)
 m.pipe(c,at(-.035,.059,.033),at(.029,.059,.033),.003,.003,5)
}

export function trackBoot(m,p,s,heel,c){
 const section=(color,rows)=>m.shell(color,rows.map(([z,y,w,h,x=0])=>[heel[2]+z,heel[1]+y,w,h,heel[0]+s*x]),10,.67)
 section(tar,[[-.222,-.056,.027,.016,.014],[-.20,-.05,.056,.033,.013],
  [-.146,-.043,.062,.041,.012],[-.092,-.029,.056,.048,.005],
  [-.048,-.004,.06,.072],[.018,.008,.061,.076],[.063,-.003,.047,.046],[.071,-.013,.018,.025]])
 section(ink,[[-.224,-.067,.026,.008,.016],[-.199,-.078,.06,.014,.013],[-.152,-.077,.065,.014,.012],
  [-.079,-.067,.061,.014],[.03,-.056,.061,.021],[.064,-.049,.051,.012]])
 const at=(x,y,z)=>off(heel,s*x,y,z)
 p.shell(graphite,[[-.218,-.052,.016,.015,.043],[-.184,-.047,.018,.025,.066],
   [-.145,-.046,.014,.021,.067],[-.131,-.047,.009,.013,.065]].map(([z,y,w,h,x])=>[heel[2]+z,heel[1]+y,w,h,heel[0]+s*x]),6,.52)
 p.pipe(c,at(.062,-.026,-.18),at(.073,-.026,-.149),.004,.004,5)
 slider(p,s,at(.045,.015,.004),.026,.042,.044,0,c)
 for(let i=0;i<4;i++){
   const y=.004-i*.008,z=-.078-i*.014
   m.pipe(graphite,at(-.035,y,z),at(.05,y,z),.005,.006,6)
 }
}

export function fullFace(m,p,y,z,shell,c){
 const levels=[
   [-.145,.078,.127,-.049],[-.137,.112,.156,-.039],[-.114,.132,.17,-.032],
   [-.085,.146,.178,-.019],[-.047,.155,.18,-.006],[-.011,.161,.183,.001],
   [.042,.161,.181,.005],[.082,.153,.174,.007],[.119,.13,.151,.01],
   [.146,.097,.115,.012],[.166,.055,.071,.012],[.172,.008,.011,.012]
 ]
 m.loft(ink,[[y-.151,0,0,z-.05],[y-.154,.067,.101,z-.058],[y-.148,.097,.145,z-.046],[y-.138,.115,.155,z-.04]],22,.88)
 // Positive curvature lets the shell meet the visor at either hinge.
 const point=(t,v,lift=0)=>{
   const a=v*1.474,r=1-t*t*.037
   return [sin(a)*(.171+lift)*r,y+.014+.06*t+.009*cos(a)-t*v*v*.025,
     z-(.204+lift)*cos(a)*r-.005]
 }
 const start=p.xyz.length/3
 p.grid(0xffffff,7,29,(i,j)=>point(i/3-1,j/14-1),false,false)
 p.visor=[start,p.xyz.length/3]
 for(const s of [-1,1]){
   p.grid(ink,3,29,(i,j)=>point(s*(.985+i*.1),j/14-1,[.001,.002,-.008][i]),false,false)
   p.grid(metal,2,29,(i,j)=>point(s*(.963+i*.02),j/14-1,.001),false,false)
   const at=(x,h,d)=>[s*x,y+h,z+d]
   const bolt=(color,x,w,r)=>p.pipe(color,at(x,.012,-.023),at(x+w,.012,-.023),r,r,12)
   bolt(ink,.152,.019,.03);bolt(graphite,.17,.003,.021)
   bolt(metal,.173,.003,.01);bolt(ink,.176,.001,.005)
   // Recessed fastening plate, hinge screw, chin intake and rubber seal.
   for(const h of [-.011,.011]){
     p.pipe(metal,at(.17,.012+h,-.038),at(.175,.012+h,-.038),.003,.003,7)
   }
   for(let j=0;j<3;j++){
     const h=-.088-j*.009
     p.pipe(ink,at(.07,h,-.191),at(.101,h+.018,-.164),.003,.002,6)
   }
   p.shell(ink,[[z-.16,y+.107,.008,.004,s*.047],[z-.142,y+.12,.019,.01,s*.055],
     [z-.089,y+.148,.013,.008,s*.056],[z-.044,y+.158,.002,.001,s*.044]],8,.73)
   p.shell(shell,[[z+.034,y+.113,.018,.004,s*.103],[z+.096,y+.103,.043,.016,s*.091],
     [z+.153,y+.09,.054,.012,s*.072],[z+.189,y+.079,.056,.005,s*.058]],8,.62)
   p.pipe(c,at(.117,.076,.181),at(.008,.076,.192),.0035,.004,5)
   p.panel(ink,[at(.015,-.111,-.204),at(.097,-.065,-.164),at(.062,-.1,-.188),at(.024,-.12,-.205)],s)
 }
 p.shell(ink,[[z-.214,y-.107,.031,.013],[z-.208,y-.106,.041,.02],
   [z-.187,y-.104,.054,.029]],10,.68)
 for(let j=0;j<3;j++)p.box(graphite,[0,y-.113+j*.007,z-.214],.052+j*.003,.0025,.004)
 p.shell(tar,[[z+.142,y+.065,.079,.009],[z+.169,y+.054,.096,.016],
   [z+.187,y+.054,.073,.004]],10,.54)
 return levels
}
