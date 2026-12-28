import {generator} from './habitatIndex.js'

// Local facade coordinates. The shop occupies the ground floor of a house
// at the T junction in IMG_6218, 06:42–06:54. The side and roof are inferred.
// The existing pizza atlas row is reused without copying the video or numbers.
export const renderGrey='#a4a8ab'

function pizzaBanner(canvas,fascia){
 const [left,top]=fascia,c=canvas.getContext('2d')
 c.save()
 c.translate(left,top)
 c.beginPath();c.rect(0,0,384,128);c.clip()
 c.fillStyle='#e2d7d1';c.fillRect(0,0,384,128)
 const g=c.createLinearGradient(0,0,380,106)
 g.addColorStop(0,'#feede3');g.addColorStop(.22,'#b75662');g.addColorStop(.54,'#512c39');g.addColorStop(1,'#301f29')
 c.fillStyle=g;c.fillRect(5,5,374,118)
 for(let j=0;j<5;j++)for(let i=0;i<2;i++){
   const x=17+i*22,y=18+j*23
   c.fillStyle='#eee7d9';c.beginPath();c.arc(x,y,10,0,Math.PI*2);c.fill()
   c.fillStyle=['#967b34','#b54739','#5f8b6e'][(j+i)%3];c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill()
   c.fillStyle='#facc7d';c.fillRect(x-3,y-2,5,3)
 }
 c.direction='rtl';c.textAlign='center';c.textBaseline='middle'
 c.font='900 56px Cairo, Arial, sans-serif'
 c.fillStyle='#281923';c.fillText('بيتسا البلد',214,48,303)
 c.fillStyle='#fff8ed';c.fillText('بيتسا البلد',212,45,303)
 c.fillStyle='#e197a6';c.fillRect(60,82,303,2)
 c.font='bold 27px Arial, sans-serif';c.fillStyle='#ffe3e3'
 c.fillText('PIZZA AL BALAD',213,105,268)
 c.restore()
 return [left,top,384,128]
}

