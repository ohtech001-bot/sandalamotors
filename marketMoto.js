// Offline Israeli motorcycle price snapshot. Prices are nominal ILS.
// Missing trim years and spec fields are deliberate. See docs/MOTOR-SOURCES.md.
const checked = '2026-12-29'
const yam = 'https://www.yamaha-motor.co.il/'
const kawa = 'https://www.kawasaki.co.il/'
const archive = yam + 'spare-parts'
const orange = 'https://ktmisrael.co.il/collections/אופנועים-ktm'
const avnir = 'https://www.oferavnir.co.il/model/'
const red = 'https://hondabike.co.il/models/'

// An official listing documents a price, not current stock or road eligibility.
/** @param {{bikeId?:number,[key:string]:unknown}} [options] */
function listed(make, model, category, price, url, specs, options = {}) {
  if (specs.cylinders && !specs.configuration) specs.configuration = specs.cylinders+' cyl.'
  return {make,model,category,year:null,trim:'Standard',price,currency:'ILS',url,checked,
    confidence:'verified',status:'listed',specs,...options}
}
function yamaha(bikeId, model, category, price, slug, specs, options) {
  return listed('Yamaha',model,category,price,yam+'product/'+slug,specs,{bikeId,...options})
}
function archived(bikeId, model, category, price, specs = {}, options) {
  return listed('Yamaha',model,category,price,archive,specs,
    {bikeId,status:'historical',confidence:'historical',...options})
}
function kawasaki(model, category, price, slug, specs, options) {
  return listed('Kawasaki',model,category,price,kawa+'product/'+slug,specs,options)
}
// Convert kgf·m to N·m and km/L to L/100 km. Preserve published component prices.
function honda(model, category, base, slug, specs, options, torque, economy) {
  const fees = category==='electric' ? 52+1020 : category==='scooter' ? 194+930 : 357+1020
  if (torque) specs.nm = Math.round(torque*9.80665*10)/10
  if (economy) specs.liters100 = Math.round(10000/economy)/100
  return listed('Honda',model,category,base+fees,red+slug+'/',specs,options)
}
function reference(make, model, category, year, specs, specUrl, options) {
  return listed(make,model,category,null,null,specs,
    {checked:null,status:'unknown',confidence:'unknown',specUrl,year,...options})
}

