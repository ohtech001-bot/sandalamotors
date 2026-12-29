import * as T from 'three'
import {weatherVolume} from './stormSky.js'
import {airLight} from './daylight.js'

// A 50 second lap through dawn, a warm evening and a moonlit interval.
// Race time drives the shaders, so pausing, replaying or joining a room
// mid-race all place the sun in the same part of the sky.
const {sin,cos,PI}=Math
const color=hex=>new T.Color(hex)
const dawn=color(0xff9c66),midday=color(0xfff2d3),moon=color(0x90b2ff)
const twilight=color(0xffbb97),haze=color(0xbbd8eb),midnight=color(0x273463)
const ambientDay=color(0xdbedff),ambientNight=color(0x78a2fb)

export function weatherBackdrop(group,env,hemisphere,sun,center){
  const dir=new T.Vector3()
  const volume=weatherVolume(!sun.castShadow?0:sun.shadow.mapSize.x>1024?2:1)
  const uniforms={panorama:{value:env},hasSky:{value:!!env},cloudDrift:{value:0},
    ...volume.uniforms,
    solar:{value:dir},lightLevel:{value:1},warmth:{value:0},storm:{value:false}}
  const material=new T.ShaderMaterial({
    uniforms,depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D panorama;
      uniform bool hasSky,storm;
      uniform float lightLevel,warmth,cloudDrift;
      uniform vec3 solar;
      ${airLight}
      ${volume.shader}
      void main(){
        vec3 d=normalize(ray);
        float h=max(0.,d.y);
        vec2 coord=vec2(fract(.5+atan(d.z,d.x)*.159154943+cloudDrift),.5+asin(h)*.318309886);
        vec3 clouds=vec3(0.);
        if(hasSky){
          // Borrow cloud shapes from the game's equirectangular sky. Remove
          // its baked-in sun before drawing the moving one below.
          clouds=texture2D(panorama,coord).rgb;
          float halo=length((coord-vec2(.686,.54))*vec2(2.,1.));
          clouds=mix(texture2D(panorama,vec2(fract(coord.x+.24),coord.y)).rgb,clouds,smoothstep(.04,.19,halo));
        }
        float belt=1.-smoothstep(.02,.5,h);
        float mist=max(0.,clouds.r-clouds.b*.28);
        vec3 sky;
        if(storm){
          sky=mix(vec3(.049,.08,.13),vec3(.27,.34,.416),belt);
          sky+=vec3(.18,.17,.18)*(mist-.37*belt);
        }else{
          float glow=max(0.,dot(d,solar));
          float disk=1.-smoothstep(.021,.024,length(d-solar));
          vec3 horizon=mix(vec3(.49,.74,.95),vec3(1.,.316,.102),warmth);
          vec3 day=mix(clearAtmosphere(d,solar),horizon,belt*belt);
          vec3 evening=mix(vec3(.016,.02,.087),vec3(.53,.11,.09),belt*warmth);
          vec3 night=mix(vec3(.002,.005,.023),vec3(.032,.059,.157),belt);
          vec2 starCell=coord*vec2(1536.,768.);
          float seed=fract(sin(dot(floor(starCell),vec2(15.719,47.133)))*1359.77);
          night+=vec3(.7,.82,.92)*smoothstep(.998,1.,seed)*smoothstep(.1,.23,h)*(1.-smoothstep(.07,.46,length(fract(starCell)-.5)));
          sky=mix(mix(night,evening,warmth),day,lightLevel);
          sky=mix(sky,mix(vec3(.14,.14,.24),mix(vec3(.93,.96,1.),vec3(1.,.50,.28),warmth),lightLevel),mist*.43);
          sky+=vec3(1.,.46,.16)*(pow(glow,21.)*.53+pow(glow,134.)*.68+pow(glow,546.)*.9);
          sky+=vec3(1.65,1.32,1.11)*disk;
        }
        sky=cloudLayer(sky,d,solar,lightLevel,warmth,storm?.94:0.);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  material.addEventListener('dispose',volume.dispose)
  const dome=new T.Mesh(new T.BoxGeometry(),material)
  dome.frustumCulled=false;dome.visible=false;dome.renderOrder=10
  group.add(dome)
  let last=-Infinity
  return (mode,time,reduced,heading=0)=>{
    const cycle=mode==='cycle'
    dome.visible=cycle||mode==='rain'
    uniforms.storm.value=!cycle
    uniforms.cloudDrift.value=reduced?0:time*.0017
    if(!dome.visible)return
    volume.update(time,cycle?0:time,reduced,heading)
    if(!cycle){
      uniforms.lightLevel.value=1
      uniforms.warmth.value=0
      dir.set(.42,.87,-.25).normalize()
      return
    }
    const phase=(time-3)*2*PI/50
    const theta=phase-.38
    const altitude=.16+.47*sin(phase)
    dir.set(sin(theta)*cos(altitude),sin(altitude),-cos(theta)*cos(altitude))
    const daylight=T.MathUtils.smoothstep(dir.y,-.147,.288)
    const warm=T.MathUtils.smoothstep(dir.y,-.15,.10)*(1-T.MathUtils.smoothstep(dir.y,.18,.52))
    uniforms.lightLevel.value=daylight
    uniforms.warmth.value=warm
    const scene=group.parent
    scene.fog.color.copy(midnight).lerp(haze,daylight).lerp(twilight,warm)
    scene.environmentIntensity=.3+daylight*.41
    scene.environmentRotation.y=theta
    hemisphere.color.copy(ambientNight).lerp(ambientDay,daylight)
    hemisphere.intensity=.68+.34*daylight
    sun.color.copy(moon).lerp(midday,daylight).lerp(dawn,warm)
    sun.intensity=.83+1.51*daylight
    // Only static geometry casts into this map. Avoid a costly shadow pass
    // per frame while keeping the cast direction in step with the light.
    sun.position.copy(dir)
    sun.position.y=Math.max(.33,Math.abs(dir.y))
    sun.position.normalize().multiplyScalar(415).add(center)
    if(Math.abs(time-last)>.32){
      last=time
      sun.shadow.needsUpdate=true
    }
  }
}

// Lens drops are a single point draw after the scene. Each bead has a dark
// lower lip, a highlight and its own life cycle. Keep the central view clear.
export function visorRain(group,low,random){
  const count=low?42:104,geo=new T.BufferGeometry(),seeds=[]
  for(let i=0;i<count;i++)seeds.push(random(),random(),random())
  geo.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{clock:{value:0},velocity:{value:0},scale:{value:1}},
    vertexShader:`
      uniform float clock,velocity,scale;
      varying float fade,stretch,drift;
      void main(){
        float t=clock*(.21+position.z*.39)+position.x*7.;
        float age=fract(t);
        float seed=fract(sin(dot(position.xy,vec2(27.109,66.289))+floor(t))*821.22);
        vec2 p=vec2(seed,position.y)*2.-1.;
        p.y-=age*age*.19;
        p+=p*age*velocity*.47;
        gl_Position=vec4(p,0.,1.);
        fade=smoothstep(.25,.74,length(p))*smoothstep(0.,.10,age)*(1.-smoothstep(.61,1.,age));
        stretch=.76+velocity*.47+age*.39;
        drift=p.x*.26*velocity;
        gl_PointSize=max(3.,scale*(.005+.022*position.z*position.z)*stretch);
      }`,
    fragmentShader:`
      varying float fade,stretch,drift;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        p.x=(p.x+p.y*drift)*stretch;
        float r=length(p);
        float edge=smoothstep(.64,.87,r);
        float spec=1.-smoothstep(.08,.33,length(p-vec2(-.19,-.47)));
        float lip=smoothstep(.16,.87,p.y)*smoothstep(.24,.78,r);
        vec3 tint=mix(vec3(.025,.045,.087),vec3(1.),min(1.,lip+spec));
        float opacity=(.095+.23*edge+.47*spec+lip*.36)*(1.-smoothstep(.79,1.,r));
        gl_FragColor=vec4(tint,opacity*fade);
      }`
  })
  const lens=new T.Points(geo,mat)
  lens.frustumCulled=false;lens.renderOrder=100;lens.visible=false
  group.add(lens)
  return (time,speed,height)=>{
    lens.visible=height>0
    mat.uniforms.clock.value=time
    mat.uniforms.velocity.value=Math.min(1,Math.abs(speed)/50)
    mat.uniforms.scale.value=height
  }
}
