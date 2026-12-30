// node testes/despesas.cjs com Playwright e Chromium. Somente dados locais.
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
 await run(()=>{db=blank();loaded=true;baseline=JSON.stringify(db);$('gate').hidden=true;$('driveBar').hidden=false;rpc=async()=>({version:String(++revision)});go(2);account(0)})
 await input('name','Aluguel');await input('value','420,75')
 assert.equal(await run(()=>document.querySelector('#gzExpense [name=kind]').value),'1')
 const past=await run(()=>today(-3));await input('day',past);await submit()
 assert.deepEqual(await run(()=>[stats().fixed,stats().expense,db.accounts[0].payments[0].day,available(),!!db.shift]),[42075,42075,past,-42075,false])
 const old=await run(()=>db.accounts[0])
 await run(()=>account(0));await input('name','Carro');await select('mode',3);await input('value','10000');await input('down','1000');await input('count','10');await input('each','950');await input('paid','1')
 assert.equal(await run(()=>modal.scrollWidth<=modal.clientWidth+2),true)
 await submit()
 assert.deepEqual(await run(()=>[db.accounts.length,stats().expense,stats().profit,stats().interest,sum(debt(),x=>x.value)]),[12,237075,-47075,5000,855000])
 await run(()=>payAccount(2));await input('amount','75');await submit()
 const before=await run(()=>db.accounts.flatMap(x=>payments(x)))
 await run(()=>Gasto.adjust(2,0));await input('amount','500');await input('discount','20')
 page.on('dialog',d=>d.accept());await submit()
 assert.equal(await run(()=>sum(debt(),x=>x.value)),795500)
 await run(()=>Gasto.adjust(3,1));await input('count','8');await input('each','1000');await submit()
 assert.equal(await run(()=>sum(debt(),x=>x.value)),800000)
 assert.deepEqual(await run(()=>db.accounts.flatMap(x=>payments(x)).slice(1)),before)
 await run(()=>Gasto.adjust(0,2));await input('settlement','7600');await submit()
 assert.equal(await run(()=>debt().length),0)
 assert.deepEqual(await run(()=>db.accounts.at(-1)),old)
 await run(()=>account(0));await input('name','Energia');await select('mode',1);await select('estimate',1);await input('value','200');await input('count','3');await select('state',2);await input('partial','40');await submit()
 await run(()=>Gasto.edit(1));await input('value','222');await select('scope',2);await submit()
 assert.deepEqual(await run(()=>db.accounts.slice(0,3).map(x=>[x.value,applied(x)])),[[20000,4000],[22200,0],[22200,0]])
 await run(()=>cancelAccount(1));assert(await run(()=>db.accounts[1].cancel));await run(()=>Gasto.filter(9))
 assert.equal(await page.locator('#gzRows tbody tr').count(),1)
 await run(()=>Gasto.filter(0))
 const checks=await run(()=>{
  const f={name:'Material',value:'100',mode:'2',kind:'0',day:'2028-01-31',count:'3',cycle:'2',competence:today()}
  const a=Gasto.build(f).rows
  db.accounts=a
  const result=[a.map(x=>x.day),a.map(x=>x.value),stats().profit,stats().expense]
  for(const bad of [{down:'100'},{each:'30'},{count:'0'},{count:'601'},{value:'-1'},{day:'2027-02-29'},{paid:'2',day:today(1)}]){
   let rejected=false;try{Gasto.build({...f,...bad})}catch{rejected=true}if(!rejected)throw Error(JSON.stringify(bad))
  }
  db.accounts=Gasto.build({...f,mode:'1',count:36,cycle:6,interval:4}).rows
  Gasto.refresh();Gasto.move(1)
  result.push(document.querySelectorAll('#gzRows tbody tr').length,db.accounts[1].day)
  return result
 })
 assert.deepEqual(checks,[['2028-01-31','2028-02-29','2028-03-31'],[3334,3333,3333],-10000,0,15,'2028-02-04'])
 const ledger=await run(()=>{
  const old={name:'Aluguel',value:5000,day:today(),done:true,income:false}
  db.accounts=[old,{...old,name:'Estoque',stockPurchase:'item',value:700},{...old,name:'Transferência',kind:'transfer',value:9000},{...old,kind:'capital',income:true,value:3000},{...old,kind:'variable',day:today(5),value:1000,paidDay:today()},{...old,kind:'investment',value:2200}]
  const s=stats(),result=[s.fixed,s.expense,s.profit,s.inc,s.invested,available()]
  for(const [cycle,expected] of [[0,'2028-02-01'],[1,'2028-02-07'],[2,'2028-02-29'],[5,'2029-01-31']]){
   const rows=Gasto.build({name:'Internet',kind:1,value:30,mode:1,count:2,cycle,day:'2028-01-31'}).rows
   if(rows[1].day!==expected)throw Error('Frequência inválida')
  }
  const rows=Gasto.build({name:'Máquina',kind:3,value:1000,mode:3,count:2,cycle:2,day:today(),down:100,downDay:today(),downPaid:'on',interest:80,charges:20}).rows
  db.accounts=rows;recordPayment(rows[1],15000,today())
  const z=stats();result.push(z.profit,z.interest,z.expense,z.invested,z.paidInterest,project()===available()+sum(debt().filter(x=>x.day<=today(30)),x=>-x.value))
  return result
 })
 assert.deepEqual(ledger,[5000,8900,-5000,3000,2200,-5900,-5000,5000,25000,20000,5000,true])
 assert.deepEqual(errors,[]);console.log('OK',width);await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
