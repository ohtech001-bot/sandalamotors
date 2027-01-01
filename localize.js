// The village and showroom still emit Arabic labels. Keep the source text on
// the node, separate from game data, actions, selected values and saved IDs.
const labels={
  'صندلة | Sandala Life':'Sandala Life','اللاعب':'Player','انطلق من بيانو كافيه':'Ride from Piano Coffee','السباقات':'Race events',
  'متابعة الحياة':'Continue life','حياة جديدة':'New life','اللعب الجماعي':'Multiplayer',
  'مركباتي والكراج':'Vehicles & garage','جارٍ تجهيز صندلة…':'Preparing Sandala…',
  'إيقاف مؤقت':'Pause','النزول عن الدراجة':'Dismount','العودة للدراجة':'Remount',
  'ركوب':'Ride','نزول':'Exit','السوق':'Market',
  'ركض':'Sprint','عصا المشي':'Walk and turn',
  'انزلاق':'Drift',
  'اضغط المسافة مع التوجيه فوق 18 كم/س للانزلاق. اضغط Ctrl فوق 22 كم/س لرفع العجلة، وأفلته لإنزالها. في مرافق اللعبة أفلته قبل مرور 4 ثوانٍ لتجنّب السقوط.':
    'Hold Space while steering above 18 km/h to drift. Hold Ctrl above 22 km/h to lift the front wheel. Release it within four seconds in Classic to avoid falling.',
  'الطلبات':'Orders','طلبات التوصيل':'Delivery orders',
  'افتح الطلبات بزر Q أو زر الطرد. قارن الأجر والوقت والمسار. خفف السرعة عند الاستلام والتسليم، ووصل مبكرًا لزيادة المكافأة.':
   'Press Q or tap the parcel to compare fares, deadlines and routes. Slow down at each stop and deliver early to earn more.',
  'اتجه يسارًا':'Steer left','اتجه يمينًا':'Steer right','ارفع العجلة':'Wheelie','نايتروس':'Nitro',
  'فرملة ورجوع':'Brake and reverse','فرامل':'Brake','تسارع':'Gas','الوقت والطقس':'Time and weather',
  'العودة للطريق':'Back to road','يسار':'Left','يمين':'Right','تقدّم':'Forward','تراجع':'Back',
  'قريتك. عالمك. مغامرتك.':'Your village. Your world. Your adventure.',
  'استكشف صندلة':'Explore Sandala','مرافق اللعبة':'Game facilities',
  'صندلة موتورز | Sandala Motors':'Sandala Motors','صندلة موتورز':'Sandala Motors',
  'القرية':'Village','المسجد':'Mosque','الحقول':'Fields','جولة في صندلة':'Sandala tour',
  'الغطاء النباتي حسب تاريخ الرصد':'Vegetation by observation date','المشهد':'Scene',
  '١٥ مارس ٢٠٢٥':'15 Mar 2025','٢٤ مايو ٢٠٢٥':'24 May 2025',
  'القائمة الرئيسية':'Main menu','خيارات اللعب':'Play options',
  'ابدأ اللعب':'Start riding','جارٍ التحميل…':'Loading…','السباقات والبطولات':'Race events',
  'الكراج':'Garage','صالة الدراجات':'Showroom','متجر المعدات':'Rider gear',
  'طريقة اللعب':'How to play','تنقّل':'Navigate','اختيار':'Select',
  'صندلة، مرج ابن عامر':'Sandala, Jezreel Valley','المتسابق':'Rider',
  'التقدم إلى المستوى التالي':'Progress to next level','أدوات اللعبة':'Game controls',
  'ملء الشاشة':'Full screen','الإعدادات':'Settings','كتم الصوت':'Mute','تشغيل الصوت':'Unmute',
  'تثبيت اللعبة':'Install game',
  'زاوية الكاميرا':'Camera view','الخريطة':'Map','خريطة صندلة':'Sandala map','رفع':'Lift',
  'ملء الشاشة غير متاح':'Full screen is unavailable','إغلاق':'Close',
  'توقّف العرض مؤقتًا':'Rendering paused','عاد العرض، يمكنك المتابعة':'Rendering restored. You can resume.',
  'تعذّر تحميل نماذج الدراجات الخارجية':'Some bike models could not load',
  'تعذّر تشغيل الرسوم الثلاثية. تحقق من دعم WebGL 2':'3D graphics unavailable. Check WebGL 2 support.',
  'تخطّي':'Skip','تخطّي العودة':'Skip return','تخطّي الدخول':'Skip entry',
  'داخل المبنى':'Indoors','خروج':'Exit','الشركة':'Make','الفئة':'Class',
  'تجوّل':'Walk','تحكّم بالمعاينة':'Preview controls','تدوير الدراجة 360 درجة':'Rotate bike 360°',
  'دورة كاملة':'Full rotation','تقريب':'Zoom in','إبعاد':'Zoom out',
  'استعادة زاوية العرض':'Reset view','استمع إلى صوت المحرك':'Play engine sound','صوت المحرك':'Rev',
  'الدراجة السابقة':'Previous bike','الدراجة التالية':'Next bike','اختيار طراز الدراجة':'Choose model',
  'طلاء الهيكل':'Paint','لون الدراجة':'Bike color','اختر لونًا مخصصًا':'Pick a custom color',
  'لون مخصص':'Custom color','تأكيد الشراء':'Confirm purchase','رجوع':'Back',
  'تسليم الدراجة':'Handover','تخطّي المشهد':'Skip scene','فحص الدراجة':'Inspect bike',
  'قسم الطوارئ':'Emergency department','العودة إلى صندلة':'Return to Sandala','المستشفى · مرفق خيالي':'Hospital · Fictional facility',
  'يُعالج الفريق الطبي إصاباتك':'The team is treating your injuries.',
  'يجري الفريق الطبي فحصًا للاطمئنان عليك':'The team is checking your condition.',
  'اكتمل العلاج • حالتك مستقرة':'Treatment complete • stable condition',
  'طرازات مفصّلة':'Detailed models','جميع الفئات':'All classes','رياضية':'Sport','ترابية':'Dirt',
  'مغامرات':'Adventure','شوارع':'Street','كلاسيكية':'Classic','كروزر':'Cruiser',
  'سياحية':'Touring','سكوتر':'Scooter','أزرق السباق':'Racing blue','أحمر ياقوتي':'Ruby red',
  'برتقالي نحاسي':'Copper orange','أخضر زمردي':'Emerald','أبيض لؤلؤي':'Pearl white',
  'فضي تيتانيوم':'Titanium','أسود فحمي':'Carbon black','تعديل الطلاء مجانًا':'Free repaint',
  'في كراجك':'In your garage','احفظ اللون وانطلق':'Save paint & ride','انطلق بالدراجة':'Ride now',
  'سوق المركبات':'Vehicle market','شراء نقدًا':'Pay in ₪','عدّ النقود':'Counting ₪','استلمت المفتاح':'Key received',
  'تسليم المبلغ':'Paying the dealer','استلام المفتاح':'Collecting your key',
  'مجسّم خاص':'Dedicated model','خوذة الكربون':'Carbon helmet','خوذة الثلج':'Ice helmet',
  'خوذة السباق':'Race helmet','خوذة ذهبية':'Gold helmet','تي شيرت وجينز':'T-shirt and jeans',
  'بدلة الصحراء':'Desert suit','بدلة الحلبة':'Track suit','بدلة المحترفين':'Pro suit',
  'بدلة أبطال صندلة':'Sandala champion suit','مجهّز':'Equipped','تجهيز':'Equip',
  'اضغط على الاسم للتجربة واسحب لتدوير السائق':'Tap a name to try it on. Drag to rotate the rider.',
  'رصيدك غير كافٍ • جرّب التوصيل':'Not enough ₪ • try a delivery',
  'صالة ياماها':'Yamaha showroom','مكتب التوصيل':'Delivery office','المستشفى':'Hospital',
  'مركز الشرطة':'Police station','حلبة صندلة':'Sandala Circuit','طريق الجبل':'Mountain road',
  'القمة':'Summit','مرتفعات صندلة':'Sandala Heights','طريق 60':'Route 60','وسط صندلة':'Central Sandala',
  'صندلة • الحي الغربي':'Sandala • West','صندلة • الحي الشمالي':'Sandala • North',
  'صندلة • الحي الجنوبي':'Sandala • South','اضغط M للخريطة أو استخدم زر الخريطة':'Press M or tap the map',
  'كاميرا المطاردة':'Chase camera','كاميرا منخفضة':'Low camera','كاميرا بعيدة':'Far camera',
  'كاميرا الخوذة':'Helmet camera',
  'العودة للقيادة':'Back to riding','خريطة العالم':'World map','متابعة القيادة':'Resume riding',
  'اختر موقعًا لتحديده في القائمة':'Tap a destination to locate it in the list',
  '· مواقع الأنشطة تخيّلية ·':'· Fictional activity locations ·',
  'صندلة على Google Maps':'Sandala on Google Maps','شوارع القرية':'Village streets',
  'كامل المنطقة':'Whole region','جولة جوية':'Aerial tour','إلغاء المهمة الحالية':'Cancel mission',
  'انتقال سريع':'Fast travel','إنهاء المهمة والانتقال':'End mission & travel','انتقال':'Travel',
  'أكمل المهمة الحالية أو ألغها من الخريطة':'Complete this mission or cancel it on the map.',
  'استلام الطرد':'Collect parcel','لديك مهمة قيد التنفيذ':'You have a mission in progress.',
  'ابدأ السباق':'Start race','متابعة':'Continue','مسجد صندلة':'Sandala Mosque',
  'استراحة في وسط المدينة':'Take a break in the village center.','متابعة الرحلة':'Continue ride',
  'سقطت! الإسعاف في الطريق':'Crash! An ambulance is on the way.',
  'جارٍ نقلك إلى المستشفى':'On the way to hospital','فهمت':'Got it',
  'التزم بالمسار وتخفّف من السرعة عند الاقتراب من المشاة. الاصطدام بالمباني بسرعة عالية يؤدي إلى السقوط.':
    'Stay in your lane and slow down near pedestrians. Hitting a building at speed will throw you off the bike.',
  'تسابق مع ثلاثة درّاجين عبر 12 بوابة. أكمل اللفة لتربح من 150 إلى 400 ₪ حسب مركزك.':
    'Race three riders through 12 gates. Complete the lap to earn 150–400 ₪ based on your position.',
  'استخدم الأسهم أو WASD للقيادة والفرملة والرجوع. على الهاتف استخدم أزرار اللمس.':
    'Use the arrows or WASD to ride, brake and reverse. On mobile, use the touch controls.',
  'غيّر الكاميرا بزر C. في الصالة اسحب أفقيًا لتدوير الدراجة وعموديًا لتغيير زاوية النظر. قرّب بإصبعين أو بعجلة الفأرة. اضغط اسم الدراجة لاختيار طراز، وجرّب الألوان قبل الدفع. للتجول تحرك بالأسهم واضغط E لفحص أقرب دراجة.':
    'Press C to change camera. In the showroom, drag sideways to rotate the bike or vertically to adjust the view. Pinch or scroll to zoom. Tap the bike name to switch models and try colors before buying. When walking, use the arrows and press E to inspect the nearest bike.',
  'كل ثانية قيادة تكسبك 2 ₪، وعلى عجلة واحدة 4 ₪. اضغط Shift للنايتروس واتركه ليشحن.':
    'Every second of riding pays ₪2, or ₪4 on one wheel. Hold Shift for nitro and release to recharge.',
  'افتح الخريطة بـ M وانتقل إلى موقع، ثم اضغط E أو زر الموقع. اتبع النقطة الذهبية لإتمام التوصيل أو السباق. اضغط Esc للإيقاف.':
    'Press M for the map, travel to a location and press E or tap the location button. Follow the gold dot to finish a delivery or race. Press Esc to pause.',
  'مصادر صندلة':'Sandala credits','الشوارع من':'Street data by','. مخططات المباني من':'. Building footprints by',
  'ترخيص مخططات المباني':'Building footprint license','تنزيل بيانات الشوارع · ODbL':'Download street data · ODbL',
  'تعتمد ألوان الحقول على قياسات الغطاء النباتي في ١٥ مارس و٢٤ مايو ٢٠٢٥. استُلهم شكل المسجد من':
    'Field colors reflect vegetation readings from 15 March and 24 May 2025. The mosque draws on',
  'صورة لصندلة':'a photo of Sandala',
  'استُخدمت ارتفاعات أرضية منقّحة. مواقع الأنشطة والحلبة والطريق الجبلي خيالية. أشكال الواجهات والبيوت البلاستيكية وتوزيع الأشجار تقريبية. يُستخدم هيكل مشترك لبعض الدراجات.':
    'The terrain uses adjusted elevations. Activity sites, the circuit and mountain road are fictional. Facades, greenhouses and tree placement are approximate. Some bikes share a frame.',
  'مصادر مجسّمات الدراجات':'Motorcycle model credits',
  'عُدّلت الخامات والمقاسات والعجلات وخُفّفت هندسة بعض المجسّمات بموجب':
    'Materials, dimensions and wheels were adjusted and some meshes simplified under'
}

