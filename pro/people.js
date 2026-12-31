import * as T from 'three'
import {Kit,ink,kitMaterial} from './kit.js'

const {sin,cos,PI,abs,sign,pow,max,min}=Math
// Villagers built from subdivided cages. Each garment is its own shell over a
// shared body profile, so cloth, straps and stripes follow the same shape.
const power=(v,e)=>sign(v)*pow(abs(v),e)
function loft(k,rows,tone,{n=12,levels=1,square=.86,folds=0}={}){
 const points=[],faces=[],tags=[],inks={},last=rows.length-1
 rows.forEach(([x,y,z,a,b,fold=0],j)=>{
   for(let i=0;i<n;i++){const t=i/n*2*PI,f=1+fold*cos(t*(folds||5)+j*.35);points.push([x+power(cos(t),square)*a*f,y,z+power(sin(t),square)*b*f])}
   inks[j]=typeof tone==='function'?tone(y,j):tone
 })
 for(let j=0;j<last;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;faces.push([a,a+n,b+n,b]);tags.push(j)}
 faces.push(Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>rows.length*n-1-i));tags.push(0,last)
 k.smooth({points,faces,tags},levels,inks)
}
function blob(k,x,y,z,a,b,c,tone,levels=2){
 const points=[],faces=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]
 for(let i=0;i<8;i++)points.push([x+(i&4?1:-1)*a*1.28,y+(i&2?1:-1)*b*1.28,z+(i&1?1:-1)*c*1.28])
 k.smooth({points,faces,tags:faces.map(()=>'t')},levels,{t:tone})
}
const trunk=[[.8,.158,.112],[.9,.17,.122],[1.02,.152,.108],[1.16,.163,.116],[1.28,.178,.123],[1.37,.18,.112],[1.43,.145,.092],[1.475,.085,.072],[1.505,.06,.06]]
function girth(y){
 let i=1;while(i<trunk.length-1&&trunk[i][0]<y)i++
 const [a,b]=[trunk[i-1],trunk[i]],t=max(0,min(1,(y-a[0])/(b[0]-a[0])));return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
}
// A thin sheet wrapped around the trunk. Angle 0 is the front of the body.
function wrap(k,y0,y1,from,to,tone,{ease=1.05,flare=0,n=10,m=6}={}){
 const P=(i,j)=>{const y=y0+(y1-y0)*j/m,t=from+(to-from)*i/n,[a,b]=girth(max(y,.8)),r=ease+flare*max(0,1.02-y);return [sin(t)*a*r,y,-cos(t)*b*r]}
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=P(i,j),b=P(i+1,j),c=P(i+1,j+1),d=P(i,j+1);k.quad(a,b,c,d,tone);k.quad(d,c,b,a,tone)}
}
// The filmic tone curve deepens saturated cloth, so mix a little grey in.
const shade=new T.Color()
const hex=v=>{shade.set(v);const l=shade.r*.3+shade.g*.59+shade.b*.11;return shade.lerp(new T.Color(l,l,l),.34).multiplyScalar(1.12).getHex()}
const flesh=v=>parseInt(v.slice(1),16)
export function villager(c){
 const group=new T.Group(),material=kitMaterial(),body=new Kit()
 const skin=ink(flesh(c.skin),.58),shirt=ink(hex(c.shirt),.93),dark=ink(hex(c.trousers||'#2c333d'),.94),shoe=ink(0x211b17,.42),white=ink(0xe9e7e0,.9),eye=ink(0xf1eee8,.25),pupil=ink(0x24160e,.15),lip=ink(hex(c.scarf||c.long?'#a4594f':'#8f5244'),.55),brow=ink(hex(c.beard||c.hair||'#2c1d14'),.9)
 const robe=c.wear==='robe',coat=c.wear==='coat'
 for(const s of [-1,1]){
   if(!robe)loft(body,[[s*.092,.075,.004,.058,.066],[s*.093,.12,0,.057,.066],[s*.094,.3,.006,.062,.072],[s*.095,.47,-.004,.066,.074],[s*.092,.66,-.002,.08,.092],[s*.084,.84,0,.088,.108]],dark)
   loft(body,[[s*.096,.004,-.048,.047,.128],[s*.096,.03,-.048,.05,.132],[s*.096,.062,-.03,.046,.108],[s*.095,.1,.012,.043,.055]],shoe,{square:.8})
 }
 const upper=y=>c.wear==='work'&&y<1.02?dark:shirt
 loft(body,trunk.map(([y,a,b])=>[0,y,0,a,b]),upper,{n:16})
 if(robe)loft(body,[[0,.07,.005,.2,.17,.075],[0,.2,.004,.192,.163,.07],[0,.5,0,.18,.146,.05],[0,.82,0,.176,.13,.02],[0,1,0,.163,.118]],shirt,{n:30,folds:7,square:.95})
 if(coat)loft(body,[[0,c.hem||.42,.004,.205,.172,.05],[0,(c.hem||.42)+.1,.003,.2,.166,.045],[0,.8,0,.185,.14,.02],[0,.98,0,.16,.115],[0,1.05,0,.158,.113]],shirt,{n:30,folds:6,square:.95})
 // Collar, placket and buttons.
 loft(body,[[0,1.468,.004,.075,.071],[0,1.5,.002,.066,.066],[0,1.525,.004,.061,.063]],c.wear==='work'?dark:shirt)
 if(!robe||c.vest)wrap(body,.86,1.44,-.045,.045,ink(hex(c.shirt),.8),{ease:1.03,n:2})
 for(let y=1.02;y<1.42;y+=.095){const [,b]=girth(y);blob(body,0,y,-b*1.035-.003,.006,.006,.003,white,1)}
 if(c.wear==='apron'){const cloth=ink(0xd8cdb8,.95);wrap(body,.52,1.03,-1.15,1.15,cloth,{ease:1.1,flare:.16});wrap(body,1.02,1.3,-.62,.62,cloth,{ease:1.07});for(const s of [-1,1])wrap(body,1.28,1.47,s*.5,s*.72,cloth,{ease:1.07,n:2});wrap(body,1,1.035,-PI,PI,ink(0xa8997e,.95),{ease:1.115,n:24,m:1})}
 if(c.wear==='work'){
   const vest=ink(hex(c.vest),.7),strip=ink(0xd9dcda,.25,.2)
   wrap(body,.94,1.42,.16,PI*2-.16,vest,{ease:1.07,n:26});for(const y of [1.04,1.19])wrap(body,y,y+.045,.16,PI*2-.16,strip,{ease:1.085,n:26,m:1})
   for(const s of [-1,1])wrap(body,1.2,1.43,s*.42,s*.66,strip,{ease:1.085,n:2})
 }
 if(robe&&c.vest){const jacket=ink(hex(c.vest),.9);wrap(body,.74,1.45,.34,PI*2-.34,jacket,{ease:1.12,flare:.12,n:28});for(const s of [-1,1])wrap(body,1.1,1.45,s*.26,s*.5,ink(hex(c.vest),.75),{ease:1.14,n:3})}
 if(c.wear==='casual'||c.wear==='mechanic'){wrap(body,.86,.895,-PI,PI,ink(0x33241a,.5),{ease:1.045,n:24,m:1});body.box(0,.878,-.129,.034,.03,.008,ink(0xb9b4a8,.25,.9))}
 if(c.camera){const strap=ink(0x17181b,.7);wrap(body,1.12,1.46,-.52,-.38,strap,{ease:1.05,n:2});wrap(body,1.12,1.46,.38,.52,strap,{ease:1.05,n:2});body.box(0,1.12,-.17,.13,.085,.06,ink(0x1b1c1f,.45));body.lathe(0,0,0,[[0,0,strap]],3);body.tube([0,1.118,-.19],[0,1.118,-.245],.034,ink(0x101113,.3),14,.036,true);body.box(0,1.168,-.17,.045,.022,.045,ink(0x25262a,.4))}
 if(c.wear==='coat'&&c.id==='layan'){for(const s of [-1,1])wrap(body,1.18,1.46,s*.06,s*.34,ink(0xffffff,.85),{ease:1.05,n:3});wrap(body,1.26,1.46,-.1,.1,ink(0x3f7f8a,.9),{ease:1.03,n:3});body.box(.085,1.22,-.127,.05,.032,.004,ink(0x3a88c4,.5))}
 // Neck and head: jaw, cheeks, temples and skull.
 loft(body,[[0,1.46,.008,.055,.055],[0,1.52,.004,.049,.052],[0,1.575,.006,.05,.056]],skin)
 loft(body,[[0,1.528,-.052,.026,.024],[0,1.545,-.036,.05,.058],[0,1.58,-.016,.066,.082],[0,1.625,-.008,.073,.092],[0,1.67,-.004,.076,.096],[0,1.71,0,.077,.098],[0,1.75,.004,.07,.09],[0,1.782,.008,.045,.06]],skin,{n:16,levels:2,square:.94})
 for(const s of [-1,1]){
   blob(body,s*.029,1.672,-.0855,.0125,.0085,.008,eye,1);blob(body,s*.029,1.6715,-.0915,.0062,.0066,.004,pupil,1)
   blob(body,s*.029,1.6815,-.088,.0165,.0052,.0095,skin,1);blob(body,s*.03,1.6945,-.0915,.0185,.0036,.0055,brow,1);blob(body,s*.0765,1.655,.008,.0075,.025,.0155,skin,1)
 }
 blob(body,0,1.655,-.0985,.0075,.021,.0105,skin,1);blob(body,0,1.6385,-.103,.0135,.0085,.0115,skin,1)
 blob(body,0,1.6075,-.0925,.019,.0036,.006,lip,1);blob(body,0,1.6005,-.091,.0165,.0042,.006,lip,1)
 if(c.beard){
   const wool=ink(hex(c.beard),.98);loft(body,[[0,1.505-(c.long?0:.004),-.05,.022,.022],[0,1.53,-.044,.05,.052],[0,1.565,-.026,.0705,.079],[0,1.6,-.006,.0765,.083],[0,1.645,.012,.0775,.07]],wool,{n:14})
   blob(body,0,1.6185,-.0955,.028,.0052,.0085,wool,1);blob(body,0,1.6055,-.1025,.016,.0034,.005,lip,1)
 }
 if(c.hair&&!c.helmet){
   const hair=ink(hex(c.hair),.62);loft(body,[[0,1.655,.05,.066,.05],[0,1.7,.032,.0795,.074],[0,1.735,.014,.0815,.094],[0,1.77,.009,.074,.088],[0,1.798,.01,.05,.06]],hair,{n:14,levels:2})
   if(c.long){loft(body,[[0,1.36,.092,.07,.03,.05],[0,1.46,.078,.086,.045,.05],[0,1.58,.058,.09,.058,.04],[0,1.7,.036,.085,.078,.02],[0,1.75,.03,.07,.07]],hair,{n:18,folds:7});for(const s of [-1,1])loft(body,[[s*.078,1.44,-.004,.012,.02],[s*.08,1.56,-.018,.016,.03],[s*.074,1.7,-.024,.016,.036],[s*.05,1.768,-.03,.022,.04]],hair,{n:8})}
 }
 if(c.glasses){const rim=ink(0x1d1f24,.3,.4);for(const s of [-1,1]){for(let i=0;i<12;i++){const a=i/12*2*PI,b=(i+1)/12*2*PI;body.tube([s*.03+cos(a)*.0205,1.672+sin(a)*.017,-.106],[s*.03+cos(b)*.0205,1.672+sin(b)*.017,-.106],.0017,rim,4)}body.tube([s*.05,1.675,-.104],[s*.078,1.672,0],.0017,rim,4)}body.tube([-.0095,1.674,-.107],[.0095,1.674,-.107],.0017,rim,4)}
 // Head coverings are open at the face: rings slide back as they pass it.
 const veil=c.keffiyeh||c.scarf
 if(veil){
   const cloth=ink(hex(veil),.95),n=26,rows=c.keffiyeh?[[1.3,.2,.135,.03],[1.4,.172,.12,.026],[1.5,.118,.1,.02],[1.6,.1,.103,.012],[1.68,.097,.112,.008],[1.74,.0915,.112,.006],[1.785,.074,.09,.006],[1.808,.034,.042,.006]]:[[1.395,.165,.118,.0],[1.45,.13,.105,.002],[1.51,.088,.088,.002],[1.56,.0835,.092,.006],[1.64,.088,.106,.008],[1.71,.09,.112,.008],[1.765,.079,.097,.008],[1.8,.04,.05,.008]]
   const P=(j,i)=>{const [y,a,b,z]=rows[j],t=i/n*2*PI,front=y>1.545&&y<1.722||c.keffiyeh&&y<1.56,gap=c.keffiyeh?(y<1.56?.5:.86):.74,u=front?gap+(2*PI-2*gap)*i/n:t,f=1+(c.keffiyeh&&y<1.56?.05:.014)*cos(u*9);return [sin(u)*a*f,y,z-cos(u)*b*f]}
   for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=P(j,i),b=P(j,i+1),d=P(j+1,i+1),e=P(j+1,i);body.quad(a,b,d,e,cloth);body.quad(e,d,b,a,cloth)}
   blob(body,0,1.8,.006,.03,.008,.036,cloth,1)
   if(!c.keffiyeh)for(const s of [-1,1])blob(body,s*.03,1.47,-.09,.07,.03,.03,cloth)
   if(c.keffiyeh)for(const y of [1.742,1.76])for(let i=0;i<22;i++){const a=i/22*2*PI,b=(i+1)/22*2*PI;body.tube([cos(a)*.094,y,.006+sin(a)*.116],[cos(b)*.094,y,.006+sin(b)*.116],.0085,ink(0x121214,.85),6)}
 }
 if(c.cap)loft(body,[[0,1.725,.002,.083,.104],[0,1.752,.004,.084,.104],[0,1.79,.008,.079,.096],[0,1.808,.01,.05,.062]],ink(hex(c.cap),.95),{n:16})
 if(c.helmet){const shell=ink(hex(c.helmet),.28);loft(body,[[0,1.72,-.004,.1,.128],[0,1.732,-.004,.101,.128],[0,1.742,0,.093,.114],[0,1.79,.004,.084,.102],[0,1.828,.006,.05,.064]],shell,{n:18});body.box(0,1.822,.004,.026,.016,.15,shell);blob(body,0,1.722,-.115,.062,.005,.042,shell,1);wrap(body,1.5,1.5,0,0,shell,{n:1,m:1})}
 const add=(kit,parent,x,y,z)=>{const o=new T.Mesh(kit.geometry(),material);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o}
 add(body,group,0,0,0)
 const sleeve=c.wear==='work'?dark:c.wear==='robe'&&c.vest?ink(hex(c.vest),.9):shirt,short=c.sleeves==='short',wide=robe?1.22:1
 const limb=s=>{
   const top=new Kit(),low=new Kit(),fore=short?skin:sleeve
   loft(top,[[-s*.012,.036,0,.036,.042],[0,.012,0,.056,.06],[s*.006,-.07,0,.056*wide,.06*wide],[s*.006,-.17,0,.05*wide,.053*wide],[s*.006,-.27,0,.045*wide,.047*wide]],sleeve)
   blob(low,0,0,0,.043*wide,.043*wide,.045*wide,fore,1)
   loft(low,[[0,.01,0,.043*wide,.045*wide],[0,-.08,0,.042*wide,.044*wide],[0,-.18,0,.036*wide,.037*wide],[0,-.225,0,.034*wide,.036*wide]],fore)
   loft(low,[[0,-.2,0,.025,.027],[0,-.245,0,.024,.029],[0,-.275,0,.021,.041],[0,-.315,0,.019,.042],[0,-.335,0,.015,.038]],skin)
   for(let i=0;i<4;i++){const z=-.03+i*.02,l=[.062,.075,.071,.055][i];low.tube([0,-.325,z],[-s*.008,-.325-l,z*1.12],.0098,skin,6,.0072,true)}
   low.tube([0,-.262,-.034],[-s*.006,-.32,-.064],.0115,skin,6,.0085,true)
   const pivot=new T.Group();pivot.position.set(s*.178,1.385,0);group.add(pivot);const upper=add(top,pivot,0,0,0),lower=add(low,upper,s*.006,-.275,0);return {pivot,lower}
 }
 const left=limb(-1),right=limb(1)
 let greet=0
 return {group,left,right,update(time,mood=1){
     // Wave from the elbow with the upper arm lifted, then rest again.
     const want=mood>.6&&sin(time*.7)>-.55?1:0;greet+=(want-greet)*.09
     right.pivot.rotation.set(-.25*greet,0,.09+1.28*greet);right.lower.rotation.set(-.14*(1-greet),0,(1.35+.36*sin(time*7.5))*greet)
     left.pivot.rotation.set(.045*sin(time*1.1),0,-.09);left.lower.rotation.set(-.2+.03*sin(time*1.3),0,0)
     group.rotation.z=.008*sin(time*.8);group.scale.y=1+.003*sin(time*1.9)
   },dispose(){group.traverse(o=>o.geometry?.dispose());material.dispose();group.removeFromParent()}}
}
