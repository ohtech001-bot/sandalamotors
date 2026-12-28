import * as T from 'three'

// A local tangent plane follows the road rather than the suspended chassis.
// The reflected frustum's near plane clips geometry below the wet surface.
export function mirrorCamera(camera,copy,plane){
 camera.updateMatrixWorld()
 const target=camera.getWorldDirection(new T.Vector3()).reflect(plane.normal)
 copy.position.copy(camera.position).addScaledVector(plane.normal,-2*plane.distanceToPoint(camera.position))
 copy.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(plane.normal)
 copy.lookAt(target.add(copy.position))
 copy.updateMatrixWorld()
 copy.near=camera.near;copy.far=camera.far
 const mat=copy.projectionMatrix.copy(camera.projectionMatrix)
 const e=mat.elements
 const clip=plane.clone().applyMatrix4(copy.matrixWorldInverse)
 const c=new T.Vector4(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant)
 const farCorner=new T.Vector4((Math.sign(c.x)+e[8])/e[0],(Math.sign(c.y)+e[9])/e[5],-1,(1+e[10])/e[14])
 c.multiplyScalar(2/c.dot(farCorner))
 e[2]=c.x;e[6]=c.y;e[10]=c.z+1;e[14]=c.w
 copy.projectionMatrixInverse.copy(mat).invert()
}

export function wetMirror(){
 const virtual=new T.PerspectiveCamera(),plane=new T.Plane()
 const project=new T.Matrix4()
 const uniforms={wetProject:{value:project},wetImage:{value:null},wetWeight:{value:0},wetPlane:{value:new T.Vector4()}}
 let buffer,age=0
 // Project in world space so the last captured image remains stable between
 // updates. Distance and slope gates reject invalid samples on steep roads.
 function shade(shader,amount){
   Object.assign(shader.uniforms,uniforms)
   shader.fragmentShader=`
     uniform mat4 wetProject;
     uniform vec4 wetPlane;
     uniform sampler2D wetImage;
     uniform float wetWeight;
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float film=(${amount})*wetWeight;
    if(film>.001 && dot(vViewPosition,vViewPosition)<3600.){
      vec3 ground=cameraPosition-vViewPosition*mat3(viewMatrix);
      float error=dot(wetPlane,vec4(ground,1.));
      vec4 clip=wetProject*vec4(ground-wetPlane.xyz*error,1.);
      vec2 site=clip.xy/max(clip.w,.001)*.5+.5;
      vec2 border=min(site,1.-site);
      float visible=smoothstep(.0,.053,min(border.x,border.y))
        *(1.-smoothstep(.055,.54,abs(error)))*(1.-smoothstep(22.,58.,length(vViewPosition)));
      vec3 slope=normal-mat3(viewMatrix)*wetPlane.xyz;
      vec2 ripple=clamp(slope.xy,vec2(-.27),vec2(.27))*vec2(.023,.077);
      vec3 reflected=textureLod(wetImage,site+ripple,clamp(roughnessFactor*4.5,.52,2.3)).rgb;
      float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.),3.);
      outgoingLight=mix(outgoingLight,reflected,film*visible*(.27+.55*fresnel));
    }
    #include <opaque_fragment>`)
 }
 function capture(renderer,scene,camera,point,normal,objects,quality,dt){
   if(!quality){
     uniforms.wetWeight.value=0
     return false
   }
   age+=dt
   const width=[0,256,448,640][quality]
   if(!buffer||width!==buffer.width){
     buffer?.dispose()
     buffer=new T.WebGLRenderTarget(width,Math.round(width*.5625),{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
     uniforms.wetImage.value=buffer.texture
     age=1
   }
   if(age<1/[1,18,30,48][quality]&&uniforms.wetWeight.value)return false
   age=0
   plane.setFromNormalAndCoplanarPoint(normal,point)
   if(plane.distanceToPoint(camera.position)<.07){uniforms.wetWeight.value=0;return false}
   mirrorCamera(camera,virtual,plane)
   project.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse)
   uniforms.wetPlane.value.set(normal.x,normal.y,normal.z,plane.constant)
   const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate
   const visible=objects.filter(o=>o.visible)
   try{
     for(const item of visible)item.visible=false
     renderer.shadowMap.autoUpdate=false
     renderer.setRenderTarget(buffer)
     renderer.render(scene,virtual)
     uniforms.wetWeight.value=1
   }finally{
     renderer.setRenderTarget(old)
     renderer.shadowMap.autoUpdate=shadow
     for(const item of visible)item.visible=true
   }
   return true
 }
 return {shade,capture,dispose(){buffer?.dispose();buffer=null;uniforms.wetImage.value=null;uniforms.wetWeight.value=0}}
}