function translate(text){
  const key=text.trim()
  if(labels[key])return text.replace(key,labels[key])
  let match=key.match(/^(دخول )?(.+?)\s+E$/)
  if(match)return (match[1]?'Enter ':'')+(labels[match[2]]||match[2])+'  E'
  match=key.match(/^(.+) • (\d+) م$/)
  if(match)return (labels[match[1]]||match[1])+' • '+match[2]+' m'
  match=key.match(/^سلّم الطرد عند (.+) مقابل (\d+) ₪\.$/)
  if(match)return 'Deliver the parcel to '+(labels[match[1]]||match[1])+' for '+match[2]+' ₪.'
  match=key.match(/^اتبع الطريق الترابي إلى (.+)$/)
  if(match)return 'Follow the trail to '+(labels[match[1]]||match[1])
  match=key.match(/^(.+)\s+·\s+قوة (.+)$/)
  if(match){
    const part=match[1].trim()
    const frame=part.replace(/^هيكل (فئة )?/,'')
    return (labels[part]||(labels[frame]||frame)+' frame')+' · Power '+match[2]
  }
  return text.replace(/^المستوى /,'Level ').replace(/^دراجتك جاهزة/,'Ready to ride')
    .replace(/^الفحص |^فحص\s+/,'Inspect ').replace(/^الانطلاق خلال /,'Start in ')
    .replace(/^السعر\s+/,'Price ').replace(/^ادفع /,'Pay ').replace(/^شراء /,'Buy ')
    .replace(/^ينقصك /,'Short by ').replace('جرّب التوصيل','try a delivery')
    .replace(/^الرصيد بعد الشراء\s+/,'Remaining balance ').replace(/^الرصيد /,'Balance ')
    .replace(/^أفضل زمن لك /,'Personal best ').replace(/^اكتملت المهمة/,'Mission complete')
    .replace(/^المركز /,'Position ').replace('بوابة ','Gate ').replace(' من ',' of ')
    .replace(' ₪',' ₪').replace(/ ث($| •)/,' s$1')
}