export function pizzaHouse({box,bud,disc,label,glaze,canvas,fascia,window,bottom}){
 const wall=renderGrey,white='#f1f0e8',charcoal='#454242',metal='#716866'
 const noise=generator('pizza-house')
 const center=-.61,width=8.06
 // Small plinth, inhabited first floor, recessed unfinished upper rooms.
 box('#787674',0,bottom*.5,-2.05,9.27,-bottom+.02,4.1)
 box(wall,0,1.39,-2.4,9.23,2.81,3.4)
 box(wall,center,4.24,-2.05,width,2.91,4.1)
 box('#5a5855',center,6.99,-2.55,width,2.61,3.1)
 box(wall,center,6.04,-.5,width,.7,1)
 box(wall,center,8.02,-.5,width,.83,1)
 // Upper floor wall is open in two places. Recessed jambs and a dark
 // interior stay visible at oblique angles from both roads.
 for(const [a,b] of [[-4.64,-2.43],[-1.35,-.48],[2.74,3.42]]){
   box(wall,(a+b)/2,7,-.5,b-a,1.23,1)
 }
 for(const [a,b] of [[-2.43,-1.35],[-.48,2.74]]){
   box('#212426',(a+b)/2,7,-.987,b-a,1.24,.054)
   box('#5a5956',(a+b)/2,6.396,-.5,b-a,.025,.98)
 }
 for(const side of [-1,1]){
   const u=center+side*(width/2-.051)
   box(wall,u,7.06,-2.545,.104,2.75,3.12)
   box(wall,u,8.49,-2.053,.106,.29,4.1)
   for(const z of [-1.35,-3.12]){
     box('#42413e',u+side*.073,6.99,z,.051,1.04,.91)
     box('#b8b6ab',u+side*.082,6.46,z,.124,.074,1)
   }
 }
 // A compact condenser on the field-facing wall.
 box('#e2dfd5',3.62,4.86,-1.1,.382,.602,.898)
 box('#71726d',3.813,4.86,-1.1,.012,.49,.747)
 for(let k=0;k<10;k++)box(white,3.83,4.65+k*.046,-1.1,.027,.014,.734)
 for(const k of [-1,1])box(metal,3.602,4.53,-1.1+.35*k,.428,.061,.041)
 box(wall,center,8.51,-.07,width,.23,.15)
 box(wall,-3.34,9.03,-2.33,2.55,1.34,3.4)
 box('#817e77',-3.35,9.731,-2.33,2.7,.077,3.44)
 for(let i=0;i<9;i++)disc('#69544a',-1.88+i*.63,8.69,-.114,.013,.48+noise()*.31)
 for(const [x,y,w,h] of [[-3.61,4.09,1.06,.75],[-1.91,4.39,1.13,1.15],[-3.61,6.99,1.02,1.02]]){
   box(white,x,y,.047,w,h,.107)
   if(y<6){
     box('#66747b',x,y,.107,w-.09,h-.09,.021)
     for(const side of [-1,1])box('#a5abab',x+side*w*.31,y,.121,w*.278,h-.1,.018)
     box(white,x,y,.137,.035,h,.035)
     const pot=x-.21,low=y-h/2
     box(white,x,low,.125,w+.083,.058,.22)
     box('#925d48',pot,low+.093,.156,.352,.116,.143)
     for(let k=-3;k<=3;k++){
       bud('#53734b',pot+k*.043,low+.18+noise()*.055,.17,.043,.102,k*.27)
       bud(k%2?'#c2727c':'#f4e0ce',pot+k*.043,low+.258+noise()*.027,.18,.038,.037)
     }
   }
 }
 // Wide two-bay white roller shutter under a welded safety grille.
 box('#555255',1.12,4.29,.037,3.4,1.72,.081)
 box(white,1.12,4.31,.087,3.29,1.61,.056)
 for(let i=0;i<20;i++)box('#b4b5ae',1.12,3.57+i*.066,.127,3.26,.014,.018)
 for(let i=0;i<=21;i++)box(metal,-.54+i*.158,4.02,.17,.012,1.014,.015)
 for(const x of [-.56,1.12,2.8])box(charcoal,x,4.312,.187,.031,1.77,.04)
 for(const y of [3.46,4.5])box(metal,1.12,y,.185,3.42,.03,.042)
 // Shade below the lintel, a recessed dark entrance, and the service door.
 for(const [l,r] of [[-4.63,-2.99],[-1.54,-.05],[.944,3.42]]){
   box(wall,(l+r)/2,1.33,-.35,r-l,2.71,.714)
 }
 box(wall,center,2.59,-.316,width,.42,.682)
 box('#232021',-2.329,1.15,-.677,1.34,2.34,.072)
 box(white,-3.89,1.03,.03,.87,2.08,.055)
 box('#787d7b',-3.89,1.04,.072,.766,1.97,.033)
 box(white,-3.89,.473,.104,.756,.907,.043)
 box(metal,-3.632,.99,.148,.137,.028,.036)
 box(white,.45,1.03,-.073,.978,2.089,.12)
 glaze(.45,1.486,-.004,.835,1.046,window)
 box('#817975',.14,.937,.067,.21,.032,.069)
 box(white,-1.022,1.35,.047,.947,1.244,.065)
 for(let j=0;j<18;j++)box('#c1bcb4',-1.022,.766+j*.064,.086,.928,.013,.015)
 // Corrugated canopy on rusted posts. The opening between the solid
 // outer bands matches shopObstacle so the rider can still walk up.
 for(const u of [-2.33,2.26,4.445]){
   box('#725040',u,1.385,1.272,.08,2.77,.083)
   box(metal,u,2.645,.536,.08,.112,1.67,.035)
 }
 for(let j=0;j<48;j++){
   box(j%7?'#a29b8d':'#917b71',-2.405+j*.148,2.742,.665,.15,.038,1.708,.034)
 }
 box('#574439',1.062,2.618,1.391,7.07,.117,.072)
 for(const x of [-1.17,2.77])box('#fff0c8',x,2.578,.718,.93,.047,.145)
 label(-1.16,2.127,1.431,2.515,.845,pizzaBanner(canvas,fascia))
 // Low poured walls, faded plywood screens and a service box.
 box(wall,-3.373,.253,1.253,2.311,.506,.218)
 box(wall,-1.203,.25,.17,2.15,.5,.215)
 box('#c1ab96',1.537,.785,.087,1.031,1.549,.164)
 for(const u of [-2.296,-.124,1.082,2.041])box(metal,u,.965,.162,.041,1.662,.058)
 box(wall,3.375,.253,1.253,2.32,.506,.218)
 for(const [u,d,w] of [[-1.18,.224,2.3],[1.574,.175,1.058],[2.645,1.28,.793],[4.02,1.28,.874]]){
   for(let k=0;k<14;k++){
     const tint=['#c9b4a4','#b4a497','#b39b8d','#c4aea0'][Math.floor(noise()*4)]
     box(tint,u+w*((k+.5)/14-.5),1.023,d,w/14+.001,1.114+noise()*.057,.063)
   }
 }
 box('#c8c5b9',3.3,.782,1.3,.558,1.487,.182)
 for(const dx of [-.105,.105])box('#535553',3.3+dx,1.278,1.398,.161,.172,.03)
 box('#a66470',2.55,1.217,1.338,.221,.795,.026,.053,-.17)
 for(let k=0;k<3;k++)box('#e09eab',2.487+k*.065,1.224,1.358,.026,.741,.018,.053,-.17)
}
