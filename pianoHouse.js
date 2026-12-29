// 03:25–03:29 on the north street. In shop space +X points towards the
// junction, +Z faces the road. The visible sign, limestone bays and screen
// are film references. The glazing, lighting and rear elevation are artwork.
export const pianoStone='#eee6d0'

export function pianoHouse({box,disc,bud,label,glaze,fascia,panel,window,w,depth,bottom,ground}){
 const cream='#f8efda',shadow='#a29581',edge='#dad2ba',ink='#383439'
 const pane='#809197',silver='#afaead',white='#e1e4df',frame='#53545a'
 const half=w/2
 box(pianoStone,0,(10.66+bottom)/2,-depth/2-.04,w,10.66-bottom,depth-.08)
 box(shadow,0,.123,-depth/2,w+.02,.24,depth+.02)
 /** @type {[number,number,number,string][]} */
 const bands=[[9.66,.11,.13,shadow],[9.76,.08,.24,cream],
   [9.87,.1,.17,edge],[9.98,.08,.22,cream],[10.7,.1,.1,edge]]
 for(const [y,h,lip,col] of bands){
   box(col,0,y,-depth/2,w+lip*2,h,depth+lip*2)
 }
 // Two shallow convex bays with continuous curved sill and cornice.
 // Arc chords share the same radius on every floor, including the windows.
 for(const center of [.45,3.86]){
   const n=9,step=1.22/n,r=2.67
   for(let i=0;i<n;i++){
     const a=(i-(n-1)/2)*step
     function segment(col,y,h,d,thick){
       const radius=r+d
       box(col,center+radius*Math.sin(a),y,-2.12+radius*Math.cos(a),
         (2*radius+thick)*Math.tan(step/2)+.006,h,thick,0,0,a)
     }
     segment(pianoStone,6.9,7.53,-.16,.33)
     for(const [y,h,d,col] of [[3.15,.13,.04,edge],[9.66,.1,.06,shadow],
       [9.76,.094,.116,cream],[9.87,.09,.071,edge],[9.98,.077,.11,cream],[10.7,.103,.043,edge]])
       segment(col,y,h,d,.116)
     if(i<2||i>6)continue
     for(const y of [4.98,8.17]){
       segment(cream,y,1.59,.028,.045)
       segment(ink,y,1.35,.056,.038)
       segment((i===2||i===6)?'#73818a':pane,y,1.24,.078,.016)
       segment('#c6caca',y+.312,.6,.092,.018)
       segment('#464c4c',y+.009,.034,.102,.028)
       segment(edge,y-.717,.102,.098,.171)
       segment(silver,y-.523,.033,.196,.034)
       if(i%2===0)box(frame,center+(r+.11)*Math.sin(a),y,-2.12+(r+.11)*Math.cos(a),.039,1.35,.046,0,0,a)
     }
   }
 }
 // Recessed side lights and projecting ledges on the alley elevation.
 for(const level of [4.98,8.17]){
   for(const d of [-1.72,-4.34,-6.95]){
     box(cream,half+.062,level,d,.185,1.66,1.49)
     box(ink,half+.16,level,d,.033,1.43,1.29)
     const drop=(d===-4.34?.82:d===-1.72?.24:.45)+(level>6?.21:0)
     for(const k of [-1,1]){
       box(k>0?pane:'#6e818d',half+.183,level,d+.302*k,.022,1.32,.57)
       box('#c6caca',half+.201,level+.665-drop*.5,d+.302*k,.014,drop,.57)
     }
     box(frame,half+.213,level+.67-drop,d,.042,.037,1.21)
     box(cream,half+.213,level+.749,d,.115,.09,1.36)
     box(edge,half+.154,level-.78,d,.36,.124,1.54)
   }
   for(const x of [-4.57,-2.57]){
     box(cream,x,level,0,1.44,1.69,.268)
     box(frame,x,level,.144,1.25,1.45,.042)
     for(const k of [-1,1])box(pane,x+k*.3,level,.17,.564,1.34,.023)
     box(edge,x,level-.76,.15,1.53,.128,.33)
   }
 }
 // 03:27–03:28. The two condenser units face the return street. Their
 // dimensions, conduit runs and louvres are illustrative. All parts use
 // the existing shop instances and stay above the pedestrian clearance.
 for(const d of [-2.3,-4.46]){
   const x=half+.26,y=2.94
   box('#8c897b',x,y,d,.4,.62,.98)
   box('#dbd6c9',x+.026,y,d,.4,.57,.94)
   for(const k of [-1,1]){
     box(frame,x-.017,y-.328,d+k*.36,.5,.045,.048)
     box(frame,x-.108,y-.436,d+k*.36,.47,.041,.041,0,.47)
   }
   disc('#404747',x+.235,y,d-.106,.233,.027,0,Math.PI/2)
   disc('#696b68',x+.254,y,d-.106,.181,.016,0,Math.PI/2)
   disc('#383e3e',x+.269,y,d-.106,.073,.021,0,Math.PI/2)
   for(let i=-3;i<=3;i++)box('#bebdb3',x+.285,y+i*.055,d-.106,.012,.011,2*Math.sqrt(.222**2-(i*.055)**2))
   for(let i=-2;i<=2;i++)box('#817f78',x+.236,y+.03*i,d+.318,.017,.012,.186)
   box('#867e72',half+.049,y-.45,d+.54,.075,.95,.065)
 }
 box('#908b80',half+.042,2.053,-2.026,.069,.071,4.09)
 for(const y of [3.94,7.14]){
   box('#c8bfa7',half+.065,y,-depth*.5,.128,.085,depth)
   box(cream,half+.073,y+.07,-depth*.5,.155,.057,depth)
 }
 // Narrow service terrace at the far end of the facade.
 for(const y of [3.22,6.42,9.62]){
   box(edge,-4.21,y,.33,3.12,.196,1.17)
   if(y<9){
     box(pianoStone,-4.21,y+.46,.838,3.09,.85,.157)
     disc(cream,-5.53,y+1.61,.662,.122,3.2)
   }
 }
 // Shaded cafe counter, two glazed doors and pale aluminium shutter.
 box(frame,-.62,1.34,.009,8.57,2.81,.12)
 glaze(-.62,1.251,.088,8.41,2.49,window)
 for(const u of [-4.84,-3.42,-2.03,-.73,.23,1.18,2.32,3.58]){
   box(ink,u,1.29,.128,.074,2.57,.106)
 }
 for(const y of [.06,2.11,2.49])box(ink,-.62,y,.14,8.5,.081,.115)
 for(const x of [.145,.318])box(silver,x,1.11,.222,.024,.497,.06)
 box('#393039',-.63,2.812,.225,8.57,.618,.46)
 label(-.63,2.812,.46,8.48,.579,fascia)
 for(const k of [-1,1]){
   box(edge,-.62+k*4.41,1.55,.173,.261,3.13,.44)
   for(let j=0;j<6;j++)box('#fff0c8',-.62+k*(.37+j*.68),2.457,.367,.31,.028,.074)
 }
 // Pink coffee sign read from the approach, carried by the two posts
 // behind the white metal screen. Both faces use the same atlas slot.
 const toe=ground(5.81,3.14)-.12
 box(edge,4.54,toe/2,2.3,2.36,-toe,1.61)
 for(let j=0;j<3;j++)box(cream,4.54,.5*toe*j+.5*toe*.5,3.115,2.36,.027,.036)
 for(const d of [.52,3.01]){
   box(silver,4.52,1.88,d,.071,3.85,.084)
   box(ink,4.52,.11,d,.125,.224,.129)
 }
 box(frame,4.52,3.44,1.76,.16,.99,2.88)
 for(const k of [-1,1]){
   label(4.52+k*.084,3.44,1.76,2.82,.93,panel,0,k)
   box(cream,4.52,3.44+k*.484,1.76,.195,.04,2.935)
 }
 box(frame,4.49,2.36,1.66,2.35,.084,2.85)
 for(let j=0;j<14;j++)box(white,3.41+j*.167,2.417,1.66,.14,.044,2.84)
 for(let j=0;j<2;j++){
   const u=3.91+j*1.141
   box(frame,u,1.129,2.99,1.14,2.279,.084)
   box(white,u,1.134,3.04,1.057,2.19,.049)
   box(silver,u,1.125,3.08,.038,2.19,.036)
 }
 box(white,5.59,1.14,2.12,.056,2.31,1.81)
 for(let j=0;j<15;j++)box('#d0d7d6',5.62,1.146,1.27+j*.12,.036,2.23,.028)
 // Galvanized cage, bin and shade next to the gate at 03:27. The
 // pavement falls towards the turn so this rests below the shop sill.
 const y=ground(6.53,2.34)+.068
 const grey='#8d8775'
 box(grey,6.5,y+.027,2.15,1.46,.084,1.77)
 for(const d of [1.31,2.99]){
   for(let i=0;i<=8;i++)box(grey,5.81+.174*i,y+.784,d,.029,1.54,.03)
   for(const level of [.14,1.55])box(grey,6.51,y+level,d,1.46,.04,.042)
 }
 for(const x of [5.81,7.2]){
   for(let i=1;i<9;i++)box(grey,x,y+.784,1.31+.186*i,.03,1.54,.034)
   for(const level of [.14,1.55])box(grey,x,y+level,2.15,.049,.04,1.73)
 }
 for(const d of [1.81,2.53]){
   box('#446150',6.52,y+.594,d,.79,1.03,.63)
   box('#57765b',6.52,y+1.132,d,.886,.105,.7)
   box('#3c5240',6.52,y+1.2,d,.56,.032,.47)
 }
 for(let i=0;i<18;i++){
   const a=i*2.4
   bud(i%3?'#647337':'#8a9043',4.69+Math.sin(a)*.78,2.49+.19*Math.sin(a*3),1.23+.53*Math.cos(a),.273,.218,a)
 }
}
