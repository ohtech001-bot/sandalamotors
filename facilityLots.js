// Fictional lots in local metres. These are surveyed gaps in the GAME'S
// collision/land-use model, not new tags for any building in the village.
// The anchor is on the road, not the door. Sign chooses the approach heading.
/** @type {[string,string,string,string[],string,number,number,number,number,number][]} */
export const lots=[
 ['hospital','الطوارئ والمستشفى','Emergency hospital',['hospital'],'w123803812',-264.11,109.60,1,14.8,8.2],
 ['police','مركز الشرطة','Police station',['police'],'w123803822',168.61,-71.82,-1,8.6,7],
 ['dealer','معرض المركبات والتجهيزات','Vehicles & riding gear',['dealer','market','shop'],'w678236166',-235.80,-240.11,1,14.4,8.2],
 ['garage','المرآب والصيانة','Garage & repairs',['garage','repair'],'w1078517356',452.26,-112.20,-1,14,8.2],
 ['parcel','مركز التوصيل','Delivery depot',['delivery'],'w123803809',72.51,155.16,1,8.6,6.8],
 ['circuit','مركز السباق والتدريب','Race & training centre',['events','training'],'w1078517356',503.74,-100.70,-1,14.6,8],
 ['service','محطة الوقود والشحن والغسيل','Fuel, charging & wash',['wash','fuel','charge'],'w293549511',564.31,-295.00,1,14.4,8.2]
]

// Road anchors. Garden walls leave these forecourts open.
export const onForecourt=(x,z,r=22)=>lots.some(l=>(l[5]-x)**2+(l[6]-z)**2<r*r)
