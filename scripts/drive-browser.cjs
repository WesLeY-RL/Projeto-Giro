const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url')
require('./build-drive.cjs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium'})
 try{
 for(const cloud of [false,true]){
 const page=await browser.newPage({viewport:{width:390,height:850}})
 page.setDefaultTimeout(5000)
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 let raw=JSON.stringify({schema:1,revision:0,data:null})
 await page.exposeFunction('getRaw',()=>raw)
 await page.exposeFunction('saveRaw',s=>{raw=s})
 await page.addInitScript(flag=>{
 if(flag){
 window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(){return {async driveState(action,v,body,id){
 const obj=JSON.parse(await window.getRaw())
 if(action==='read')return ok({version:String(obj.revision),raw:JSON.stringify(obj)})
 if(v!==String(obj.revision))return ok({conflict:true})
 await window.saveRaw(JSON.stringify({schema:1,revision:obj.revision+1,data:JSON.parse(body),request:id}))
 ok({version:String(obj.revision+1)})
 }}}}}}}}
 }else window.showOpenFilePicker=async()=>[{requestPermission:async()=>'granted',getFile:async()=>new Blob([await window.getRaw()]),createWritable:async()=>({write:async s=>window.saveRaw(s),close:async()=>{},abort:async()=>{}})}]
 },cloud)
 const open=async()=>{await page.goto(pathToFileURL(path.resolve('drive/dist/Index.html')).href);if(!cloud)await page.getByText('Abrir meu arquivo').click();await page.getByRole('button',{name:'Registrar venda',exact:true}).waitFor()}
 const sell=async()=>{await page.getByRole('button',{name:'Registrar venda',exact:true}).click();await page.locator('dialog [name=value]').fill('22,90');await page.getByText('Salvar venda',{exact:true}).click()}
 page.on('dialog',d=>d.accept())
 await open();await sell();await page.waitForFunction(()=>!dirty&&!saving)
 assert.equal(JSON.parse(raw).data.sales[0].value,2290)
 await page.goto('about:blank');await open();assert.equal(await page.evaluate(()=>db.sales.length),1)
 const other=JSON.parse(raw);other.revision++;raw=JSON.stringify(other)
 await sell();await page.getByText(/Outra versão encontrada/).waitFor()
 assert.equal(JSON.parse(raw).data.sales.length,1)
 assert.deepEqual(errors,[]);await page.close()
 console.log('Gravação, reabertura e conflito com adaptador simulado',cloud?'Apps Script':'arquivo')
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
