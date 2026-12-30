// node testes/vendas.cjs com Playwright e Chromium. Somente dados locais.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium'})
 try{
 for(const width of [1280,375]){
 const page=await browser.newPage({viewport:{width,height:820}})
 page.setDefaultTimeout(3500)
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.route(/^https?:/,r=>r.abort())
 await page.goto(pathToFileURL(path.resolve('docs/drive.html')).href)
 const run=f=>page.evaluate(f),input=(k,v)=>page.locator('dialog [name="'+k+'"]:enabled').fill(v),select=(k,v)=>page.locator('dialog [name="'+k+'"]:enabled').selectOption(String(v)),submit=async()=>{
  await page.locator('dialog form button.primary').last().click()
  assert.equal(await run(()=>modal.open?modal.querySelector('#err')?.textContent||'Modal aberta':''),'')
 }
 await run(()=>{db=blank();db.plan=0;db.shift={id:'old'};loaded=true;baseline=JSON.stringify(db);$('gate').hidden=true;$('driveBar').hidden=false;rpc=async()=>({version:'1'});go(1)})
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 assert(!/Pedido atual|Fechar caixa|Abrir caixa|Gaveta|Catálogo/.test(await page.locator('main').innerText()))
 await click('Cadastrar produto');await input('name','Bolo');await input('price','15');await input('cost','5');await input('stock','10');await submit()
 await click('Registrar venda');await select('productId',0);await input('units','2')
 assert.equal(await page.locator('dialog [name=value]').inputValue(),'30,00')
 await input('day',await run(()=>today(-1)));await submit()
 assert.deepEqual(await run(()=>[db.products[0].stock,db.sales[0].value,db.sales[0].cost,db.shift.id]),[8,3000,1000,'old'])
 page.on('dialog',d=>d.accept())
 await click('Corrigir');await input('units','3');await submit()
 assert.equal(await run(()=>db.products[0].stock),7)
 await click('Estornar');assert.equal(await run(()=>db.products[0].stock),10)
 await click('Registrar venda');await input('value','20');await submit()
 assert.deepEqual(await run(()=>[db.products[0].stock,sales().length]),[10,1])
 assert.deepEqual(errors,[]);console.log('OK',width);await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
