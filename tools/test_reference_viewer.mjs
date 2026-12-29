// Run after generating the dashboard and the local V9 comparison.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome'})
const dir=resolve('.local-tools')
try{
 const page=await browser.newPage({viewport:{width:1300,height:770},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(dir+'/v9-geography/index.html').href)
 assert.equal(await page.locator('#list button').count(),942)
 await page.selectOption('#filter','video')
 assert.equal(await page.locator('#list button').count(),41)
 await page.fill('#search','03:25')
 assert.equal(await page.locator('#list button').count(),1)
 assert.ok((await page.locator('#title').textContent()).includes('w678236166'))
 await page.setInputFiles('#file',{name:'synthetic.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(
   '<gpx version="1.1"><trk><trkseg><trkpt lat="32.52312" lon="35.32377"/><trkpt lat="32.52313" lon="35.32379"/></trkseg></trk></gpx>')})
 await page.locator('#map polyline').first().waitFor({state:'attached'})
 await page.click('#reset')
 await page.selectOption('#filter','video')
 await page.screenshot({path:dir+'/v9-geography/review.jpg',quality:90})
 await page.goto(pathToFileURL(dir+'/Sandala-Life-V9.html').href)
 await page.click('[data-view=cafe]')
 await page.selectOption('#device','phone')
 await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
 await page.setInputFiles('#file',dir+'/v8-after/mobile-emulation-cafe.png')
 await page.waitForFunction(()=>document.getElementById('before').src.startsWith('blob:'))
 await page.click('#discard')
 await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
 await page.screenshot({path:dir+'/v9-comparison.jpg',quality:88})
 assert.deepEqual(errors,[])
 console.log('Local dashboard, video search, GPX, and comparison passed')
}finally{await browser.close()}
