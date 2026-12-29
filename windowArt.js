// Original display artwork for the eight fictional trades. Signs, projecting
// badges, door notices and recessed window backdrops share one offline atlas.
import {generator} from './habitatIndex.js'

const labels=[
 ['خبز طازج','ومناقيش'],['خضار','وفواكه'],['بنّ محمّص','وحلويات'],['مواد','غذائية'],
 ['حلاقة','رجالية'],['صيانة','وقطع غيار'],['أزهار','وهدايا'],['أجهزة','وإكسسوارات']
]
const goods=['#c7432d','#ffc155','#91b359','#d9dcc8','#5b99b7','#ab344d','#717039','#f2ece4']
const petals=['#d82442','#ffd8a4','#dd7e98','#f4e3db','#f5a018','#91253c']
const hex=n=>'#'+n.toString(16).padStart(6,'0')

export function drawTrade(c,i,style,motif){
 const [trade,ar,,body,trim]=style
 const tone=hex(body),light=hex(trim)
 const rand=generator('window-'+trade)
 const pick=palette=>palette[Math.floor(rand()*palette.length)]
 const rect=(paint,x,y,w,h)=>{c.fillStyle=paint;c.fillRect(x,y,w,h)}
 function gradient(y,h,...colors){
   const g=c.createLinearGradient(0,y,0,y+h)
   colors.forEach((v,j)=>g.addColorStop(j/(colors.length-1),v))
   return g
 }
 function oval(paint,x,y,a,b,angle=0){
   c.fillStyle=paint;c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fill()
 }
 function stroke(color,width,...points){
   c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(points[0],points[1])
   for(let n=2;n<points.length;n+=2)c.lineTo(points[n],points[n+1])
   c.stroke()
 }
 function type(word,x,y,size,max,paint){
   c.font='900 '+size+'px Cairo,Arial';c.fillStyle=paint;c.fillText(word,x,y,max)
 }
 function glow(x,y,r,light){
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,light);g.addColorStop(1,'#ffbf5500')
   rect(g,x-r,y-r,r*2,r*2)
 }
 c.save();c.translate(i%2*768,Math.floor(i/2)*112)
 c.direction='rtl';c.textAlign='center';c.lineCap=c.lineJoin='round'
 rect(tone,0,0,768,112)
 rect(gradient(0,112,'#1209037d','#fff6dd17','#0004'),0,0,664,112)
 const timber=trade==='bakery'||trade==='coffee'
 if(timber)for(let j=0;j<200;j++)rect(rand()>.5?'#ffce920e':'#0603001a',rand()*579,rand()*110,rand()*76,.7)
 if(trade==='market'||trade==='workshop'||trade==='mobile'){
   for(let x=80;x<660;x+=22)stroke('#fff1',3,x,103,x+44,10)
 }
 for(const y of [6,104])rect(light,6,y,652,2)
 for(const x of [13,653])for(const y of [13,98]){
   oval('#0008',x,y+1,2.8,2.8);oval('#d9b68d',x,y,1.8,1.8)
 }
 c.save();c.translate(18,17)
 oval('#120c0a4f',39,39,43,43)
 c.strokeStyle=light;c.lineWidth=2;c.beginPath();c.arc(39,39,42,0,Math.PI*2);c.stroke()
 c.lineWidth=3.6;c.strokeStyle='#fff3d6';c.stroke(new Path2D(motif))
 c.restore()
 type(ar,304,81,68,362,'#1407069f')
 type(ar,304,77,68,362,'#fff8da')
 rect(light,499,25,2,62)
 type(labels[i][0],574,49,23,126,light);type(labels[i][1],574,79,23,126,'#fffbef')
 // The right-hand offcut of each sign supplies a door placard and a
 // contrasting price-ticket strip, both reused by the near mesh.
 rect('#182924',666,0,102,56);rect('#ebcd89',670,4,94,48);rect('#193632',672,6,90,44)
 type('مفتوح',717,37,27,82,'#ffe9bc')
 rect('#f9edcd',666,56,102,56);rect(tone,668,60,98,5)
 type(labels[i][0],717,94,23,87,tone)
 c.restore()

 c.save();c.translate(i%2*768,448+Math.floor(i/2)*240)
 c.beginPath();c.rect(0,0,768,240);c.clip()
 c.direction='rtl';c.textAlign='center';c.lineCap=c.lineJoin='round'
 rect(gradient(0,240,'#171519','#725241','#3c3029','#221c1a'),0,0,768,240)
 function rack(x,y,w){
   rect('#0d0807aa',x,y,w,10)
   rect(gradient(y,6,'#e0b877','#976441','#3c2319'),x,y,w,6)
   for(let n=14;n<w;n+=43){
     rect('#ffedd1',x+n,y,11,4);rect('#715540',x+n+2,y+1,6,1)
   }
 }
 function bottle(x,y,h,color){
   rect(color,x+2,y-h,5,h)
   rect(color,x,y-h*.72,9,h*.72)
   rect('#ebcf9c',x+2,y-h,5,3)
   rect('#fff7db',x,y-h*.55,9,h*.35)
   rect('#fff5',x+1,y-h*.7,1.3,h*.6)
   rect('#0004',x+7,y-h*.7,2,h*.7)
 }
 function bread(x,y,r){
   const a=rand()*.34-.17
   oval('#451d13',x,y+1,r,r*.6,a)
   oval(gradient(y-r*.6,r,'#ffe28c','#d38c36','#9a4d20'),x,y,r,r*.58,a)
   for(const k of [-.48,0,.48])stroke('#f4ca7b',1.9,x+r*k-1,y-3,x+r*k+2,y+2)
 }
 function shelf(x,y,n,slot){
   const fruit=['#cc2920','#f28014','#bcbb39','#9abe53','#e7bd4b','#692848']
   const item=pick(fruit)
   for(let j=0;j<8;j++){
     const u=x+7+j*13
     if(trade==='produce'){
       for(let k=0;k<2;k++){
         const v=y-7-k*9-rand()*3
         oval(item,u+k*3,v,7,6+rand()*3,-.6)
         oval('#fff8',u+k*3-2,v-3,1.5,1.5)
         oval('#698534',u+k*3+1,v-5,3,1,-.7)
       }
     }else if(trade==='bakery'){
       if(j%2===0)bread(u+7,y-7,12)
       if(j%2===1&&j<7)bread(u,y-18,10)
     }else if(trade==='coffee'){
       const a=slot%2?'#c88f51':'#78452b'
       rect(a,u,y-24,11,24);rect('#ffdfb1',u+1,y-16,9,8);rect('#301c1e',u,y-23,11,3)
     }else if(slot%2===0||trade==='workshop'){
       bottle(u,y,18+rand()*8,pick(goods))
     }else{
       const h=18+rand()*9
       rect(goods[(Math.floor(j/3)+slot+n)%goods.length],u,y-h,12,h)
       rect('#fff9e2',u+1,y-h+3,10,3);oval('#fff7',u+6,y-8,4,4);rect('#0004',u+10,y-h,2,h)
     }
   }
   rack(x,y,115)
 }
 function bouquet(x,y){
   for(let n=0;n<23;n++){
     const u=x+rand()*58-29,v=y-(26+rand()*49)
     stroke('#39643b',2,x,y,u,v)
     oval('#699446',u,v+7,9,4,rand()*2)
     if(n%3){
       oval(pick(petals),u,v,6+rand()*2,6+rand()*3,rand())
       oval('#ffe889',u,v,2,2)
     }
   }
   rect('#996342',x-17,y-23,34,24);rect('#d79261',x-19,y-28,38,6)
 }
 function oven(x){
   for(let j=0;j<10;j++)for(let k=0;k<6;k++)rect(pick(['#9d5733','#9a4c2b','#b56b42']),x+1+20*k-j%2*5,30+j*12,19,10.5)
   for(const [j,col] of ['#c78650','#dba16b','#271211'].entries()){
     const r=56-j*6.5
     oval(col,x+60,100,r,r)
     rect(col,x+60-r,100,2*r,31)
   }
   glow(x+60,103,51,'#fe7728ad')
   for(let k=0;k<38;k++)oval(k%2?'#f3922b':'#ffdd69',x+26+rand()*65,120,2,4+rand()*11,rand()*.6)
   rack(x,132,120)
 }
 function fixture(x,n,side){
   if(trade==='flowers'){
     bouquet(x+24,114);bouquet(x+87,121);bouquet(x+54,155)
   }else if(trade==='mobile'){
     for(let j=0;j<4;j++)for(let k=0;k<3;k++){
       const u=x+6+j*28,v=33+k*40
       rect('#e4eee4',u,v,23,35);rect('#151d2e',u+3,v+4,17,28)
       rect(gradient(v+5,24,pick(goods),'#524275'),u+4,v+6,15,23)
     }
   }else if(trade==='barber'){
     rect('#d9b56e',x+5,24,106,118)
     rect(gradient(30,106,'#15252a','#8fadb1','#313337'),x+8,28,100,108)
     for(let j=0;j<3;j++)stroke('#fffff51e',8,x+22+j*19,124,x+57+j*19,34)
     for(const u of [x+4,x+113])for(let k=0;k<5;k++)oval('#fff3bc',u,41+k*18,3,3)
     for(let j=0;j<4;j++)bottle(x+8+j*25,133,19,pick(goods))
     rack(x,133,116)
   }else if(trade==='workshop'&&n!==1){
     rect('#384047',x,31,116,124)
     for(let j=0;j<32;j++)rect('#181f27',x+8+(j%8)*14,36+Math.floor(j/8)*31,2,2)
     for(let j=0;j<7;j++){
       const u=x+12+15*j
       stroke('#c3c0ae',4,u,50,u,90-j*4);oval('#c6c6bd',u,45,6,6)
       oval('#2c3946',u,42,3.8,4)
     }
     for(let j=0;j<6;j++){
       rect('#ac3327',x+5,101+j*8,106,7)
       rect('#fcac72',x+9,102+j*8,96,1)
     }
   }else if(trade==='bakery'&&n===1&&side>0)oven(x)
   else if(trade==='coffee'&&n===1&&side<0){
     rect('#c59c66',x,26,116,125);rect('#18332b',x+3,29,110,119)
     for(const [j,word] of ['قهوة','شاي','كعك'].entries()){
       type(word,x+58,55+j*31,20,94,'#ffe4b7')
       rect('#d0a269',x+25,63+j*31,66,1)
     }
   }else for(let j=0;j<4;j++)shelf(x,56+j*32,n,j)
 }
 for(const side of [-1,1]){
   const start=side<0?0:448
   for(let n=0;n<3;n++){
     const x=start+n*105
     rect('#291f1c',x,12,110,221)
     fixture(x,n,side)
     rect('#161512',x,8,5,218);rect('#cca67d',x,10,1,213)
   }
 }
 // A shaded doorway separates the two displays, with a tiled threshold.
 rect('#100f11',315,0,138,240)
 rect(gradient(48,142,'#231e1a','#79604a','#3d312a'),348,48,72,142)
 rect('#191818',355,66,55,110)
 rect(gradient(176,72,'#6c6150','#d8b994'),315,176,138,64)
 for(const k of [-2,-1,0,1,2])stroke('#413836aa',1,384+k*14,176,384+k*43,240)
 for(const y of [182,194,211,236])rect('#2f2d2d88',315,y,138,1)
 for(const side of [-1,1]){
   const x=384+side*50
   rect('#49342b',x-15,37,30,146)
   for(let n=0;n<5;n++)rect('#d2955d',x-14,55+n*24,28,2)
 }
 rect(gradient(0,240,'#0009','#150c0250','#070605bc'),0,0,768,240)
 for(const x of [63,240,384,528,705]){
   const y=x===384?45:20
   stroke('#231d19',2,x,0,x,y)
   oval('#36261a',x,y-2,20,10)
   glow(x,y+13,60,'#ffc27083')
   oval('#ffe59b',x,y+2,21,4);oval('#fff6d8',x,y+2,16,2)
 }
 // Reuse the hidden part of the back wall under the two display cases.
 // This strip stays covered by the cabinet and is cropped in the far LOD.
 if(trade==='produce'||trade==='flowers'){
   const items=trade==='produce'?['ملفوف','فجل','برتقال','خيار','زهرة','بطيخ']:
     ['ورد','قرنفل','أقحوان','بنفسج','فلّ','جوري']
   for(const [j,name] of items.entries()){
     const x=10+(j%3)*94+(j>2?460:0)
     rect('#edd59e',x,194,90,40)
     rect('#18322c',x+2,196,86,36)
     type(name,x+45,222,21,81,'#fff1c6')
   }
 }
 c.restore()
}
