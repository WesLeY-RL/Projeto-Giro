const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
process.chdir(__dirname+'/..')
let raw,props={},writes=0,lock=false
const s={
 LockService:{getScriptLock:()=>({waitLock(){assert(!lock);lock=true},releaseLock(){lock=false}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})},
 Drive:{Files:{create(m,b){if(b)raw=b.text;return {id:m.name}},update(m,id,b){assert(lock);raw=b.text;writes++}}},
 Utilities:{getUuid:require('crypto').randomUUID,newBlob:text=>({text,getBytes:()=>Buffer.from(text)})},
 ScriptApp:{getOAuthToken:()=>''},UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>raw})}
}
vm.runInNewContext(fs.readFileSync('privado/Code.gs','utf8'),s)
const run=s.caixa
assert.equal(run('consultar').turno,null)
const turno=run('abrir',{abertura:5000}).turno.id
const p={turno,id:'abc',itens:[{nome:'Combo',preco:2500,quantidade:2}],dinheiro:1000,pix:2000,cartao:2000,fiado:0}
assert.equal(run('vender',p).turno.esperado,6000)
assert.equal(run('vender',p).turno.pedidos.length,1)
for(let x of [{pix:0},{pix:0,fiado:2000,id:'b'},{turno:'outro'},{dinheiro:0,pix:3000}])assert.throws(()=>run('vender',{...p,...x}))
assert.equal(writes,2)
run('fechar',{turno,contagem:5900})
assert.equal(JSON.parse(raw).historico[0].diferenca,-100)
assert.equal(run('consultar').turno,null)
assert.throws(()=>run('vender',p))
assert(!lock)
console.log('OK • Drive simulado, pagamentos, duplicidade, validações, histórico e fechamento')