const roots='title,#home,header,#tour,#skip,#touch,#mini,#road,#action,#task,#skytime,#safeRoad,#inside,dialog,output'
const exclude='#series,#settings,dialog[data-panel="district"],dialog[data-panel="settings"],dialog[data-panel="garage"],dialog[data-panel="events"]'
const attrs=['title','aria-label']
const originals=new WeakMap()
let observer

function render(node,english,attr){
  const current=attr?node.getAttribute(attr):node.data
  const saved=originals.get(node)
  const key=attr||'text'
  if(english){
    if(!current||!/[\u0600-\u06ff]/.test(current))return
    const value=translate(current)
    if(value===current)return
    // Never change option text when its implicit value drives filtering.
    if(!attr&&node.parentElement?.tagName==='OPTION'){
      const option=node.parentElement
      if(!option.hasAttribute('label')){
        originals.set(option,{label:{value}})
        option.label=value
      }
      return
    }
    const entries=saved||{}
    entries[key]={current,value}
    originals.set(node,entries)
    if(attr)node.setAttribute(attr,value)
    else node.data=value
  }else if(saved?.[key]){
    if(current===saved[key].value){
      if(attr)node.setAttribute(attr,saved[key].current)
      else node.data=saved[key].current
    }
    delete saved[key]
  }
}

function visit(node,english){
  if(node.nodeType===3){render(node,english);return}
  if(node.nodeType!==1||node.matches(exclude+',svg,script,style,pre'))return
  if(!english&&node.tagName==='OPTION'&&originals.get(node)?.label?.value===node.label){
    node.removeAttribute('label')
    originals.delete(node)
  }
  for(const attr of attrs)if(node.hasAttribute(attr))render(node,english,attr)
  for(const child of node.childNodes)visit(child,english)
}

export function localize(lang){
  observer?.disconnect()
  observer=undefined
  const english=lang==='en'
  const elements=document.querySelectorAll(roots)
  for(const root of elements)visit(root,english)
  if(!english)return
  observer=new MutationObserver(changes=>{
    for(const change of changes){
      const node=change.target
      const element=node instanceof Element?node:node.parentElement
      if(!element?.isConnected||element.closest(exclude))continue
      if(change.type==='attributes')render(node,true,change.attributeName)
      else if(change.type==='characterData')render(node,true)
      else for(const child of change.addedNodes)if(child.isConnected)visit(child,true)
    }
  })
  for(const root of elements)observer.observe(root,{subtree:true,childList:true,characterData:true,attributeFilter:attrs})
}
