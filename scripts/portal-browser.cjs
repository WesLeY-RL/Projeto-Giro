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
 // Usuário e APIs sintéticos, sem credenciais de terceiros ou projeto remoto.
 const account=await browser.newPage({viewport:{width:390,height:844}})
 account.setDefaultTimeout(5500)
 account.on('pageerror',e=>errors.push(e.message))
 const uid='70000000-0000-4000-8000-000000000000',cid='70000000-0000-4000-8000-000000000001'
 const user={id:uid,email:'fixture@example.invalid',email_confirmed_at:new Date().toISOString(),role:'authenticated',aud:'authenticated',factors:[]}
 const exp=Math.floor(Date.now()/1000)+3600
 const enc=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url')
 const jwt=[enc({alg:'HS256',typ:'JWT'}),enc({sub:uid,aal:'aal1',role:'authenticated',exp}),enc('test')].join('.')
 await account.addInitScript(session=>sessionStorage.setItem('gz-hml',JSON.stringify(session)),{user,expires_at:exp,expires_in:3600,access_token:jwt,token_type:'bearer',refresh_token:'fixture'})
 let role='sales',hasSale=false,productsRead=0
 await account.route('https://fixture.supabase.co/**',route=>{
  const path=new URL(route.request().url()).pathname
  let json=[]
  if(path==='/auth/v1/user')json=user
  if(path.endsWith('/gz_companies'))json=[{id:cid,name:'Teste'}]
  if(path.endsWith('/gz_memberships'))json={role}
  if(path.endsWith('/gz_products'))productsRead++
  if(path.endsWith('/gz_quick_sale')){hasSale=true;json='70000000-0000-4000-8000-000000000030'}
  if(path.endsWith('/gz_sales')&&hasSale)json=[{total_cents:4200,sold_on:'2026-01-02',sale_count:1}]
  return route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},json})
 })
 await account.goto('http://127.0.0.1:8080/')
 const update=account.getByRole('button',{name:'Atualizar',exact:true})
 const draft=account.locator('form[data-op=quick] input[name=value]')
 await draft.fill('42')
 await update.click()
 await account.waitForFunction(()=>!document.body.textContent.includes('Conferindo dados…'))
 assert.equal(await draft.inputValue(),'42')
 assert(productsRead>=2)
 const before=productsRead
 account.on('dialog',d=>d.accept())
 await account.getByRole('button',{name:'Salvar venda',exact:true}).click()
 await account.getByText(/02\/01\/2026/).waitFor()
 assert.equal(productsRead,before)
 assert.equal(await draft.inputValue(),'')
 role='viewer'
 await update.click()
 await draft.waitFor({state:'detached'})
 assert.deepEqual(errors,[])
 console.log('Portal • refresh seletivo, rascunho, venda e alteração de acesso')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
