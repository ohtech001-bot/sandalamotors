import * as T from 'three'
import street from './assets/masonry/street.jpg'

// A view-dependent shop bay. Cast into a shallow box in local metres,
// keeping the atlas on the rear wall and the reflections on the glass.
// One shared material for all shops, no extra scene or camera passes.
export function shopGlass(atlas,power){
 const probe=new T.TextureLoader().load(street)
 probe.colorSpace=T.SRGBColorSpace
 probe.wrapS=T.RepeatWrapping
 const pane=new T.MeshStandardMaterial({map:atlas,metalness:.18,roughness:.23,envMapIntensity:.51})
 pane.addEventListener('dispose',()=>probe.dispose())
 pane.customProgramCacheKey=()=>'shop-bay-v2'
 pane.onBeforeCompile=shader=>{
   shader.uniforms.districtReflection={value:probe}
   shader.uniforms.afterDark=power
   shader.vertexShader=`
     attribute vec3 baySize;
     varying vec3 displaySize;
     varying vec3 glassPoint;
     varying vec3 localEye;
   `+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     displaySize=baySize;
     glassPoint=position-vec3(0.,2.495-.5*baySize.y,position.z);
     localEye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-position;
   `)
   shader.fragmentShader=`
     uniform sampler2D districtReflection;
     uniform float afterDark;
     varying vec3 displaySize;
     varying vec3 glassPoint;
     varying vec3 localEye;
   `+shader.fragmentShader.replace('#include <map_fragment>',`
     vec3 dir=-normalize(localEye);
     vec2 radius=.5*displaySize.xy;
     vec2 remaining=radius-sign(dir.xy)*glassPoint.xy;
     vec2 dist=remaining/max(abs(dir.xy),vec2(.0001));
     float rear=1.17/max(.0001,-dir.z);
     float hit=min(min(dist.x,dist.y),rear);
     vec3 wall=glassPoint+hit*dir;
     vec2 sampleAt=clamp(wall.xy/displaySize.xy+.5,vec2(.002),vec2(.998));
     vec2 offset=(sampleAt-(glassPoint.xy/displaySize.xy+.5))*vec2(1018.,250.)/2048.;
     vec3 shop=texture2D(map,vMapUv+offset).rgb;
     if(hit<rear){
       // Jambs, ceiling and floor are separate planes. Tile joints and
       // ceiling track lights follow the depth instead of the window.
       bool side=dist.x<dist.y;
       vec2 track=vec2(side?wall.y:wall.x,wall.z);
       float grain=fract(track.x*8.);
       float strip=smoothstep(0.,.1,grain)*smoothstep(.0,.12,1.-grain);
       vec2 seam=abs(fract(track/.52)-.5);
       float grout=smoothstep(.462,.5,max(seam.x,seam.y));
       vec3 tile=vec3(.18,.136,.106)*(1.-.49*grout);
       vec3 oak=mix(vec3(.086,.128,.14),vec3(.114,.058,.028),displaySize.z)*(.31+.56*strip);
       shop=wall.y<0.&&!side?tile:oak;
       if(!side&&wall.y>0.)shop+=vec3(1.,.81,.53)*(1.-smoothstep(.0,.035,abs(wall.z+.62)));
       shop*=.45+.54*smoothstep(0.,.5,-wall.z);
     }
     // Glass facing the viewer transmits more light than grazing angles.
     float fresnel=pow(1.-clamp(-dir.z,0.,1.),3.);
     vec3 viewRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normalize(vNormal)),viewMatrix);
     vec3 road=texture2D(districtReflection,equirectUv(viewRay),.55).rgb;
     vec3 glare=road*vec3(.65,.81,.94)*(.41+1.3*fresnel)*(1.-.93*afterDark)*displaySize.z;
     shop*=1.-.68*fresnel;
     diffuseColor.rgb=shop*.09;
   `)
   .replace('#include <emissivemap_fragment>',`
     totalEmissiveRadiance+=shop*mix(vec3(.78,.75,.73),vec3(1.53,1.22,.89),afterDark)+glare;
   `)
 }
 return pane
}
