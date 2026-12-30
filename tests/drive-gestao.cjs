const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto')
process.chdir(__dirname+'/..')
require('../scripts/build-drive.cjs')
let raw='',version=1,shared=false,props={},locked=false
const files={
 create(m,b){if(b)raw=b.text;return {id:b?'doc':'dir'}},
 list(){return {files:[]}},
 get(id){return {ownedByMe:true,shared,version:String(version),parents:['dir'],size:raw.length,permissions:[{role:'owner'}],mimeType:id==='dir'?'application/vnd.google-apps.folder':'application/json'}},
 update(m,id,b){assert(locked);raw=b.text;return {version:String(++version)}}
}
const ctx={LockService:{getScriptLock:()=>({waitLock(){assert(!locked);locked=true},releaseLock(){locked=false}})},Drive:{Files:files},Utilities:{newBlob:text=>({text,getBytes:()=>Buffer.from(text)})},ScriptApp:{getOAuthToken:()=>''},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})},UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>raw})}}
vm.runInNewContext(fs.readFileSync('drive/Code.gs','utf8'),ctx)
const run=ctx.driveState
assert.equal(run('read',null).version,'1')
const data={role:0,plan:1,orders:[],accounts:[],products:[],sales:[{value:50}]},request=randomUUID()
assert.equal(run('write','1',JSON.stringify(data),request).version,'2')
assert.equal(run('write','1',JSON.stringify(data),request).version,'2')
assert(run('write','1',JSON.stringify(data),randomUUID()).conflict)
assert(run('read','2').same)
assert.deepEqual(JSON.parse(run('read',null).raw).data,data)
assert.throws(()=>run('write','2','{}',randomUUID()))
shared=true;assert.throws(()=>run('read',null));assert(!locked)
assert.equal(require('../drive/appsscript.json').webapp.access,'MYSELF')
const html=fs.readFileSync('drive/dist/Index.html','utf8')
assert(!/supabase|sessionStorage|localStorage|serviceWorker/i.test(html))
const controls={},el=id=>controls[id]??={style:{setProperty(){}},matches:()=>false}
const box={document:{body:el('body'),getElementById:el,querySelector:el},window:{addEventListener(){}},Blob,matchMedia:()=>({matches:false}),setInterval(){},setTimeout(){},clearTimeout(){},assert,console,crypto:require('crypto').webcrypto,TextEncoder}
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+`
db=blank();loaded=true;baseline=JSON.stringify(db);render();assert(!dirty);assert.equal(db.sales.length,0);assert(root.innerHTML.includes('Registrar venda'));assert(!settings().includes('Restaurar exemplos'));
`,box)
console.log('OK • gestão privada, acesso, trava, conflito, repetição e painel inicial sem dados')
