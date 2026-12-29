// Trace a room in each Blender bay, in metres before facade instancing.
// Only the front glazing pays for intersections. All panes in a bay share
// the same space, so mullions can occlude a continuous view of the room.
export const roomRays=/* glsl */`
varying vec3 eyeInBay;
float intersectCabinet(vec3 ro,vec3 invDir,vec3 centre,vec3 halfSize) {
  vec3 a=(centre-halfSize-ro)*invDir;
  vec3 b=(centre+halfSize-ro)*invDir;
  vec3 entry=min(a,b),leave=max(a,b);
  float first=max(max(entry.x,entry.y),entry.z);
  float last=min(min(leave.x,leave.y),leave.z);
  return first>0. && first<last ? first : 10000.;
}
vec3 safeInverse(vec3 d) {
  return mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.0001));
}
vec3 interiorRadiance(vec3 start,vec3 eye,float seed,float dusk){
  vec3 ray=normalize(start-eye);
  if(ray.z>=-.004 || abs(start.x)>1.62 || start.y<.08 || start.y>3.1)return vec3(0.);
  float side=seed>.5 ? 1. : -1.;
  float farZ=-3.4-seed*1.4;
  vec3 invDir=safeInverse(ray);
  vec3 bounds=mix(vec3(-1.66,.06,farZ),vec3(1.66,3.12,-.01),step(vec3(0.),ray));
  vec3 hit=(bounds-start)*invDir;
  float t=min(min(hit.x,hit.y),hit.z);
  vec3 normal=-sign(ray)*step(hit,vec3(t));
  vec3 cabinet=vec3(side*1.29,1.07,farZ+1.04);
  vec3 size=vec3(.30,1.,.89);
  float shelf=intersectCabinet(start,invDir,cabinet,size);
  bool wood=shelf<t;
  vec3 point=start+ray*min(shelf,t);
  vec3 delta=point-cabinet;
  vec3 base=mix(vec3(.52,.43,.32),vec3(.4,.47,.48),seed);
  if(wood){
    vec3 q=delta/size;
    normal=sign(q)*step(vec3(.998),abs(q));
    float band=smoothstep(.015,.05,abs(fract(delta.y*3.)-.5));
    base=mix(vec3(.23,.14,.061),vec3(.07,.044,.03),band);
  }else if(normal.y>.5){
    base=vec3(.23,.144,.077)*(.86+.14*smoothstep(.01,.07,fract(point.x*5.)));
  }else if(normal.z>.5){
    vec2 art=abs(point.xy-vec2(-.31*side,1.65));
    if(art.x<.55&&art.y<.4)base=art.x<.49&&art.y<.34?vec3(.16,.24,.19):vec3(.08,.039,.01);
  }
  vec3 lamp=vec3(-side*.25,2.71,-1.74);
  vec3 light=lamp-point;
  // Secondary shadow ray. Parameter 1 reaches the ceiling light.
  float block=intersectCabinet(point+normal*.012,safeInverse(light),cabinet,size);
  float visibility=block<1. ? .09 : 1.;
  float lit=step(.47,seed)*dusk;
  float direct=max(0.,dot(normal,normalize(light)))*visibility/(1.+dot(light,light));
  vec3 warm=mix(vec3(1.,.54,.235),vec3(1.,.84,.62),fract(seed*17.));
  vec3 illumination=vec3(.12,.145,.17)*(1.-dusk)+lit*warm*(.27+direct*3.8);
  float bulb=length(cross(ray,lamp-start));
  return base*illumination+lit*warm*3.*(1.-smoothstep(.067,.115,bulb))*step(.0,dot(ray,lamp-start));
}
`
