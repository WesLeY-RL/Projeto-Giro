const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium'})
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}})
 const errors=[],calls=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('https://fixture.supabase.co/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname
  calls.push(path)
  return route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},json:{}})
 })
 page.setDefaultTimeout(4000)
 await page.goto('http://127.0.0.1:8080/')
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 await click('Criar conta')
 assert.equal(await page.locator('[name=password]').getAttribute('minlength'),'12')
 await click('Voltar')
 await click('Recuperar senha')
 await page.getByText('Informe um e-mail válido.').waitFor()
 assert.equal(calls.length,0)
 await page.locator('[name=email]').fill('teste@example.invalid')
 await click('Recuperar senha')
 await page.getByText(/Se o endereço estiver habilitado/).waitFor()
 assert(calls.includes('/auth/v1/recover'))
 await click('Reenviar confirmação')
 await page.getByText(/Se o endereço estiver habilitado/).waitFor()
 assert(calls.includes('/auth/v1/resend'))
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 assert.deepEqual(errors,[])
 console.log('Portal • cadastro e recuperação sem envio real')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