export const motoRows = [
  yamaha(87,'NMAX 125','scooter',23985,'n-max-125-abs',
    {cc:125,hp:12.2,cylinders:1,nm:11.2,kg:132,fuelL:7.1,liters100:2.2,transmission:'V-belt automatic'},
    {trim:'ABS',year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/G125YM/Factsheets/2025-G125YM_en.pdf#page=4'}),
  yamaha(91,'XMAX 125','scooter',30985,'x-max-125-abs',
    {cc:125,hp:12.2,cylinders:1,nm:11.2,kg:167,fuelL:13,liters100:2.4,transmission:'V-belt automatic'},
    {trim:'ABS',year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/XMAX125A/Factsheets/2025-XMAX125A_en.pdf#page=4'}),
  yamaha(93,'XMAX 300','maxi-scooter',41985,'x-max-300',
    {cc:292,hp:27.93,cylinders:1,nm:28.9,kg:183,fuelL:13,liters100:3.3,transmission:'V-belt automatic'},
    {year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/XMAX300A/Factsheets/2025-XMAX300A_en.pdf#page=4'}),
  yamaha(95,'TMAX','maxi-scooter',87985,'tmax-560-603776',
    {cc:562,hp:47.46,cylinders:2,nm:55,kg:219,fuelL:15,liters100:4.8},
    {trim:'560',year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/XP500A/Factsheets/2025-XP500A_cs-CZ.pdf#page=4'}),
  yamaha(96,'TMAX','maxi-scooter',98985,'tmax-560-tech-max-603777',
    {cc:562,hp:47.46,cylinders:2,nm:55,kg:221,fuelL:15,liters100:4.8,transmission:'V-belt automatic'},
    {trim:'560 Tech MAX',year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/XP500ADX/Factsheets/2025-XP500ADX_en-GB.pdf#page=4'}),
  yamaha(24,'MT-07','naked',56985,'mt-07-603787',
    {cc:689,hp:73.22,cylinders:2,nm:68,kg:183,fuelL:14,liters100:4.1,gears:6,drive:'Chain',wheelbaseMm:1395},
    {year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/MT07A/Factsheets/2025-MT07A_en.pdf#page=4'}),
  yamaha(26,'MT-09','naked',74985,'mt-09-603796',
    {cc:890,hp:118.6,cylinders:3,nm:93,kg:193,fuelL:14,liters100:5,gears:6,drive:'Chain',wheelbaseMm:1430},
    {year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/MT09A/Factsheets/2025-MT09A_en.pdf#page=4'}),
  yamaha(34,'XSR900','classic',81985,'xsr900-603817',{cc:890,hp:118.6,cylinders:3}),
  yamaha(37,'TRACER 7','touring',64985,'tracer-7-A1',{cc:689},{trim:'A1'}),
  yamaha(39,'TRACER 9','touring',82985,'tracer-9-603800',{cc:890,hp:118.6,cylinders:3}),
  yamaha(40,'TRACER 9','touring',96985,'tracer-9-gt',{cc:890,hp:118.6,cylinders:3},{trim:'GT'}),
  yamaha(48,'Ténéré 700','adventure',74985,'tenere-700-603929',
    {cc:689,hp:73.22,cylinders:2,nm:68,kg:208,fuelL:16,liters100:4.3,gears:6,drive:'Chain',wheelbaseMm:1595},
    {year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/XTZ700/Factsheets/2025-XTZ700_en-GB.pdf#page=4'}),
  yamaha(54,'TT-R110E','motocross',19985,'ttr110e',{cc:110,hp:7}),
  yamaha(57,'YZ85LW','motocross',29985,'yz85lw',{cc:85,hp:23,cylinders:1}),
  yamaha(67,'YZ250F','motocross',43985,'yz250f-603819',{cc:249,hp:53,cylinders:1}),
  listed('Yamaha','WR125R','enduro',31985,yam+'product/wr125-603828',{cc:125,hp:14.5,cylinders:1}),
  listed('Yamaha','YZF-R7','sport',65985,yam+'category/אופנועים',
    {cc:689,cylinders:2,gears:6,hp:73.4,nm:68,wheelbaseMm:1395,kg:189},
    {bikeId:9,year:2026,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2026/YZF700R7/Factsheets/2026-YZF700R7_en.pdf#page=4'}),
  yamaha(10,'YZF-R9','sport',94985,'r9-603810',
    {cc:890,hp:118.6,cylinders:3,nm:93,kg:195,fuelL:14,gears:6,drive:'Chain',wheelbaseMm:1420},
    {year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/YZF900R9/Factsheets/2025-YZF900R9_en.pdf#page=4'}),
  archived(0,'YZF-R3','sport',38985,{cc:321,hp:42,nm:29.5,kg:169,gears:6,fuelL:14,wheelbaseMm:1380},
    {year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/YZF-R320/Factsheets/2025-YZF-R320_en.pdf#page=4'}),
  archived(1,'YZF-R125','sport',31985,{cc:125,hp:15,nm:11.5,gears:6,kg:141,liters100:2.1,fuelL:11,wheelbaseMm:1325},
    {year:2025,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/YZF-R125/Factsheets/2025-YZF-R125_en.pdf#page=4'}),
  archived(11,'YZF-R1','superbike',159985,{cc:998,hp:200,nm:113.3,kg:201,fuelL:17,drive:'Chain'},
    {year:2024,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2024/YZF1000R1/Factsheets/2024-YZF1000R1_cs-CZ.pdf#page=4'}),
  archived(12,'YZF-R1M','superbike',219985,{cc:998,hp:200,nm:113.3,kg:202,gears:6,liters100:6.8,fuelL:17,wheelbaseMm:1405},
    {year:2024,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2024/YZF1000R1SPL/Factsheets/2024-YZF1000R1SPL_en.pdf#page=4'}),
  archived(28,'MT-10','naked',106985,{cc:998,hp:165.9,nm:112,gears:6,kg:212,fuelL:17,drive:'Chain',liters100:6.83},
    {year:2024,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2024/MT10/Factsheets/2024-MT10_en-GB.pdf#page=4'}),
  archived(29,'MT-10','naked',122985,
    {cc:998,hp:165.9,nm:112,gears:6,kg:214,cylinders:4,liters100:6.83,wheelbaseMm:1405},
    {trim:'SP',year:2024,specUrl:'https://cdn2.yamaha-motor.eu/prod/product-assets/2024/MT10DX/Factsheets/2024-MT10DX_en-GB.pdf#page=4'}),
  reference('Yamaha','MT-125','naked',2025,
    {cc:125,powerKw:11,nm:11.5,kg:142,cylinders:1,gears:6,drive:'Chain',fuelL:10,liters100:2,wheelbaseMm:1325},
    'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/MT125A/Factsheets/2025-MT125A_en-GB.pdf#page=4',{bikeId:13}),
  reference('Yamaha','MT-03','naked',2025,
    {cc:321,hp:42,nm:29.5,kg:166,cylinders:2,gears:6,drive:'Chain',fuelL:14,liters100:4,wheelbaseMm:1380},
    'https://cdn2.yamaha-motor.eu/prod/product-assets/2025/MT320/Factsheets/2025-MT320_en.pdf#page=4',{bikeId:21}),
  reference('Yamaha','XSR700','classic',2024,
    {cc:689,hp:73.4,nm:67,kg:188,cylinders:2,gears:6,drive:'Chain',fuelL:14,liters100:4.3,wheelbaseMm:1405},
    'https://cdn2.yamaha-motor.eu/prod/product-assets/2024/XS700/Factsheets/2024-XS700_en.pdf#page=4',{bikeId:33}),

  kawasaki('Ninja 500','sport',47985,'ninja-500-se-2026',{cc:451,hp:45.3,cylinders:2,nm:42.6,
    gears:6,kg:172,fuelL:14,liters100:3.8,drive:'Chain',wheelbaseMm:1375,tires:'110/70R17 · 150/60R17'},
    {bikeId:150,trim:'SE',year:2026,specUrl:'https://www.kawasaki.eu/en/Motorcycles/Supersport_Sport/Ninja_500_se_2026.html/EX500JTFAN/EX500JTFANPA/MetallicFlatSparkBlackMetallicSparkBlack' }),
  kawasaki('KLE500','adventure',41985,'kle500-603744',{cc:451,hp:45.3,cylinders:2}),
  kawasaki('Z500','naked',44985,'z500-se-603734',{cc:451,hp:45.3,cylinders:2},{trim:'SE'}),
  kawasaki('Z900','naked',69985,'z900-603738',{cc:948,hp:123.4,cylinders:4}),
  kawasaki('Versys 650','touring',56985,'versys-650-603730',{cc:649,hp:66.4,cylinders:2}),
  kawasaki('Vulcan S 650','cruiser',55985,'vulcan-s-650',{cc:649,hp:60.61,cylinders:2,fuelL:14}),
  kawasaki('KLX110R','enduro',19985,'klx110r-603909',{cc:112,hp:7.3,cylinders:1}),
  listed('Kawasaki','KX450','motocross',43985,kawa+'category/אופנועים',{cc:449,cylinders:1},
    {specUrl:'https://www.kawasaki.eu/content/dam/europe/master/pdf-files/brochures/Kawasaki_Brochure_FullLine_2025_Digital_version_Double_pages.pdf#page=30' }),
  reference('Kawasaki','Eliminator 500','cruiser',2026,
    {cc:451,hp:45,nm:42.6,kg:176,gears:6,fuelL:13},
    'https://www.kawasaki.eu/en/Motorcycles/A2_Bikes/eliminator_500_2026.html/EL450ATFNN/EL450ATFNNPE'),

  honda('PCX 125','scooter',19900,'scooter/small-scooter/scooter-small-scooter-pcx-125',
    {cc:125,hp:12.3,kg:133,fuelL:8.1,transmission:'CVT'},{},1.19,47.6),
  honda('Forza 125','scooter',28800,'scooter/small-scooter/forza-125',
    {cc:125,hp:14.5,kg:164,fuelL:11.7,cylinders:1,transmission:'CVT',wheelbaseMm:1510,tires:'120/70-15 · 140/70-14'},{},1.25,41.6),
  honda('ADV 350','maxi-scooter',43900,'scooter/big-scooter/adv350',
    {cc:330,hp:29.1,kg:186,fuelL:11.7,cylinders:1,transmission:'CVT',wheelbaseMm:1520,tires:'120/70-15 · 140/70-14'},{},3.21,29.4),
  honda('CB500 Hornet','naked',45400,'bike/road/cb500-hornet',
    {cc:471,hp:47,kg:188,fuelL:17.1,cylinders:2,gears:6,wheelbaseMm:1410,tires:'120/70ZR17 · 160/60ZR17'},{},4.38,28.5),
  honda('CB650R','naked',64900,'bike/road/cb650r-e-clutch',
    {cc:649,hp:95,cylinders:4,gears:6,wheelbaseMm:1450,tires:'120/70ZR17 · 180/55ZR17'},{trim:'E-Clutch'},6.4),
  honda('CBR500R','sport',47400,'bike/road/cbr500r-e-clutch',
    {cc:471,hp:47,kg:194,fuelL:17.1,gears:6},{bikeId:97,trim:'E-Clutch'},4.38),
  honda('CBR600RR','sport',87900,'bike/road/cbr600rr',
    {cc:599,hp:120.6,kg:193,fuelL:18,gears:6},{bikeId:98},6.42,18.2),
  honda('CBR1000RR-R','superbike',159900,'bike/sport/cbr-1000-rr-r-2',
    {cc:1000,hp:217,kg:200,fuelL:16.5,gears:6},{bikeId:99},11.5,14.9),
  honda('CRF300L','enduro',36900,'bike/adventure/crf300l',
    {cc:286,hp:27.3,kg:142,fuelL:7.8,gears:6},{bikeId:100},2.7,32.2),
  honda('Africa Twin','adventure',106900,'bike/adventure/all-new-africa-twin',
    {cc:1084,hp:102,kg:231,cylinders:2,fuelL:18.8,gears:6,transmission:'Manual',wheelbaseMm:1575,tires:'90/90-21 · 150/70R18'},
    {bikeId:101,trim:'CRF1100L'},11.4,20.4),
  honda('XL750 Transalp','adventure',77900,'bike/road/xl-750-transalp',
    {cc:755,hp:91.5,kg:216,cylinders:2,fuelL:16.9,gears:6,wheelbaseMm:1560,tires:'90/90-21 · 150/70R18'},
    {trim:'E-Clutch'},7.64,23.2),
  honda('CMX500 Rebel','cruiser',48450,'bike/road/500-rebel',
    {cc:471,hp:45.5,kg:191,cylinders:2,gears:6,wheelbaseMm:1490,tires:'130/90-16 · 150/80-16'},{},4.41,27.8),
  honda('GL1800 Gold Wing','touring',237900+22000,'bike/road/gl-1800-gold-wing',
    {cc:1833,hp:126,kg:373,fuelL:21,gears:7,transmission:'DCT'},{trim:'DCT'},17.33,18.5),
  honda('WN7','electric',64900,'bike/wn7-חשמלי-מלא',
    {kwh:9.3,rangeKm:140,kg:217,drive:'Belt',powerKw:18,charge20To80Min:30},{},10.2),

  listed('Suzuki','GSX-R1000','superbike',156490,avnir+'gsx-r1000/',
    {cc:999.8,hp:185.3,cylinders:4,gears:6,kg:202,wheelbaseMm:1420,fuelL:16,tires:'120/70-17 · 190/55-17'},{bikeId:111,trim:'A'}),
  listed('Suzuki','GSX-S1000GX','touring',119090,avnir+'gx1000s-gsx/',
    {cc:999,hp:150.2,cylinders:4,gears:6,kg:226,wheelbaseMm:1460,fuelL:19,tires:'120/70ZR17 · 190/50ZR17'}),
  listed('Suzuki','V-Strom 800','adventure',76690,avnir+'v-strom-800de-2025/',
    {cc:776,hp:83.1,cylinders:2,gears:6,kg:230,wheelbaseMm:1570,fuelL:20,tires:'90/90-21 · 150/70R17'},{trim:'DE'}),
  listed('Suzuki','Hayabusa','sport',175580,'https://www.range.co.il/motorcycles/suzuki/suzuki-gsx-1300-hayabusa/',
    {cc:1340,hp:195.7,cylinders:4,fuelL:21,tires:'120/70-17 · 190/50-17',brakes:'2 × 310 mm · 260 mm'},{bikeId:112,trim:'GSX 1300'}),
  reference('Suzuki','SV650','naked',2025,
    {cc:645,configuration:'V2 90°',kg:198,gears:6,fuelL:14.5},
    'https://suzukicycles.com/street/2025/sv650-abs',{trim:'ABS'}),
  reference('Suzuki','Burgman 400','maxi-scooter',2026,
    {cc:400,cylinders:1,transmission:'CVT',kg:218,fuelL:13.5},
    'https://suzukicycles.com/scooter/2026/burgman-400'),
  reference('Suzuki','DR-Z4S','enduro',2026,
    {cc:398,cylinders:1,gears:5,fuelL:8.7},
    'https://suzukicycles.com/-/media/project/cycles/files/product-brochures/2026/dualsport/2026dualsportdrz4spbr10.pdf#page=8'),
  reference('Suzuki','RM-Z450','motocross',2026,
    {cc:449,cylinders:1,gears:5,fuelL:6.3,kg:112},
    'https://suzukicycles.com/products/motocross/2026/rm-z450'),

  listed('KTM','390 Enduro R','enduro',43990,orange,
    {cc:398.7,hp:45,nm:39,gears:6},{year:2026,specUrl:'https://www.ktm.com/en-au/models/dual-sport/2026-ktm-390-enduror.html'}),
  listed('KTM','890 Adventure R','adventure',109990,orange,
    {cc:889,hp:105,nm:100,gears:6,kg:215,fuelL:20,wheelbaseMm:1528,suspension:'WP XPLOR 240 / 240 mm'},
    {year:2026,specUrl:'https://www.ktm.com/en-nz/models/adventure/2026-ktm-890-adventurer/technical-specifications.html'}),
  listed('KTM','450 EXC-F','enduro',87990,orange,
    {cc:449.9,cylinders:1,gears:6,kgWithoutFuel:107.2,fuelL:8.5,brakes:'260 mm · 220 mm',suspension:'WP XACT / XPLOR 300 / 310 mm'},
    {year:2026,bikeId:118,specUrl:'https://www.ktm.com/pt-br/models/enduro/4-stroke/2026-ktm-450-excf/especificacoes-tecnicas.html'}),
  listed('KTM','1390 Super Duke R','naked',164990,orange,
    {cc:1350,hp:190,nm:145,cylinders:2,configuration:'V2 75°',gears:6,kg:212.5,fuelL:17.5,wheelbaseMm:1491},
    {bikeId:120,specUrl:'https://www.ktm.com/en-nz/models/naked-bike/2026-ktm-1390-superduker/technical-specifications.html'}),
  listed('KTM','125 SX','motocross',49990,orange,
    {cc:124.8,gears:6,cylinders:1,kgWithoutFuel:92.4,fuelL:7.2,brakes:'260 mm · 220 mm',suspension:'WP XACT'},
    {year:2026,specUrl:'https://ktmisrael.co.il/product/ktm-125-sx-2026/'}),
  reference('KTM','390 Duke','naked',2026,
    {cc:398.7,cylinders:1,hp:45,nm:39,gears:6,kg:165,suspension:'150 / 150 mm'},
    'https://www.ktm.com/es-es/models/naked-bike/2026-ktm-390-duke/technical-specifications.html',{bikeId:119}),
  reference('KTM','RC 390','sport',2024,
    {cc:373,nm:37,gears:6,kgWithoutFuel:158,fuelL:13.7},
    'https://www.ktm.com/en-int/models/supersport/2024-ktm-rc-390/technical-specifications.html'),
  reference('KTM','690 SMC R','supermoto',2026,
    {cc:692.7,hp:79,nm:73,gears:6},
    'https://www.ktm.com/en-au/models/supermoto/2026-ktm-690-smcr.html'),

  listed('BMW Motorrad','R 1300 GS','adventure',187357,'https://bmw-motorrad.co.il/product/r-1300-gs/',
    {cc:1300,hp:145,nm:149,configuration:'Boxer',cylinders:2},{bikeId:116,trim:'3 Black'}),
  listed('Ducati','Panigale V2S','sport',145000,'https://ducati.co.il/bike_type/panigale-v2s/',
    {cc:890,hp:120,kgWithoutFuel:179},{year:2025}),
  listed('Aprilia','RS 660','sport',89990,avnir+'rs-660-2025/',
    {cc:659,hp:95.2,nm:67,cylinders:2,kg:183,fuelL:15,wheelbaseMm:1370},{bikeId:126}),
  listed('Triumph','Bonneville T120','classic',115990,'https://www.triumphmotorcycles.co.il/bike-models/t120',
    {cc:1200,hp:80,nm:104.9,wheelbaseMm:1450},{bikeId:124}),
  reference('Harley-Davidson','Road Glide','touring',2026,{configuration:'Milwaukee-Eight 117'},
    'https://www.harley-davidson.co.il/showroom/4/harley-davidson/3/motorcycles/1365/206750/2025fltrxroadglide',{bikeId:123}),
  listed('Husqvarna','FE 450','enduro',90790,avnir+'husqvarna-fe-450/',
    {cc:449.9,kg:116.2,cylinders:1,gears:6,fuelL:8},{year:2025}),
  listed('GasGas','EC 300','enduro',74790,avnir+'ec-300-2026/',
    {cc:293.15,kgWithoutFuel:107.6,gears:6,fuelL:9},{year:2025}),
  listed('Royal Enfield','Classic 350','classic',31327,'https://ktmisrael.co.il/products/classic-350-350',
    {cc:349,cylinders:1,hp:20.2,nm:27,gears:5,kg:195,fuelL:13,brakes:'300 mm · 270 mm'},
    {specUrl:'https://www.royalenfield.com/content/dam/open-pdf/royal-enfield-classic-350-technical-specifications-english.pdf#page=2'}),
  listed('Vespa','Primavera','scooter',28290,avnir+'vespa-primavera/',
    {cc:124,hp:10.84,cylinders:1,kg:126,fuelL:8},{bikeId:128,year:2024,trim:'125',status:'historical',confidence:'historical'}),
  listed('Piaggio','Medley 125','scooter',22290,avnir+'medley-125-2025/',{cc:125},{trim:'ABS'}),
  listed('Kymco','Downtown GT 350','maxi-scooter',33990,avnir+'downtown-gt-350/',
    {cc:320.6,hp:28.16,cylinders:1,kg:185,fuelL:12.5,transmission:'Automatic'},{year:2024,status:'historical',confidence:'historical'}),
  listed('SYM','Joyride 125','scooter',23985,'https://www.sanyang.co.il/product/joyride-125',{cc:124,hp:14.24,cylinders:1}),
  listed('CFMOTO','675SR-R','sport',49990,avnir+'675sr-r/',{cc:675,hp:90,cylinders:3,gears:6,kg:189,fuelL:15}),
  listed('Benelli','TRK 502 X','adventure',49986,'https://benelli.co.il/product/בנלי-ישראל-trk502x/',
    {cc:500,hp:48,nm:46,gears:6,kgDry:213,fuelL:20}),
  listed('Indian Motorcycle','Scout','cruiser',100000,'https://over-drive.co.il/דגמי-2026-של-אינדיאן-הגיעו-לישראל/',
    {cc:999,hp:85,nm:85.3,seats:1},{trim:'Sixty Classic',year:2026})
]
