import {readFileSync,writeFileSync} from 'node:fs'
export default {
 base:'./',
 build:{assetsInlineLimit:4000000},
 plugins:[{name:'portable',apply:'build',closeBundle(){
 const html=readFileSync('dist/index.html','utf8')
 .replace(/<script[^>]*src="([^"]+)"[^>]*><\/script>/,(_,src)=>'<script type="module">'+readFileSync('dist/'+src,'utf8').replaceAll('</script>','<\\/script>')+'</script>')
 .replace(/<link[^>]*href="([^"]+\.css)"[^>]*>/,(_,src)=>'<style>'+readFileSync('dist/'+src,'utf8')+'</style>')
 writeFileSync('Sandala.html',html)
 }}]
}
