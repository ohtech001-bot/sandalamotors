import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Shared GPU helpers for the cinematic layer. Everything here is generated in
// shaders at load time, so the portable single-file build needs no downloads.
const vertex='varying vec2 uvs;void main(){uvs=uv;gl_Position=vec4(position.xy,0.,1.);}'
export function pass(fragmentShader,uniforms={},options={}){
 return new T.ShaderMaterial({vertexShader:vertex,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped:false,...options})
}
const quad=new FullScreenQuad()
export function draw(renderer,material,target=null,layer=0){
 quad.material=material
 renderer.setRenderTarget(target,layer)
 quad.render(renderer)
}
// Ask for every program at once. The browser links them side by side, while
// drawing them one after another would wait for each in turn.
export function warm(renderer,materials,screen=false){
 const old=renderer.getRenderTarget(),scene=new T.Scene(),shape=new T.BufferGeometry(),hint=screen?null:target(1,1)
 shape.setAttribute('position',new T.Float32BufferAttribute([-1,3,0,-1,-1,0,3,-1,0],3));shape.setAttribute('uv',new T.Float32BufferAttribute([0,2,0,0,2,0],2))
 for(const m of materials)scene.add(new T.Mesh(shape,m))
 renderer.setRenderTarget(hint);renderer.compile(scene,new T.OrthographicCamera(-1,1,1,-1,0,1));renderer.setRenderTarget(old)
 hint?.dispose()
}
export function target(w,h,options={}){
 return new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,...options})
}

// Periodic gradient and cellular noise. The integer period keeps every
// generated texture seamless at any repeat.
export const noise=`
 float hash1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 vec2 hash2(vec2 p){return vec2(hash1(p),hash1(p+71.7));}
 vec3 hash3(vec2 p){return vec3(hash1(p),hash1(p+71.7),hash1(p+153.1));}
 float value(vec2 p,float n){
   vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
   float a=hash1(mod(i,n)),b=hash1(mod(i+vec2(1,0),n)),c=hash1(mod(i+vec2(0,1),n)),d=hash1(mod(i+1.,n));
   return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
 }
 float fbm(vec2 p,float n){
   float s=0.,a=.5;
   for(int i=0;i<6;i++){s+=a*value(p,n);p=p*2.+vec2(17.,31.);n*=2.;a*=.5;}
   return s;
 }
 // x: distance to the nearest cell wall, yz: cell id
 vec3 cellular(vec2 p,float n,float loose){
   vec2 i=floor(p),f=fract(p),best=vec2(0.),id=vec2(0.);float d=9.;
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
     vec2 g=vec2(x,y),o=.5+(hash2(mod(i+g,n))-.5)*loose,r=g+o-f;
     float q=dot(r,r);if(q<d){d=q;best=r;id=mod(i+g,n);}
   }
   float e=9.;
   for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
     vec2 g=vec2(x,y),o=.5+(hash2(mod(i+g,n))-.5)*loose,r=g+o-f,v=r-best;
     if(dot(v,v)>.0001)e=min(e,dot(.5*(best+r),normalize(v)));
   }
   return vec3(e,id);
 }
`
// Equirectangular sky lookup with most of its rows near the horizon.
export const skyLookup=`
 vec3 skyAt(sampler2D lut,vec3 d){
   return texture2D(lut,vec2(atan(d.z,d.x)*.15915494+.5,.5+.5*sign(d.y)*sqrt(abs(d.y)))).rgb;
 }
`
