import {Kit,ink} from './kit.js'
import {generator} from '../habitatIndex.js'

const {sin,cos,PI,min,max}=Math
const steel=ink(0x9aa1a3,.45,.6),dark=ink(0x15171a,.75),rubber=ink(0x17181a,.9),black=ink(0x0b0c0e,.35),chrome=ink(0xc9ced1,.22,.9)
const glass=ink(0x10171c,.06),white=ink(0xe9e8e3,.5),red=ink(0xb3261e,.35),lens=ink(0xe6ecef,.12,.1,0,.05),tail=ink(0x9d1410,.2,0,0,.12)
const paint=ink(0xffffff,.24,.12,1),plate=ink(0xe2b21d,.5),trunk=ink(0x6b5a48,.95),concrete=ink(0xa9a59b,.9)

function wheel(k,x,z,r=.325,w=.2){
 const s=Math.sign(x),h=v=>s>0?v:-v
 const rows=[[.02,h(-w/2),dark],[r*.9,h(-w/2),rubber],[r,h(-w*.32),rubber],[r,h(w*.32),rubber],[r*.9,h(w/2),rubber],[r*.68,h(w/2),chrome],[r*.62,h(w*.28),dark],[.02,h(w*.24),dark]]
 // Mirroring reverses the winding, so the left side runs through backwards.
 k.lathe(x,r,z,s>0?rows:rows.map((v,i,l)=>[v[0],v[1],l[max(0,i-1)][2]]).reverse(),18,'x')
 for(let i=0;i<5;i++){const a=i*2*PI/5,b=a+.28,c=x+h(w*.42),e=x+h(w*.33);k.tri([c,r,z],[e,r+cos(s>0?b:a)*r*.64,z-sin(s>0?b:a)*r*.64],[e,r+cos(s>0?a:b)*r*.64,z-sin(s>0?a:b)*r*.64],chrome)}
}
// Low-poly control cage for a passenger car, refined by Catmull-Clark.
export function car(kind='sedan',levels=2){
 const k=new Kit(),tall=kind==='suv'?.2:kind==='van'?.42:kind==='pickup'?.18:0,L=kind==='hatch'?2.0:kind==='van'?2.35:kind==='pickup'?2.6:2.24,W=kind==='hatch'?.85:.905
 const lift=tall?.08:0,belt=.93+tall*.55,hood=.84+tall*.7
 // z, half width, floor, top height at the centre
 const S=[[-L,.74,.36,.62],[-L+.1,.9,.25,.7],[-L+.42,.99,.21,hood-.05],[-L+1.0,1,.2,hood+.02],[-.62,1,.2,belt],[.3,1,.2,belt],[1.1,1,.2,belt],[L-.5,1,.21,kind==='pickup'?belt:belt+.01],[L-.1,.94,.27,belt-.04],[L,.8,.38,belt-.16]]
 const points=[],faces=[],tags=[]
 for(const [z,w,lo,top] of S){
   const X=W*w,y=lo+lift
   const half=[[X*.7,y],[X*.97,y+.09],[X,y+(top-y)*.5],[X*.965,top-.1],[X*.8,top]]
   points.push([0,y,z],...half.map(([x,y])=>[x,y,z]),[0,top+.025,z],...half.slice().reverse().map(([x,y])=>[-x,y,z]))
 }
 const n=12,rows=S.length
 for(let i=0;i<rows-1;i++)for(let j=0;j<n;j++){
   const a=i*n+j,b=i*n+(j+1)%n,side=min(j,11-j)
   faces.push([a,b,b+n,a+n])
   tags.push(side===0?'sill':side===1&&(i<2||i>rows-4)?'bumper':i===0&&side===3?'lamp':i===1&&side===3?'lamp':i===rows-2&&side===3||i===rows-3&&side===3?'tail':side===1?'sill':'body')
 }
 for(const [o,flip,tag] of [[0,false,'nose'],[(rows-1)*n,true,'boot']]){
   const add=(f,t)=>{faces.push((flip?f:f.slice().reverse()).map(i=>i+o));tags.push(t)}
   add([0,1,11],'bumper');add([1,2,10,11],'bumper');add([2,3,9,10],tag);add([3,4,8,9],'body');add([4,5,7,8],'body');add([5,6,7],'body')
 }
 k.smooth({points,faces,tags},levels,{body:paint,sill:dark,bumper:kind==='suv'||kind==='pickup'?dark:paint,lamp:lens,tail,nose:black,boot:paint})
 // Greenhouse
 const roof=1.43+tall,f0=kind==='van'?-1.55:-1.02,f1=kind==='van'?-.98:-.28,r1=kind==='pickup'?.62:kind==='sedan'?.86:L-.62,r0=kind==='pickup'?.82:kind==='sedan'?1.52:L-.14,mid=(f1+r1)/2
 const C=[[f0,.02],[f1,1],[f1+.07,1],[mid-.05,1],[mid+.05,1],[r1-.12,.985],[r1,.97],[r0,.02]],P=[],F=[],G=[],m=7
 for(const [z,t] of C){const y=belt-.03,h=(roof-y)*t;P.push([W*.945,y-.05,z],[W*.925,y+.02,z],[W*(.925-.13*t),y+h*.88+.02*(1-t),z],[W*(.78-.1*t),y+h+.02,z],[0,y+h+.04,z]);for(const [x,Y] of [[W*(.78-.1*t),y+h+.02],[W*(.925-.13*t),y+h*.88+.02*(1-t)],[W*.925,y+.02],[W*.945,y-.05]])P.push([-x,Y,z])}
 const c=9
 for(let i=0;i<C.length-1;i++)for(let j=0;j<c-1;j++){
   const a=i*c+j,side=min(j,7-j)
   F.push([a,a+1,a+c+1,a+c])
   const slope=i===0||i===C.length-2
   G.push(side===0?'trim':slope?(side>=2?'glass':'body'):side===1?(i===1||i===3||i===5?'trim':kind==='van'&&i>3?'body':'glass'):'body')
 }
 if(m)k.smooth({points:P,faces:F,tags:G},levels,{body:paint,glass,trim:black})
 if(kind==='pickup'){k.box(0,belt+.03,(r0+L)/2+.02,W*1.62,.02,L-r0-.24,dark);for(const s of [-1,1])k.box(s*W*.93,belt+.06,(r0+L)/2,.07,.08,L-r0-.1,paint)}
 const wr=tall?.36:.32,wz=[-L+.86,L-.84]
 for(const s of [-1,1]){
   for(const z of wz){
     wheel(k,s*(W-.095),z,wr,.21)
     // Dark arch lining, one lip wider than the tyre.
     for(let i=0;i<10;i++){const a=i/10*PI,b=(i+1)/10*PI,x=s*(W+.004),r=wr+.075,q=[x,wr+sin(a)*r,z+cos(a)*r],e=[x,wr+sin(b)*r,z+cos(b)*r],o=[x,wr,z];if(s>0)k.tri(o,e,q,dark);else k.tri(o,q,e,dark)}
   }
   k.box(s*(W+.1),belt+.09,f1-.42,.2,.13,.09,paint);k.box(s*(W+.1),belt+.09,f1-.372,.16,.1,.01,chrome)
   for(const z of [mid-.32,mid+.62])if(z<r1+.1)k.box(s*(W+.004),belt-.17,z,.022,.028,.16,chrome)
   for(const z of [mid,r1+.02,f1-.36])k.box(s*(W*.998),(belt+.36)/2+.05,z,.012,belt-.45,.012,dark)
 }
 k.box(0,.5+lift,L+.012,.5,.11,.01,plate);k.box(0,.42+lift,-L-.012,.5,.11,.01,plate)
 k.box(0,.55+lift,-L-.006,W*1.05,.13,.012,black)
 return k.geometry()
}
export function truck(kind){
 const k=new Kit(),cab=ink(kind==='tipper'?0xd9d6cc:kind==='cage'?0xf0efe9:0x2c5f8e,.4),bed=ink(kind==='tipper'?0xb06a22:kind==='tanker'?0xdfe2e0:0xe7e6df,.55),big=kind!=='cage'&&kind!=='van'
 const r=big?.5:.36,W=big?2.4:1.85,front=big?-3.4:-2.4,back=big?3.5:2.5
 const cage=(z0,z1,y0,y1,w,slope)=>{
   const P=[],F=[];for(const [z,y,s] of [[z0,y0,1],[z0-.02,(y0+y1)/2,1.02],[z0+slope,y1,.93]])P.push([-w*s/2,y,z],[w*s/2,y,z],[w*s/2,y,z1],[-w*s/2,y,z1])
   for(let i=0;i<2;i++)for(let j=0;j<4;j++)F.push([i*4+(j+1)%4,i*4+j,i*4+j+4,i*4+(j+1)%4+4])
   F.push([11,10,9,8],[0,1,2,3]);return {points:P,faces:F,tags:F.map(()=>'c')}
 }
 const y1=big?2.75:2.15,z1=front+(big?1.9:1.6)
 k.smooth(cage(front,z1,r*.9,y1+.18,W*1.05,big?.18:.5),2,{c:cab})
 k.box(0,y1-.36,front+(big?.1:.32),W*.8,.68,.05,glass,0,big?-.1:-.36)
 for(const s of [-1,1]){k.box(s*W*.497,y1-.4,front+1.02,.03,.6,.75,glass);k.box(s*(W/2+.16),y1-.35,front+.35,.12,.42,.1,dark);k.box(s*W*.36,r+.28,front-.01,.36,.18,.05,lens);k.box(s*W*.4,r+.25,back+.02,.28,.14,.04,tail)}
 k.box(0,r+.28,front,W*.42,.3,.04,black);k.box(0,r,front,W,.24,.14,dark)
 k.box(0,r+.32,(z1+back)/2,W*.42,.2,back-z1,dark)
 const y=r+.48,h=kind==='tipper'?1.2:kind==='cage'?1.7:0
 if(kind==='tanker'){k.lathe(0,0,0,[[0,0,bed]],3);const n=18;for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,P=(a,z)=>[cos(a)*1.12,y+.95+sin(a)*.86,z],N=a=>[cos(a),sin(a),0];k.quad(P(a,back),P(b,back),P(b,z1+.2),P(a,z1+.2),bed,[N(a),N(b),N(b),N(a)]);k.tri([0,y+.95,back+.12],P(b,back),P(a,back),bed);k.tri([0,y+.95,z1+.1],P(a,z1+.2),P(b,z1+.2),bed)}k.box(0,y+1.86,.6,.6,.14,.6,steel)}
 else if(kind==='tipper'){k.box(0,y,(z1+back)/2+.1,W,.12,back-z1-.1,bed);for(const s of [-1,1]){k.box(s*W/2,y+h/2,(z1+back)/2+.1,.09,h,back-z1-.1,bed);for(let z=z1+.4;z<back;z+=.8)k.box(s*(W/2+.07),y+h/2,z,.07,h,.1,bed)}k.box(0,y+h/2,back,W,h,.09,bed);k.box(0,y+h/2+.2,z1+.12,W,h+.4,.09,bed)}
 else{k.box(0,y-.04,(z1+back)/2,W,.12,back-z1,bed);for(const s of [-1,1]){for(let i=0;i<5;i++)k.box(s*W/2,y+.15+i*h/5,(z1+back)/2,.035,.045,back-z1,steel);for(let z=z1+.1;z<=back;z+=(back-z1-.2)/4)k.box(s*W/2,y+h/2,z,.05,h,.05,steel)}for(let i=0;i<5;i++)k.box(0,y+.15+i*h/5,back,W,.045,.035,steel)}
 for(const s of [-1,1])for(const z of big?[front+1,back-1.7,back-.7]:[front+.9,back-.9])wheel(k,s*(W/2-.13),z,r,.28)
 return k.geometry()
}
export function tractor(){
 const k=new Kit(),body=ink(0x2f6b35,.4),rim=ink(0xe0c23a,.5)
 k.box(0,1.02,-.85,.72,.72,1.7,body);k.box(0,.75,.2,.5,.4,2.4,dark);k.box(0,1.05,-1.72,.6,.5,.04,black)
 for(const s of [-1,1]){
   k.lathe(s*.82,.78,.75,[[.05,-.2,rim],[.5,-.2,rubber],[.78,-.17,rubber],[.78,.17,rubber],[.5,.2,rim],[.3,.06,rim],[.02,.06,rim]],20,'x')
   k.lathe(s*.72,.42,-1.3,[[.05,-.12,rim],[.26,-.12,rubber],[.42,-.1,rubber],[.42,.1,rubber],[.26,.12,rim],[.02,.05,rim]],16,'x')
   k.box(s*.78,1.66,.75,.36,.07,1.1,body);k.tube([s*.62,1.1,.05],[s*.6,2.5,.15],.035,dark);k.tube([s*.62,1.1,1.3],[s*.6,2.5,1.2],.035,dark);k.box(s*.26,1.12,-1.73,.14,.12,.03,lens)
 }
 k.box(0,2.54,.68,1.5,.08,1.5,body);k.box(0,1.3,.85,.5,.12,.5,dark);k.box(0,1.6,1.08,.5,.55,.1,dark);k.tube([0,1.35,.1],[0,1.75,.32],.025,dark);k.tube([.25,1.4,-.6],[.25,2.25,-.6],.04,dark)
 return k.geometry()
}
export function buggy(){
 const k=new Kit()
 k.box(0,.52,0,1.12,.2,2.3,paint);k.box(0,.78,-.95,1.05,.36,.42,paint,0,.35);k.box(0,.86,.45,1.02,.14,.5,dark);k.box(0,1.12,.72,1.02,.46,.1,dark,0,-.12);k.box(0,1.95,.1,1.2,.07,1.75,ink(0xe8e6df,.6))
 for(const s of [-1,1]){for(const z of [-.75,.85])wheel(k,s*.52,z,.25,.18);k.tube([s*.52,.7,-.72],[s*.54,1.93,-.55],.022,dark);k.tube([s*.52,.7,.98],[s*.54,1.93,.85],.022,dark);k.box(s*.34,.8,-1.17,.16,.1,.03,lens)}
 return k.geometry()
}
export function bin(){
 const k=new Kit(),g=ink(0x1f5a3a,.62),l=ink(0x174730,.6)
 const P=[[-.24,.12,-.27],[.24,.12,-.27],[.24,.12,.22],[-.24,.12,.22],[-.29,.95,-.36],[.29,.95,-.36],[.29,.95,.28],[-.29,.95,.28]]
 for(const f of [[1,0,4,5],[2,1,5,6],[3,2,6,7],[0,3,7,4]])k.quad(...f.map(i=>P[i]),g)
 k.box(0,.98,-.05,.62,.05,.7,l,0,.05);k.box(0,.94,.33,.5,.04,.05,dark);for(const s of [-1,1])k.lathe(s*.24,.1,.24,[[.01,-.03,dark],[.1,-.03,rubber],[.1,.03,rubber],[.01,.03,dark]],12,'x')
 for(const y of [.35,.6])k.box(0,y,-.32-y*.02,.4,.02,.03,l)
 return k.geometry()
}
export function skip(){
 const k=new Kit(),g=ink(0x2d6a43,.6),l=ink(0x23272a,.55)
 k.box(0,.75,0,1.75,1.0,1.0,g);k.box(0,1.3,.02,1.8,.1,1.1,l,0,.08);for(const x of [-.6,-.2,.2,.6])k.box(x,.72,-.52,.06,.9,.05,g)
 for(const s of [-1,1]){k.tube([s*.88,.95,0],[s*1.04,.95,0],.04,steel);for(const z of [-.38,.38])k.lathe(s*.72,.1,z,[[.01,-.04,dark],[.1,-.04,rubber],[.1,.04,rubber],[.01,.04,dark]],10,'x')}
 return k.geometry()
}
// Steel lattice mast of the low-voltage grid, seen on most corners.
export function pylon(){
 const k=new Kit(),s=ink(0x8d9391,.62,.45),H=10.4,w=y=>.36*(1-y/H*.62),C=[[-1,-1],[1,-1],[1,1],[-1,1]],n=9
 k.box(0,.1,0,1.05,.5,1.05,concrete)
 for(const [a,b] of C)k.tube([a*w(0),.2,b*w(0)],[a*w(H),H,b*w(H)],.036,s,4,.028)
 for(let i=0;i<n;i++){const y=.35+i*(H-.6)/n,z=.35+(i+1)*(H-.6)/n
   for(let j=0;j<4;j++){const [a,b]=C[j],[c,d]=C[(j+1)%4],f=i%2;k.tube([(f?a:c)*w(y),y,(f?b:d)*w(y)],[(f?c:a)*w(z),z,(f?d:b)*w(z)],.015,s,3);k.tube([a*w(y),y,b*w(y)],[c*w(y),y,d*w(y)],.013,s,3)}}
 for(const [y,l] of [[H-.25,1.15],[H-1.05,.85]]){k.box(0,y,0,l*2,.09,.09,s);for(const x of [-l+.08,-l*.45,l*.45,l-.08])k.lathe(x,y+.05,0,[[.035,0,ink(0x6b3b26,.3)],[.06,.05,ink(0x6b3b26,.3)],[.035,.1,ink(0x6b3b26,.3)],[.055,.15,ink(0x6b3b26,.3)],[.01,.2,ink(0x6b3b26,.3)]],8)}
 k.box(.34,1.7,0,.2,.42,.34,ink(0xc9ccc8,.5))
 return k.geometry()
}
export function palm(seed=1){
 const k=new Kit(),r=generator('palm'+seed),H=6.4+r()*2.2,lean=(r()-.5)*.6
 const at=t=>[lean*t*t,H*t,lean*.5*t*t]
 for(let i=0;i<18;i++){const a=i/18,b=(i+1)/18;k.tube(at(a),at(b),.25-.07*a+.03,ink(i%2?0x75624c:0x5d4c3a,.96),9,.2-.07*b)}
 const top=at(1),leaf=[0x5d7a35,0x4c6b2f,0x708a40,0x8b8a4a]
 for(let i=0;i<34;i++){
   const a=i*2.399,drop=i/34,l=2.6+r()*.5,rise=1.05-drop*1.75,col=ink(leaf[drop>.86?3:i%3],.72)
   let p=[top[0],top[1]+.1,top[2]],e=rise
   for(let j=0;j<8;j++){
     e-=.2+.05*j*.5;const s=l/8,q=[p[0]+cos(a)*cos(e)*s,p[1]+sin(e)*s,p[2]+sin(a)*cos(e)*s],w=.62*sin((j+1.2)/9.4*PI)+.08,n=[-sin(a),0,cos(a)]
     for(const o of [-1,1])for(const f of [0,.5]){const m=p.map((v,i)=>v+(q[i]-v)*f),t=p.map((v,i)=>v+(q[i]-v)*(f+.34));k.tri(m,t,[t[0]+n[0]*o*w+cos(a)*.24,t[1]-w*.42,t[2]+n[2]*o*w+sin(a)*.24],col)}
     k.tube(p,q,.018,ink(0x7d8a4a,.8),3);p=q
   }
 }
 for(let i=0;i<4;i++){const a=i*1.7;k.tube([top[0],top[1]-.1,top[2]],[top[0]+cos(a)*.6,top[1]-.75,top[2]+sin(a)*.6],.03,ink(0xb8772e,.8),4,.12)}
 return k.geometry()
}
// Flamboyant tree: umbrella crown on forked limbs.
export function flame(seed=1){
 const k=new Kit(),r=generator('flame'+seed),leaf=[0x4f7434,0x426529,0x64863f],bloom=[0xd0431f,0xdb5a26]
 k.tube([0,-.2,0],[.12,2.1,.05],.24,trunk,8,.17)
 for(let i=0;i<7;i++){
   const a=i*.9+r()*.4,l=1.9+r()*1.1,e=[cos(a)*l,3.4+r()*.9,sin(a)*l],m=[cos(a)*l*.45,2.85,sin(a)*l*.45]
   k.tube([.12,2.0,.05],m,.12,trunk,6,.075);k.tube(m,e,.075,trunk,5,.03)
   for(let j=0;j<44;j++){
     const u=r()*6.28,q=Math.sqrt(r())*1.65,x=e[0]+cos(u)*q,z=e[2]+sin(u)*q,y=e[1]+.5-q*q*.16+(r()-.5)*.55,b=r()*6.28,s=.34+r()*.3,h=(r()-.3)*.3,c=r()<.13?bloom[j%2]:leaf[j%3]
     k.quad([x-cos(b)*s,y-h,z-sin(b)*s],[x+sin(b)*s*.5,y,z-cos(b)*s*.5],[x+cos(b)*s,y+h,z+sin(b)*s],[x-sin(b)*s*.5,y+.05,z+cos(b)*s*.5],ink(c,.7),[[0,1,0],[.3,.9,0],[0,1,.3],[0,1,0]])
   }
 }
 return k.geometry()
}
export function araucaria(){
 const k=new Kit(),g=[ink(0x2f5232,.8),ink(0x3a613a,.8)]
 k.tube([0,-.2,0],[0,11,0],.2,trunk,8,.03)
 for(let t=0;t<13;t++){const y=1.4+t*.74,l=2.5*(1-t/14.5);for(let i=0;i<7;i++){const a=i*2*PI/7+t*.4;for(let j=0;j<5;j++){const u=l*j/5,v=l*(j+1)/5,w=.24*(1.2-j/6),Y=y-u*.12;k.quad([cos(a)*u,Y,sin(a)*u],[cos(a)*v-sin(a)*w,Y-.06,sin(a)*v+cos(a)*w],[cos(a)*(v+.1),Y+.02,sin(a)*(v+.1)],[cos(a)*v+sin(a)*w,Y-.06,sin(a)*v-cos(a)*w],g[j%2])}}}
 return k.geometry()
}
export function cactus(){
 const k=new Kit(),g=[ink(0x5f8050,.8),ink(0x6f8f58,.8)],r=generator('sabra')
 // Prickly pear, the hedge plant of the old village.
 for(let i=0;i<46;i++){const a=r()*6.28,d=Math.sqrt(r())*1.3,y=.25+r()*1.5*(1-d/2.2),t=r()*6.28,s=.2+r()*.1,x=cos(a)*d,z=sin(a)*d,n=9;for(let j=0;j<n;j++){const P=j=>{const b=j/n*2*PI;return [x+cos(t)*cos(b)*s*.75,y+sin(b)*s,z+sin(t)*cos(b)*s*.75]},N=[-sin(t)*.05,0,cos(t)*.05];const c=[x+N[0],y,z+N[2]],e=[x-N[0],y,z-N[2]];k.tri(c,P(j),P(j+1),g[i%2]);k.tri(e,P(j+1),P(j),g[i%2])}if(i%3===0)k.box(x,y+s,z,.05,.09,.05,ink(0xb5402f,.7))}
 return k.geometry()
}
export function bump(half=3){
 const k=new Kit(),n=6,w=half*2/n
 for(let i=0;i<n;i++)for(let j=0;j<6;j++){const a=j/6*PI,b=(j+1)/6*PI,x=-half+i*w,P=(x,a)=>[x,.008+sin(a)*.062,-cos(a)*.24],N=a=>[0,sin(a),-cos(a)];k.quad(P(x,b),P(x+w,b),P(x+w,a),P(x,a),i%2?ink(0xd9a514,.8):ink(0x1b1c1e,.9),[N(b),N(b),N(a),N(a)])}
 return k.geometry()
}
export function sign(kind){
 const k=new Kit(),back=ink(0x9da3a4,.5,.5),y=2.35
 k.tube([0,-.2,0],[0,y+.35,0],.032,steel,8)
 // Artwork faces +Z.
 const poly=(n,R,z,c,o=PI/2)=>{for(let i=0;i<n;i++){const a=o+i/n*2*PI,b=o+(i+1)/n*2*PI;k.tri([0,y,z],[cos(a)*R,y+sin(a)*R,z],[cos(b)*R,y+sin(b)*R,z],c);k.tri([0,y,.036],[cos(b)*R,y+sin(b)*R,.036],[cos(a)*R,y+sin(a)*R,.036],back)}}
 if(kind==='crossing'){const b=ink(0x1c56a5,.35);k.box(0,y,.045,.62,.62,.012,b);k.tri([-.22,y-.2,.054],[.22,y-.2,.054],[0,y+.2,.054],white);k.box(0,y+.02,.058,.04,.13,.004,dark);k.box(0,y+.11,.058,.05,.05,.004,dark);for(const s of [-1,1])k.box(s*.035,y-.09,.058,.03,.13,.004,dark)}
 else if(kind==='yield'){poly(3,.42,.045,red,-PI/2);poly(3,.27,.05,white,-PI/2)}
 else{poly(3,.42,.045,red);poly(3,.29,.05,ink(0xf2e9c9,.5));k.box(-.07,y-.06,.056,.1,.05,.004,dark);k.box(.07,y-.06,.056,.1,.05,.004,dark);k.box(0,y-.09,.056,.3,.02,.004,dark)}
 return k.geometry()
}
// Bent-pipe guard rail that surrounds the school.
export function rail(){
 const k=new Kit(),g=ink(0x1d7a4b,.4,.2),w=.95,h=.98,R=.2
 const path=[[-w,-.15],[-w,h-R]];for(let i=1;i<=4;i++){const a=PI-i/4*PI/2;path.push([-w+R+cos(a)*R,h-R+sin(a)*R])}
 const all=[...path,...path.slice().reverse().map(([x,y])=>[-x,y])]
 for(let i=1;i<all.length;i++)k.tube([...all[i-1],0],[...all[i],0],.03,g,7)
 k.tube([-w,.5,0],[w,.5,0],.022,g,6);return k.geometry()
}
export function billboard(){
 const k=new Kit(),c=[ink(0x1a5e63,.6),ink(0xc7551e,.6),ink(0x23314f,.6)]
 for(let i=0;i<3;i++){
   const x=(i-1)*4.6;for(const s of [-1,1])k.tube([x+s*1.5,-.3,.1],[x+s*1.5,5.2,.1],.08,steel,6)
   k.box(x,3.9,0,4.1,2.6,.12,white);k.box(x,3.9,-.07,3.9,2.4,.02,c[i]);k.box(x,4.45,-.085,2.6,.32,.02,white);k.box(x+.4,3.9,-.085,1.8,.14,.02,white);k.box(x-.2,3.2,-.085,3,.5,.02,ink([0xe8b13a,0xf3e6cf,0xd84a34][i],.6))
 }
 return k.geometry()
}
