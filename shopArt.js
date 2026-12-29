import * as T from 'three'
import {generator} from './habitatIndex.js'

export const palette={
 bakery:['#fff6df','#b12d21','#87242c'],
 market:['#194036','#ffecb6','#4b8b68'],
 produce:['#f2ead9','#145032','#ec8423'],
 deli:['#481f27','#f9dcb0','#a14444'],
 wash:['#113849','#f3f8ec','#219ab4'],
 liwan:['#103d39','#fff2ce','#dfb570'],
 pizza:['#902a20','#fff2cc','#356248'],
 piano:['#171923','#f8edcb','#caa267']
}

// Eight sign rows above four pairs of full-resolution shop windows.
// The narrow column beside the signs holds menus, transoms and the
// perpendicular street signs. No additional sampler on the mobile path.
export function panelRects(i){
 return {
   fascia:[0,128*i,1536,128],panel:[1536,128*i,384,128],blade:[1920,128*i,128,128],
   window:[i%2*1024,1024+Math.floor(i/2)*256,1024,256]
 }
}
export function marketAtlas(places){
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=2048
 const c=canvas.getContext('2d'),random=generator('village-market')
 function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function disc(color,x,y,w,h,a=0){
   c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fillStyle=color;c.fill()
 }
 function grad(y,h,...colors){
   const g=c.createLinearGradient(0,y,0,y+h)
   colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
   return g
 }
 function line(ink,x,y,u,v,w){
   c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function text(label,x,y,sz,ink,max){
   c.font='900 '+sz+'px Cairo, Arial, sans-serif'
   c.direction='rtl';c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink
   c.fillText(label,x,y,max)
 }
 function poly(color,...points){
   c.beginPath();c.moveTo(points[0],points[1])
   for(let j=2;j<points.length;j+=2)c.lineTo(points[j],points[j+1])
   c.closePath();c.fillStyle=color;c.fill()
 }
 function latin(label,x,y,size,ink,width,serif=false){
   c.font=(serif?'bold '+size+'px Georgia, serif':'900 '+size+'px "Barlow Condensed", Arial, sans-serif')
   c.direction='ltr';c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink
   c.fillText(label.toUpperCase(),x,y,width)
 }
 function arch(x,y,w,h,ink){
   disc(ink,x,y+w/2,w/2,w/2);rect(ink,x-w/2,y+w/2,w,h-w/2)
 }
 function keys(x,y,count,w,h,ink,dark){
   for(let n=0;n<count;n++)rect(ink,x+n*w,y,w-1,h)
   for(let n=1;n<count;n++)if(n%7&&n%7!==3)rect(dark,x+n*w-w*.31,y,w*.62,h*.62)
 }
 function slice(x,y,scale){
   c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(-.34)
   poly('#f3a14d',-57,-36,56,-36,0,65)
   poly('#ffe68c',-49,-34,48,-34,0,58)
   disc('#cb5c2c',0,-36,60,15);disc('#f4bb6c',0,-40,60,11)
   for(const [u,v] of [[-24,-18],[17,-9],[-5,24]]){
     disc('#b83928',u,v,10,10);disc('#f77a43',u-2,v-2,3,3)
   }
   for(const [u,v] of [[-17,6],[1,-21],[6,11]])disc('#39613b',u,v,4,8,.8)
   c.restore()
 }
 function cup(x,y,s,ink,base){
   c.save();c.translate(x,y);c.scale(s,s)
   disc(ink,35,2,18,15);disc(base,35,2,11,9)
   disc(ink,0,0,35,30);rect(ink,-35,-13,70,14)
   disc(ink,2,32,48,4);disc(base,0,-10,29,4)
   for(const j of [-14,1,16]){
     c.beginPath();c.moveTo(j,-22);c.bezierCurveTo(j+16,-32,j-14,-36,j+2,-48)
     c.strokeStyle=ink;c.lineWidth=4;c.stroke()
   }
   c.restore()
 }
 function shopInterior(which){
   c.save()
   c.beginPath();c.rect(0,0,1024,240);c.clip()
   const cafe=which==='liwan'||which==='piano',pizza=which==='pizza'
   const warm=cafe||pizza||which==='produce'
   const wash=which==='wash'
   function glow(x,y,r,color){
     const g=c.createRadialGradient(x,y,1,x,y,r)
     g.addColorStop(0,color);g.addColorStop(1,'#00000000')
     c.save();c.globalCompositeOperation='lighter'
     rect(g,x-r,y-r,r*2,r*2)
     c.restore()
   }
   // Receding ceiling, ceramic tiles and pools of reflected task lighting.
   rect(grad(0,240,'#101214',warm?'#744829':'#364751','#25272b','#90867a'),0,0,1024,240)
   rect(grad(44,115,'#343337',warm?'#a47b51':'#879492','#33373a'),181,44,662,118)
   for(let y=45;y<160;y+=16)rect('#20222662',180,y,664,1)
   for(let x=182;x<844;x+=32)rect('#19202163',x,45,1,117)
   poly(grad(158,82,'#343230','#827b6d','#463f38'),0,205,181,158,843,158,1024,205,1024,240,0,240)
   for(let k=-12;k<=12;k++)line('#22282aab',512+k*29,158,512+k*102,241,1.3)
   for(let j=0;j<6;j++)rect('#26242aaa',0,158+j*j*3,1024,1.4)
   for(const x of [55,284,729,960]){
     const a=x+(512-x)*.36
     line('#1b2021',x,0,a,45,10)
     line(warm?'#ffdfac':'#e2feff',x,0,a,45,3)
     glow(a,50,66,warm?'#ffbd6f90':'#a4e5ff6f')
   }
   function bulb(x,y){
     line('#201815',x,0,x,y,2)
     poly('#332e28',x-20,y,x-7,y-15,x+7,y-15,x+20,y)
     disc('#ffebbe',x,y,19,3)
     glow(x,y+12,80,'#ffa653bd')
     glow(x,y,27,'#fff496dc')
   }
   function counter(x,y,width,color){
     rect(grad(y,75,'#f7f5e7','#aeaea6','#544f4d','#23272d'),x,y,width,78)
     rect(color,x+4,y+10,width-8,51)
     rect('#fae9d2',x,y+2,width,3)
     rect('#211914',x,y+62,width,8)
   }
   if(wash){
     // A service bay with a parked car, angled wash rails and a hose reel.
     rect(grad(38,125,'#122e41','#72888f','#142735'),191,38,640,127)
     for(let j=0;j<16;j++)rect('#1020296f',191,39+j*8,640,2)
     for(const k of [-1,1]){
       const x=512+k*364
       poly('#315360',x,38,x-k*126,65,x-k*126,161,x,193)
       line('#b6f5ff',x,48,x-k*126,74,4)
       line('#68dcec',x,185,x-k*126,159,3)
       line('#ffce5c',x-32*k,235,512+194*k,163,4)
       rect(grad(0,205,'#1e4d65','#198eaf','#2e5167'),x-27,0,54,198)
       rect('#90bdce',x-k*20,0,5,198)
       for(let i=0;i<6;i++)line('#f0cc61',x-23,107+i*13,x+21,92+i*13,6)
       for(let n=0;n<150;n++){
         const y=42+random()*112
         line(['#166082','#45a9c1','#0f354b','#74c9d4'][n%4],x-k*93,y,x-k*(95+random()*60),y+random()*14,3)
       }
       glow(x,50,145,'#37cdff8a')
       for(let n=0;n<8;n++){
         c.beginPath();c.ellipse(x+k*72,101,28+n,43+n,-.24,0,Math.PI*2)
         c.lineWidth=2;c.strokeStyle=n%3?'#102028':'#566f7c';c.stroke()
       }
     }
     rect('#91e6ff',261,24,502,5)
     glow(523,30,207,'#5fdbfb98')
     disc('#101822d9',510,188,184,20)
     for(const x of [399,596])rect('#11171c',x,145,32,46)
     poly(grad(64,115,'#e1faff','#608b9c','#275069','#b9d7da','#3b687d','#101f2d'),
       391,162,386,118,409,109,438,73,468,66,562,66,585,73,614,108,635,119,637,163,624,178,403,178)
     poly(grad(75,37,'#7c9ead','#0c1d2e'),423,106,443,77,465,73,566,73,579,78,604,106)
     for(const x of [465,545]){
       rect('#223842',x-14,89,28,17)
       line('#4f6874',x-11,89,x+11,89,2)
     }
     poly('#acd9f23c',443,77,483,77,457,105,425,105)
     line('#b6e1f6',437,84,518,84,2)
     line('#162032',437,105,502,101,3)
     line('#162032',515,105,583,101,3)
     line('#c7e3e8',431,118,462,127,2)
     line('#c7e3e8',592,118,558,127,2)
     poly('#132332',451,134,573,134,556,169,469,169)
     for(let i=0;i<5;i++)rect('#567181',467,137+i*6,92,1)
     rect('#e3b941',490,149,44,10)
     for(const k of [-1,1]){
       const x=512+k*98
       disc('#80aac0',x+k*28,101,17,6)
       line('#eaffff',x+k*16,126,x-k*31,133,7)
       glow(x,129,52,'#bcffffbb')
       for(let i=0;i<160;i++){
         const y=178+random()*62
         rect(i%3?'#a3eeff61':'#0f2e459c',x+random()*215-110,y,3+random()*41,1.4)
       }
     }
     for(let i=0;i<270;i++)disc('#c0edff63',269+random()*496,115+random()*80,1,1+random()*2)
   }else if(which==='deli'){
     // Enamel subway tile, suspended cured links and a refrigerated case.
     rect(grad(38,107,'#706463','#eed6c2','#bd9b86'),0,37,1024,111)
     for(let j=0;j<7;j++){
       rect('#715f5877',0,38+16*j,1024,1)
       for(let x=j%2*15;x<1024;x+=32)rect('#75605e6b',x,38+j*16,1,16)
     }
     for(const x of [62,637]){
       rect('#423e3c',x,46,314,6)
       rect('#dedbd0',x,47,314,2)
       for(let i=0;i<10;i++){
         const a=x+12+i*31,y=54+random()*12
         line('#473538',a,48,a,y+6,2)
         for(const k of [-1,1]){
           const h=15+random()*10
           disc(grad(y,h*2,'#6c231d','#bc5b3c','#6a2922'),a+7*k,y+h,7,h,k*.11)
           line('#e3b797ab',a+7*k-3,y+6,a+7*k-4,y+h*1.5,2)
         }
       }
     }
     for(const x of [108,309,701,930])bulb(x,41)
     for(const x of [12,537]){
       counter(x,168,475,'#762b31')
       rect('#313638',x,118,475,57)
       for(let j=0;j<8;j++){
         const a=x+4+58*j
         rect(grad(124,50,'#ffeee4','#786966'),a,124,55,48)
         for(let n=0;n<6;n++){
           const u=a+12+(n%3)*14,v=136+17*Math.floor(n/3)+random()*4
           const ink=['#99302c','#ca8172','#e3b58c','#b44338'][j%4]
           disc('#782f2b',u,v+3,9,10,random())
           poly(ink,u-9,v+5,u-5,v-7,u+6,v-10,u+9,v+2,u+4,v+11,u-8,v+8)
           line('#ffe4ceaf',u+5,v-7,u-4,v+3,1.4)
           for(let k=0;k<15;k++)disc('#ffe5bb77',u-7+random()*14,v-7+random()*15,1.5,.9)
         }
         rect('#fff3cc',a+8,158,21,10);rect('#932f24',a+11,161,15,2)
       }
       rect(grad(113,65,'#cee9f976','#fafafa00','#b0deed37'),x,113,475,65)
       rect('#fbfff6',x,115,475,3)
       for(let j=0;j<=4;j++)rect('#c3c8c7',x+j*118,116,4,64)
     }
     rect('#403941',795,97,68,19);rect('#9cc0b6',802,101,44,9)
   }else if(cafe){
     const piano=which==='piano',accent=piano?'#d7a758':'#e4b575'
     // Recessed illuminated arches behind the espresso bar. Piano has a
     // small raised stage and an open grand against a pleated curtain.
     rect(grad(0,160,'#171211',piano?'#5c392f':'#a46e40','#301f19'),0,0,1024,159)
     for(let u=4;u<1024;u+=9)rect('#231a1594',u,0,3,159)
     for(const x of [93,242,398,556,712,861]){
       arch(x,22,136,135,accent)
       arch(x,25,130,129,grad(34,114,'#d1813f','#542f1d','#201e1b'))
       for(let j=0;j<3;j++){
         const y=78+j*31
         for(let i=0;i<9;i++){
           const u=x-53+i*12,h=8+random()*12
           const ink=['#53362a','#b67833','#2e5244','#cbb892'][i%4]
           rect(ink,u,y-h,9,h);rect('#d8b684',u+1,y-h,7,2)
           rect('#fbe4b483',u+1,y-h*.66,7,5)
         }
         rect('#2d1e19',x-62,y,124,6)
         rect('#ffd78f',x-62,y+5,124,2)
         glow(x,y+11,78,'#ffb43f5a')
       }
     }
     if(piano){
       for(let u=0;u<465;u+=15){
         rect('#612529',u,0,15,152);rect('#8d3a32',u+3,0,4,152);rect('#321b22',u+9,0,5,152)
       }
       rect('#221619',0,150,455,24);rect('#aa7843',0,151,455,3)
       glow(207,75,163,'#ff981449')
       for(const x of [115,248,330]){
         poly('#120f12',x,108,x+10,108,x+8,151,x+1,151)
         disc(accent,x+4,151,5,3)
       }
       poly('#0d0d11',78,73,283,25,314,28,88,81)
       line(accent,92,79,302,29,2)
       line('#d3ac6d',254,45,247,87,4)
       poly('#121013',80,74,224,81,290,73,313,84,308,111,82,105)
       rect('#201818',290,96,85,15);keys(292,96,22,3.6,9,'#fdf1cf','#181a23')
       rect('#21181b',359,124,54,9)
       for(const x of [364,404])rect('#171619',x,133,4,18)
       rect(accent,230,92,36,2)
     }
     const x=piano?592:95,width=piano?362:345
     counter(x,125,width,piano?'#312020':'#164838')
     for(let j=6;j<width-7;j+=12)rect('#120d0d9e',x+j,137,3,49)
     rect(accent,x+1,179,width-2,2)
     // Chrome machine, grouped cups and two bean hoppers.
     rect(grad(77,48,'#f4e2c3','#393233','#c4ac8a','#1a1516'),x+83,79,136,48)
     rect('#221d1a',x+89,96,123,23)
     for(let n=0;n<6;n++){
       const u=x+96+19*n
       rect('#f2e4cb',u,69,14,9);rect('#ab805d',u,73,14,1)
       rect('#f2e4cb',u,110,14,8);rect('#c79b61',u+4,96,6,8)
     }
     for(let j=0;j<2;j++){
       const a=x+249+j*46
       rect('#352725',a,91,29,34)
       poly('#563623',a-3,64,a+32,64,a+24,93,a+6,93)
       rect('#c68b61',a,69,4,14);rect('#252122',a-4,61,37,5)
     }
     if(!piano)for(const u of [734,903]){
       rect('#34584c',u-71,115,142,71)
       for(let i=0;i<7;i++)rect('#17342d',u-68+i*22,117,2,68)
       rect('#422518',u-6,154,12,61);disc('#ab7545',u,146,70,11)
       disc('#e6b57f',u,144,70,9);cup(u,136,.27,'#f6eacf','#7b4b2b')
     }
     for(const u of [82,370,570,801,948])bulb(u,30+random()*21)
   }else if(pizza){
     // Tiled oven, three pizza styles behind the glass and stacked cartons.
     rect('#93472f',0,0,1024,151)
     for(let j=0;j<11;j++){
       rect('#de9e72',0,j*14,1024,1.5)
       for(let u=(j%2)*18;u<1024;u+=36)rect('#dda580',u,j*14,2,14)
     }
     arch(268,10,262,147,'#b37442')
     arch(268,20,242,131,'#cda66e')
     arch(268,35,209,113,'#352423')
     for(let j=0;j<=13;j++){
       const a=Math.PI*j/13
       line('#5e3b2d',268+105*Math.cos(a),139-105*Math.sin(a),268+122*Math.cos(a),139-122*Math.sin(a),3)
     }
     rect('#252022',139,138,256,17)
     for(let j=0;j<26;j++){
       const u=178+j*7,H=random()*40+17
       disc(grad(132-H,H,'#da4017','#ffaa29','#fff5ad'),u,137-H*.5,6,H*.5,.24)
     }
     glow(272,119,127,'#ff8115b4')
     for(const u of [487,638,789]){
       rect('#251d1c',u,19,145,76)
       rect('#dfbc74',u+11,26,122,3)
       for(let j=0;j<7;j++){
         rect('#d6cdab',u+12,34+j*8,46+35*random(),2)
         rect('#cb8f4b',u+111,34+j*8,16,2)
       }
     }
     counter(375,139,618,'#903426')
     rect('#332724',395,113,384,43)
     for(let k=0;k<3;k++){
       const u=464+123*k
       disc('#bf8e52',u,140,60,16);disc('#e5bb66',u,137,57,13)
       for(let j=0;j<21;j++){
         const a=random()*Math.PI*2,r=Math.sqrt(random())
         disc(k===1?'#385c2f':'#b73921',u+50*r*Math.cos(a),136+11*r*Math.sin(a),5,2.5,a*.07)
       }
     }
     rect('#bcdfe830',389,110,402,51);rect('#ffefc4',389,109,402,3)
     for(const u of [390,584,788])rect('#aac4b8',u,109,3,50)
     for(let j=0;j<8;j++){
       rect('#e0ba89',837,96+5*j,119,4)
       rect('#ae4129',905,96+5*j,28,4)
     }
     for(const u of [70,419,644,937])bulb(u,35)
   }else{
     const produce=which==='produce'
     const shades=produce?['#6f9b38','#edb92d','#eb7025','#b13624','#58782c','#d95327']:
       ['#438bb6','#89aba2','#d7a873','#c25936','#bc392a','#eeead2','#cdba96','#efc155']
     if(produce)for(const x of [158,359,671,863])bulb(x,53)
     for(const [left,w,top] of [[18,226,65],[260,167,78],[575,182,72],[768,234,56]]){
       rect('#292427',left,top-5,w,138)
       const rows=produce?3:5
       for(let j=0;j<rows;j++){
         const y=top+(j+1)*120/rows
         const tint=Math.floor(random()*6)
         if(produce){
           for(let n=0;n<3;n++)for(let off=11;off<w-6;off+=14){
             const x=left+off,Y=y-28+n*10+random()*4
             disc(shades[(tint+Math.floor(off/76))%6],x,Y,8,9,random())
             disc('#fffbc493',x-2,Y-3,2,3)
             disc('#52833a',x+3,Y-7,4,2,-.5)
           }
           rect('#8a512e',left,y-5,w,9)
         }else{
           for(let off=4;off<w-8;off+=9+random()*4){
             const x=left+off,H=12+random()*9
             const ink=shades[(tint+Math.floor(off/40))%8]
             rect(ink,x,y-H,8,H)
             rect('#fff6cd77',x,y-H,2,H)
             rect('#f6edd6ab',x,y-H*.62,8,3.6)
             rect('#974841',x+2,y-H-2,4,2)
           }
         }
         rect('#bbad9b',left,y,w,2);rect('#0d0d0e',left,y+2,w,2)
         for(let k=4;k<w-14;k+=48)rect('#fee5b6',left+k,y-3,12,5)
       }
       if(!produce){
         rect('#eaffff',left,top-4,w,3)
         for(const a of [left,left+w*.5,left+w-4])rect('#b1bebe',a,top-6,4,130)
         rect(grad(top,112,'#aaddff59','#ffffff00','#92cff522'),left,top,w,120)
         glow(left+w/2,top,125,'#bcf9ff76')
       }
     }
     rect('#17191c',462,69,73,92)
     rect('#ddeddf',470,72,55,3)
     if(!produce){
       counter(287,160,153,'#34695a')
       rect('#24292b',341,123,58,31)
       rect('#151719',366,152,8,9)
       rect('#343a3e',307,146,41,14)
     }
   }
   if(cafe||pizza){
     // A clear route toward the lit back wall, seen behind the glass doors.
     rect(grad(14,225,'#181312','#a66d35','#221d1e','#39312b','#92785a'),431,16,162,224)
     for(let k=0;k<5;k++){
       const y=88+k*14
       rect('#322720',456,y,112,14)
       for(let u=461;u<559;u+=10){
         const h=6+5*random()
         rect(['#e3b07c','#bc7b48','#86634c','#d2b888'][Math.floor(random()*4)],u,y+12-h,7,h)
       }
       rect('#a78756',456,y+12,112,1)
     }
     for(const s of [-1,1]){
       poly('#503422',512+s*81,16,512+s*81,226,512+s*50,162,512+s*50,75)
       for(let i=0;i<7;i++)line('#2e251f',512+s*(52+4*i),72-i*7,512+s*(52+4*i),167+i*8,2)
       line('#bf9e72',512+s*79,226,512+s*50,162,2)
       line('#e4b767',512+s*75,37,512+s*46,74,3)
       line('#2a1d18',512+s*18,162,512+s*57,240,1.5)
     }
     for(const y of [45,63,77]){
       disc('#ffeaac',512,y,12,2.5);glow(512,y,45,'#ffbb607d')
     }
     for(let i=0;i<5;i++)rect('#261e17',431,164+i*i*4,162,1.5)
   }
   rect(grad(0,240,'#0409116d','#17304412','#07152286'),0,0,1024,240)
   c.restore()
 }
 function region(bounds,width,height,paint){
   const [x,y,w,h]=bounds
   c.save()
   c.beginPath();c.rect(x,y,w,h);c.clip()
   c.translate(x,y);c.scale(w/width,h/height)
   paint()
   c.restore()
 }
 function groceryBag(x,y){
   disc('#9b2a21',x,y,66,66)
   for(const s of [-1,1])disc('#f3eabf',x+s*14,y-30,10,21,s*.7)
   poly('#fff7df',x-39,y-16,x+39,y-16,x+30,y+37,x-30,y+37)
   for(const d of [-15,0,15])rect('#a2392b',x+d-3,y-6,6,32)
 }
 places.forEach((s,i)=>{
   const [base,ink,accent]=palette[s.trade]
   const grocery=s.trade==='bakery',pizza=s.trade==='pizza',piano=s.trade==='piano'
   const cafe=piano||s.trade==='liwan'
   const {fascia,panel,window,blade}=panelRects(i)
   // Small sign legible from an approaching bike, perpendicular to the
   // pavement. Use the business names from the atlas and original motifs.
   region(blade,192,192,()=>{
     const shop=s.trade
     rect(base,0,0,192,192)
     rect(grad(0,192,'#ffffff0b','#02040530','#08060536'),0,0,192,192)
     c.beginPath();c.roundRect(10,10,172,172,12)
     c.lineWidth=4;c.strokeStyle=accent;c.stroke()
     if(pizza)slice(96,65,.78)
     else if(piano)keys(43,34,8,13.3,62,ink,base)
     else if(cafe)cup(93,76,.99,ink,base)
     else if(shop==='produce'){
       for(const [x,y] of [[78,74],[115,75]]){
         disc(x<96?'#bd4134':'#e68322',x,y,25,27)
         disc('#2f6335',x+10,y-35,9,19,.92)
       }
     }else if(shop==='deli'){
       poly(ink,44,45,124,45,124,96,46,96)
       rect(ink,122,45,27,13)
       disc(base,59,58,4,4)
     }else{
       for(const k of [-1,1])line(ink,96+k*29,33,96+k*12,66,7)
       poly(ink,43,61,149,61,135,102,57,102)
       for(const x of [74,96,118])rect(base,x-3,70,6,23)
     }
     const short={bakery:'أبناء مصطفى قاسم',market:'الريم',produce:'مهند العمري',deli:s.ar}[shop]||s.ar
     text(short,96,140,shop==='bakery'?30:38,ink,154)
   })
   region(fascia,2048,168,()=>{
     rect(base,0,0,2048,168)
     rect(grad(0,168,'#ffffff1d','#00000000','#11121612'),0,0,2048,168)
     if(grocery){
       for(const y of [6,157])rect(accent,0,y,2048,5)
       for(const x of [183,1865])groceryBag(x,84)
       text(s.ar,1027,89,117,'#71270d4d',1435)
       text(s.ar,1024,85,117,ink,1435)
     }else if(cafe||pizza){
       if(pizza){
         for(const y of [3,139])for(let j=0;j<128;j++){
           rect(j%2?ink:accent,j*16,y,16,13)
           rect(j%2?accent:ink,j*16,y+13,16,13)
         }
         slice(1024,89,1.08)
       }else{
         for(const y of [9,155])rect(accent,0,y,2048,4)
         for(const x of [112,1936]){
           if(piano)keys(x-75,44,8,19,80,ink,base)
           else for(let j=0;j<3;j++){
             const v=x+43*(j-1)
             poly(accent,v,42,v+19,84,v,126,v-19,84)
             poly(base,v,57,v+11,84,v,111,v-11,84)
           }
         }
         if(piano){
           arch(1024,20,130,116,accent);arch(1024,26,120,104,base)
           keys(979,57,7,13,57,ink,base)
         }else{
           arch(1024,18,141,123,accent);arch(1024,24,130,111,base)
           cup(1022,90,1.07,ink,base)
         }
       }
       // Shallow dimensional lettering on a lacquered signboard.
       for(const [offset,col] of [[6,'#0e110fcf'],[3,'#986a3a'],[0,ink]]){
         latin(s.en,562+offset*.53,90+offset,pizza?87:91,col,657,!pizza)
         text(s.ar,1494+offset*.53,87+offset,pizza?103:114,col,646)
       }
       for(const x of [931,1117])rect(accent,x,49,5,75)
     }else{
       for(const y of [5,157])rect(accent,0,y,2048,6)
       if(s.he){
         text(s.ar,1462,84,105,ink,1050)
         text(s.he,453,87,73,ink,744)
         rect(accent,874,28,5,112)
       }else text(s.ar,1024,85,105,ink,1737)
     }
     for(let j=0;j<700;j++)rect('#1a21180c',random()*2048,random()*155,1+random()*5,3)
   })
   region(window,1024,240,()=>shopInterior(s.trade))
   if(grocery)region(panel,512,128,()=>{
     rect(accent,0,0,512,128)
     rect(grad(4,120,'#522825','#cbaf80','#382123'),6,4,500,120)
     const shades=['#908e41','#973626','#eab446','#bb5433','#437779','#c9be81']
     for(let k=0;k<2;k++){
       const y=59+57*k
       for(let j=0;j<24;j++){
         const x=14+j*20,h=32+9*random()
         rect('#422721',x+1,y-h,18,h)
         const col=shades[(Math.floor(j/4)+2*k)%6]
         rect(col,x,y-h,16,h)
         rect('#ffffff40',x+1,y-h,3,h)
         rect('#fad18a',x,y-h+4,16,3)
         disc('#f7e0ba',x+8,y-19,6,7)
         disc(col,x+8,y-19,3,4)
         rect('#edd39a',x,y-5,16,2)
       }
       rect('#f7ce80',9,y,494,3)
     }
     rect(grad(0,128,'#55231975','#f9e3bc33','#1d122378'),0,0,512,128)
     for(let j=0;j<4;j++)rect('#3c2925',j*162+8,6,6,116)
   })
   if(s.trade==='market')region(panel,384,128,()=>{
     const colours=['#b0d7d5','#c9e2e2','#cc8332','#99b245','#67342f','#0d7252']
     rect('#102429',0,0,384,128)
     for(let i=0;i<3;i++){
       const start=i*128
       for(let j=0;j<8;j++){
         const dye=colours[i*2+(j>3?1:0)],u=start+10+j*15.3,y=33+(2-i)*8
         rect(dye,u-3,y-19,6,19)
         rect('#c3d0dc',u-4,y-22,8,7)
         disc(dye,u,y,6,10)
         rect(dye,u-6,y,12,114-y)
         rect(i===2?'#a52e16':'#226b8f',u-6,64,12,25)
         rect('#ebddbc',u-4,70,8,5)
         rect('#ffffff6a',u-4,y,2,108-y)
       }
       poly('#c8eaff21',start+75,0,start+110,0,start+44,128,start+10,128)
       rect('#cee9f6',start+5,7,118,4)
       rect('#b6c1c5',start+4,114,120,5)
     }
   })
   if(s.trade==='deli')region(panel,384,128,()=>{
     rect(grad(0,128,'#718275','#302b28','#292e2b'),0,0,384,128)
     for(let j=0;j<9;j++){
       const u=6+41*j
       rect('#e8dcd4',u,42,38,72)
       for(let k=0;k<4;k++)disc(j%3?'#974941':'#d6947b',u+9+6*k,79,6,29,-.14)
       rect('#d1b470',u+8,46,23,17)
     }
     rect('#ffedc4',4,9,376,7)
     for(let j=0;j<4;j++)poly('#fff7e42f',80+j*91,0,106+j*91,0,40+j*91,128,14+j*91,128)
   })
   if(piano)region(panel,384,128,()=>{
     // Original artwork based on the pale, street-facing coffee sign
     // visible at 03:26–03:28. No frame or logo texture is shipped.
     rect(grad(0,128,'#f2e6e7','#e4ccd8','#c7a0b6'),0,0,384,128)
     disc('#483444',12,58,90,103)
     cup(54,74,.77,'#faf0e7','#423244')
     latin('Piano',222,49,68,'#382736',175,true)
     latin('Coffee',224,94,32,'#573347',127,true)
     for(const x of [122,324]){
       disc('#664052',x,82,10,17,-.7)
       line('#eed9cd',x-7,71,x+7,93,2)
     }
     for(const y of [5,121])rect('#fff3eb',0,y,384,2)
   })
   else if(cafe||pizza)region(panel,384,128,()=>{
     // Freestanding chalk menu and glazed transom drawn from the same map.
     rect('#191f1d',0,0,128,128)
     if(pizza)slice(64,22,.29)
     else cup(62,24,.37,ink,'#191f1d')
     text(s.ar,64,48,20,ink,113)
     rect('#bf9e70',16,62,96,1)
     const menu=pizza?['مارغريتا','خضار','أجبان']:['قهوة','شاي بالنعناع','ليموناضة']
     menu.forEach((item,j)=>text(item,64,74+j*19,16,'#f5dfb4',102))
     rect(base,128,0,256,128)
     if(pizza){
       for(let j=0;j<2;j++)slice(192+127*j,65,.91)
     }else for(let j=0;j<3;j++){
       const x=170+j*75
       arch(x,8,64,115,accent);arch(x,12,57,106,base)
       poly(ink,x,30,x+17,68,x,104,x-17,68)
     }
   })
 })
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8
 return texture
}
