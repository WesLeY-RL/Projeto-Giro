const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const width of [390,1366]){
 const page=await browser.newPage({viewport:{width,height:850}})
 page.setDefaultTimeout(3500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('dialog',d=>d.accept())
 await page.goto(pathToFileURL(path.resolve(__dirname,'../docs/index.html')).href)
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const fill=(name,value)=>page.locator('dialog [name="'+name+'"]').fill(value)
 for(const i of [0,1,2,3,8,12]){
 await page.evaluate(i=>{db.plan=3;go(i)},i)
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 assert(overflow<=1,'Excesso horizontal '+width+'px módulo '+i+' por '+overflow+'px')
 }
 await page.evaluate(()=>{db.plan=0;go(0)})
 await click('Registrar venda');await fill('value','37,50');await click('Salvar venda')
 assert.equal(await page.evaluate(()=>db.sales[0].value),3750)
 assert.equal(await page.evaluate(()=>!!db.shift),false)
 await page.evaluate(()=>{db.plan=3;go(3)})
 await click('Registrar compra');await fill('qty','2');await fill('unit','3,50');await click('Confirmar compra')
 assert.equal(await page.evaluate(()=>db.stockLog[0].amount),700)
 await click('Conferir inventário');await fill('qty','77');await fill('note','Contagem');await click('Salvar contagem')
 await page.evaluate(()=>go(1));await click('Abrir caixa');await click('Iniciar turno')
 await page.evaluate(()=>{add(0,1);checkout()});await fill('p0','3');await fill('p2','4');await page.locator('dialog').getByRole('button',{name:'Registrar venda',exact:true}).click()
 assert.equal(await page.evaluate(()=>db.sales[0].change),200)
 assert.equal(await page.evaluate(()=>db.products[0].stock),76)
 assert.deepEqual(errors,[])
 console.log(width+'px • compra, inventário, abertura e venda com troco OK')
 await page.close()
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
