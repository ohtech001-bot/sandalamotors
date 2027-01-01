import {readFileSync,writeFileSync,readdirSync,cpSync} from 'node:fs'
import {buildOffline} from './tools/offline.mjs'

// The hosted build keeps its images, fonts and sound cacheable. For offline
// play, inline only the local imports referenced by the generated entry point.
const mime={json:'application/json',hdr:'image/vnd.radiance',glb:'model/gltf-binary',jpg:'image/jpeg',webp:'image/webp',pack:'application/octet-stream',png:'image/png',wav:'audio/wav',mp3:'audio/mpeg',webm:'video/webm',woff:'font/woff',woff2:'font/woff2'}
function portable(){
 const files=readdirSync('dist/assets')
 const read=path=>readFileSync('dist/'+path,'utf8')
 let html=read('index.html')
   .replace('<html ','<html data-portable ')
   .replace(/<script[^>]*src="([^"]+)"[^>]*><\/script>/,(_,src)=>'<script type="module">'+read(src).replaceAll('</script>','<\\/script>')+'</script>')
   .replace(/<link[^>]*href="([^"]+\.css)"[^>]*>/,(_,src)=>'<style>'+read(src)+'</style>')
 for(const file of files){
   const type=mime[file.split('.').pop()]
   if(!type)continue
   const encoded='data:'+type+';base64,'+readFileSync('dist/assets/'+file).toString('base64')
   html=html.replaceAll('./assets/'+file,encoded).replaceAll('./'+file,encoded).replaceAll(file,encoded)
 }
 writeFileSync('Sandala.html',html)
 cpSync('assets/map','dist/credits/map',{recursive:true})
 cpSync('tools/geodata/sandala.geojson','dist/credits/map/sandala.geojson')
 cpSync('tools/geodata/stops.md','dist/credits/map/stops.md')
 for(const file of ['stops.json','commerce.json','routes.json','shopfronts.json'])cpSync('assets/geodata/'+file,'dist/credits/map/'+file)
 cpSync('assets/streets/README.md','dist/credits/streets.md')
 cpSync('assets/masonry/README.md','dist/credits/masonry.md')
 cpSync('assets/adhan/README.md','dist/credits/adhan.md')
 for(const file of readdirSync('assets/geodata'))if(/\.(md|txt)$/.test(file)||file==='report.json')cpSync('assets/geodata/'+file,'dist/credits/geodata/'+file)
 cpSync('assets/bikes/README.md','dist/credits/bikes.md')
 cpSync('assets/studio/README.md','dist/credits/studio.md')
 for(const font of ['cairo','barlow-condensed']){
   cpSync('node_modules/@fontsource/'+font+'/LICENSE','dist/credits/'+font+'-license.txt')
 }
 cpSync('node_modules/three/LICENSE','dist/credits/three-license.txt')
 cpSync('node_modules/lucide/LICENSE','dist/credits/lucide-license.txt')
}
export default {
 base:'./',
 build:{assetsInlineLimit:0},
 plugins:[{
   name:'game-safe-areas',enforce:'pre',
   transform(css,id){
     if(!id.endsWith('.css')||!css.includes('env(safe-area-inset-'))return
     // The installed iPhone game reads the rotated outer safe areas. All
     // other views keep their browser-provided insets, including file://.
     return css.replace(/env\(safe-area-inset-(top|right|bottom|left)\)/g,
       (env,side)=>`var(--game-safe-${side},${env})`)
   }
 },{name:'portable',apply:'build',writeBundle(){portable();buildOffline()}}]
}
