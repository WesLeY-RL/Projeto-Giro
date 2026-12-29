import {createClient} from '@supabase/supabase-js'
// Compartilhar só o verificador temporário do link entre abas. Sessões ficam na aba.
const storeFor=k=>k.endsWith('-code-verifier')?localStorage:sessionStorage
const storage={getItem:k=>storeFor(k).getItem(k),setItem:(k,v)=>storeFor(k).setItem(k,v),removeItem:k=>storeFor(k).removeItem(k)}
const api=createClient(window.GZ.url,window.GZ.key,{auth:{flowType:'pkce',storage,storageKey:'gz-hml'}})
const auth=api.auth, main=document.querySelector('main'), status=document.querySelector('#status')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const input=(name,label,type='text',attr='required')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" '+attr+'></label>'
const button=(id,text)=>'<button type="button" data-op="'+id+'">'+text+'</button>'
const form=(op,body,save)=>'<form data-op="'+op+'">'+body+'<button type="submit">'+save+'</button></form>'
const card=(title,body)=>'<section><h2>'+esc(title)+'</h2>'+body+'</section>'
const select=(key,title,list)=>'<label>'+title+'<select name="'+key+'" required>'+list.map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('')+'</select></label>'
const cash=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const amount=(k,t,min=0)=>input(k,t,'number','required min="'+min+'" max="10000000" step=".01"')
const password=input('password','Senha','password','required minlength="12" autocomplete="new-password"')
const callback=location.origin+location.pathname
let company='',factor='',recovering=false,busy=false
const take=async request=>{const {data,error}=await request;if(error)throw error;return data}
const rpc=(name,args)=>take(api.rpc('gz_'+name,args))
const code=input('code','Código do aplicativo autenticador','text','required pattern="[0-9]{6}" inputmode="numeric" autocomplete="one-time-code"')
const kinds=[['access','Acesso'],['correction','Correção'],['export','Exportação'],['deletion','Exclusão'],['anonymization','Anonimização'],['blocking','Bloqueio'],['objection','Oposição'],['portability','Portabilidade'],['support','Suporte']]
function login(){
 main.innerHTML=card('Entrar no GiroZelo',form('login',input('email','E-mail','email')+input('password','Senha','password','autocomplete="current-password"'),'Entrar')+button('google','Entrar com Google')+button('register','Criar conta')+button('reset','Recuperar senha')+button('resend','Reenviar confirmação')+'<p><small>Use apenas dados de teste. A conta do Google não dá acesso ao Drive.</small></p>')
}
// Um único ciclo de revalidação para a tela autenticada. Nenhum dado de
// negócio é gravado em cache persistente ou compartilhado entre contas.
const impacts={
 quick:['sales','finance'],sale:['sales','products','finance'],product:['products'],
 finance:['finance'],settlement:['finance'],request:['requests'],analytics:['events'],marketing:['events'],
 redeem:['benefits','campaigns'],campaign:['campaigns'],toggle:['campaigns']
}
let generation=0,scope='',cache=new Map(),pending=null,lastFull=0,signalOwner=null,timer
const sync=document.createElement('div')
sync.style.cssText='width:min(94%,960px);margin:auto;display:flex;gap:12px;align-items:center;flex-wrap:wrap'
sync.innerHTML='<button type="button">Atualizar</button><small role="status"></small>'
const stamp=sync.querySelector('small')
function stopRead(){
 generation++
 signalOwner?.abort()
 signalOwner=null
 pending=null
 clearTimeout(timer)
}
function resetScope(){
 stopRead()
 cache.clear();scope='';lastFull=0;sync.remove();stamp.textContent=''
}
function summary(){
 return 'Última conferência completa · '+new Date(lastFull).toLocaleString('pt-BR')
}
function notifyStale(){
 stamp.textContent='Dados possivelmente desatualizados. '+(lastFull?summary():'')+' Tente atualizar.'
}
function schedule(delay=90000){
 clearTimeout(timer)
 if(sync.isConnected&&!document.hidden&&navigator.onLine)timer=setTimeout(()=>refresh(),delay)
}
function refresh(manual=false){
 if(busy||pending||document.hidden||!sync.isConnected)return
 if(!navigator.onLine){notifyStale();return}
 if(!manual&&Date.now()-lastFull<15000){schedule(15000);return}
 const revision=generation
 stamp.textContent='Conferindo dados…'
 pending=render().catch(error=>{
  if(generation!==revision)return
  if(error.status===401||error.status===403){resetScope();login();status.textContent='Confira seu acesso e entre novamente.';return}
  notifyStale()
 }).finally(()=>{if(generation===revision){pending=null;schedule()}})
 return pending
}
sync.querySelector('button').onclick=()=>refresh(true)
window.addEventListener('offline',()=>{stopRead();notifyStale()})
window.addEventListener('online',()=>refresh(true))
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else refresh()})
window.addEventListener('focus',()=>refresh())
main.addEventListener('input',e=>{if(e.target.form)e.target.form.dataset.dirty='true'})
// Conserva os nós cuja saída não mudou. Uma venda em elaboração mantém sua
// chave idempotente, mesmo se o usuário perder a resposta ou reler o catálogo.
function patch(ui,op,same){
 const tpl=document.createElement('template')
 tpl.innerHTML=ui
 if(!same){main.replaceChildren(tpl.content);return}
 const key=node=>node.querySelector('h2')?.textContent
 const old=new Map([...main.children].map(el=>[key(el),el]))
 const focused=document.activeElement
 const x=scrollX,y=scrollY
 let pos=0
 for(const next of [...tpl.content.children]){
  const prior=old.get(key(next))
  let node=next
  if(prior){
   old.delete(key(next))
   for(const form of next.querySelectorAll('form[data-op]')){
    const id=form.dataset.op
    if(id===op||id==='toggle')continue
    const existing=prior.querySelector('form[data-op="'+id+'"]')
    if(!existing)continue
    // Preço, saldo ou associação alterada requer nova escolha antes da venda.
    for(const field of form.querySelectorAll('select')){
     const current=existing.elements.namedItem(field.name)
     if(!current||current.innerHTML===field.innerHTML)continue
     const value=current.value,was=current.selectedOptions[0]?.textContent
     current.replaceChildren(...field.options)
     current.value=value
     if(current.value!==value||(id==='sale'&&was!==current.selectedOptions[0]?.textContent&&existing.dataset.dirty)){
      current.prepend(new Option('Escolha novamente','',true,true))
      current.value=''
      status.textContent='Os dados mudaram. Confira a seleção antes de continuar.'
     }
    }
    if(id==='quick'&&!existing.dataset.dirty){
     const before=existing.elements.day,after=form.elements.day
     if(before.max!==after.max){before.max=after.max;before.value=after.value}
    }
    // Evita deslocar o formulário quando ele é todo o conteúdo do cartão.
    if(prior.children.length===2&&next.children.length===2&&existing.parentNode===prior&&form.parentNode===next){node=prior;break}
    form.replaceWith(existing)
   }
   if(node===next&&prior.isEqualNode(next)&&!prior.querySelector('form[data-op="'+op+'"]'))node=prior
   if(node!==prior)prior.replaceWith(node)
  }
  if(main.children[pos]!==node)main.insertBefore(node,main.children[pos]||null)
  pos++
 }
 for(const stale of old.values())stale.remove()
 if(focused?.isConnected&&document.activeElement!==focused)focused.focus({preventScroll:true})
 scrollTo(x,y)
}
async function render(op='refresh'){
 const version=generation
 const controller=new AbortController()
 signalOwner=controller
 const current=()=>version===generation

 const {session}=await take(auth.getSession())
 if(!current())return
 if(!session){resetScope();return login()}
 if(recovering){resetScope();main.innerHTML=card('Recuperar acesso',form('password',password,'Salvar senha e encerrar sessões')+button('logout','Sair'));return}
 const {user}=await take(auth.getUser())
 if(!user.email_confirmed_at)throw Object.assign(Error('unverified'),{status:403})
 const levels=await take(auth.mfa.getAuthenticatorAssuranceLevel())
 const verified=(await take(auth.mfa.listFactors())).totp
 if(!current())return
 if(levels.currentLevel!=='aal2'&&verified.length){
 resetScope()
 factor=verified[0].id
 main.innerHTML=card('Confirme o acesso',form('verify',code,'Verificar')+button('logout','Sair'));return
 }
 const companies=await take(api.from('gz_companies').select('id,name').order('name').abortSignal(controller.signal))
 if(!current())return
 const selected=companies.some(c=>c.id===company)?company:companies[0]?.id||''
 const query=(table,cols)=>api.from('gz_'+table).select(cols).eq('company_id',selected).abortSignal(controller.signal)
 const roles=selected?await take(query('memberships','role').eq('user_id',user.id).single()):null
 if(!current())return
 const nextScope=JSON.stringify([user.id,selected,roles?.role,levels.currentLevel])
 const same=scope===nextScope&&sync.isConnected
 const targeted=same&&impacts[op]
 const fresh=targeted?new Map(cache):new Map()
 if(targeted)for(const k of targeted)fresh.delete(k)
 const read=async(k,load)=>{
  if(!fresh.has(k))fresh.set(k,Promise.resolve().then(load))
  return fresh.get(k)
 }
 if(scope&&!same){
  cache.clear();scope='';main.innerHTML=card('Conferindo acesso',button('back','Tentar novamente')+button('logout','Sair'))
  status.textContent='Empresa ou permissão alterada. Conferindo seu acesso.'
 }
 const companyId=selected
 let ui=card('Minha conta','<p>'+esc(user.email)+'</p>'+(verified.length?'Verificação em duas etapas ativa':button('mfa','Ativar verificação em duas etapas'))+button('logout','Sair')+button('others','Encerrar outras sessões')+button('change','Alterar senha')+button('email','Alterar e-mail'))
 if(!companyId)ui+=card('Configurar empresa',form('company',input('name','Nome da empresa')+input('segment','Segmento')+select('plan','Plano de teste',['essencial','starter','gestao','business'].map(x=>[x,x])),'Criar empresa'))
 else{
 const [products,sales,requests,events]=await Promise.all([
  read('products',()=>take(query('products','id,name,price_cents,stock,kind').eq('active',true).order('name'))),
  read('sales',()=>take(query('sales','total_cents,created_at,sold_on,sale_count').order('created_at',{ascending:false}).limit(10))),
  read('requests',()=>take(query('requests','kind,status,response,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(10))),
  read('events',()=>take(query('consent_events','purpose,granted,created_at').eq('user_id',user.id).order('created_at',{ascending:false})))
 ])
 if(!current())return
 const can=roles.role
 if(['owner','manager','finance'].includes(can)){
 const accounts=await read('finance',()=>take(query('accounts','id,label,amount,fixed,kind,due,competence,gz_settlements(amount)').order('created_at',{ascending:false}).limit(100)))
 if(!current())return
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date())
 const request=()=>input('request','','hidden','value="'+crypto.randomUUID()+'"')
 const kinds=[['fixed','Despesa fixa'],['variable','Despesa variável'],['mixed','Despesa mista'],['income','Receita adicional'],['capital','Aporte'],['withdraw','Retirada'],['transfer','Transferência interna']]
 const lines=accounts.map(a=>({...a,paid:a.gz_settlements.reduce((v,x)=>v+x.amount,0)}))
 const open=lines.filter(a=>a.amount>a.paid)
 ui+=card('Nova conta',form('finance',request()+input('label','Descrição')+select('kind','Classificação',kinds)+amount('value','Valor em R$',.01)+input('fixed','Parte fixa se mista (R$)','number','min="0" step=".01"')+input('due','Vencimento','date','required value="'+day+'"')+input('competence','Competência','date','required value="'+day+'"'),'Registrar em aberto'))
 ui+=card('Contas recentes','<small>Até 100 lançamentos. A baixa registra a movimentação de caixa.</small>'+lines.map(a=>'<p>'+esc(a.label)+' · '+esc(kinds.find(k=>k[0]===a.kind)?.[1])+' · '+esc(a.due)+'<br>'+cash(a.paid)+' de '+cash(a.amount)+(a.paid===a.amount?' · Liquidada':a.due<day?' · Vencida':' · Em aberto')+'</p>').join(''))
 if(open.length)ui+=card('Registrar pagamento ou recebimento',form('settlement',request()+select('account','Conta e saldo',open.map(a=>[a.id+'|'+a.paid,a.label+' · '+a.due+' · '+cash(a.amount-a.paid)]))+amount('value','Valor da baixa em R$',.01)+input('day','Data da baixa','date','required value="'+day+'" max="'+day+'"'),'Confirmar baixa'))
 }
 ui+=card('Empresa',form('switch',select('company','Unidade disponível',companies.map(x=>[x.id,x.name])).replace('value="'+companyId+'"','selected value="'+companyId+'"'),'Carregar')+'<p>Perfil · '+esc(can)+'</p>')
 if(can==='owner'){
 const benefits=await read('benefits',()=>take(query('benefits','name,kind,amount,expires').order('created_at',{ascending:false})))
 const valid=benefits.filter(b=>Date.parse(b.expires)>Date.now()&&['gift','credit'].includes(b.kind))
 ui+=card('Minha carteira','<p>Créditos e vales vigentes · '+cash(valid.reduce((a,b)=>a+b.amount,0))+'</p><small>Sem saque ou cobrança. Valores de teste.</small>'+form('redeem',input('code','Código promocional'),'Resgatar')+benefits.map(b=>'<p>'+esc(b.name)+' · '+(b.kind==='percent'?b.amount/100+'%':cash(b.amount))+' · '+(Date.parse(b.expires)>Date.now()?'até ':'expirado em ')+new Date(b.expires).toLocaleString('pt-BR')+'</p>').join(''))
 }
 if(['owner','manager','stock'].includes(can))ui+=card('Novo item',form('product',input('code','Código')+input('name','Nome')+select('kind','Tipo',[['product','Produto'],['service','Serviço']])+amount('price','Preço em R$',.01)+amount('cost','Custo em R$')+input('stock','Saldo inicial · use zero para serviço','number','required min="0" step="1"'),'Cadastrar'))
 if(['owner','manager','sales'].includes(can)){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date())
 ui+=card('Registrar venda',form('quick',input('request','','hidden','value="'+crypto.randomUUID()+'"')+amount('value','Valor em R$',.01)+input('day','Data da venda','date','required value="'+day+'" max="'+day+'" min="1900-01-01"')+select('method','Pagamento',[['pix','Pix'],['cash','Dinheiro'],['card','Cartão a receber']])+'<details><summary>Quantidade e custo</summary>'+input('count','Vendas incluídas','number','min="1" max="1000000" value="1" required')+input('cost','Custo total em R$','number','min="0" max="10000000" step=".01"')+'</details><p><small>Sem baixa de estoque. Inclua apenas valores ainda não lançados.</small></p>','Salvar venda'))
 }
 if(['owner','manager','sales'].includes(can)&&products.length)ui+=card('Venda por produto',form('sale',input('request','','hidden','value="'+crypto.randomUUID()+'"')+select('item','Item',products.map(x=>[x.id,x.name+' • '+cash(x.price_cents)+(x.kind==='service'?'':' • saldo '+x.stock)]))+input('quantity','Quantidade','number','required min="1" max="9999" value="1"')+select('method','Pagamento',[['pix','Pix'],['card','Cartão'],['cash','Dinheiro']]),'Registrar venda'))
 ui+=card('Catálogo',products.map(x=>'<p>'+esc(x.name)+' · '+cash(x.price_cents)+' · '+(x.kind==='service'?'serviço':x.stock+' un.')+'</p>').join('')||'Nenhum item disponível.')
 if(['owner','manager','sales','finance'].includes(can))ui+=card('Últimas vendas',sales.map(s=>'<p>'+(s.sold_on?esc(s.sold_on.split('-').reverse().join('/'))+' · '+s.sale_count+' venda(s)':new Date(s.created_at).toLocaleString('pt-BR'))+' · '+cash(s.total_cents)+'</p>').join('')||'Nenhuma venda registrada.')
 ui+=card('Privacidade e suporte',['analytics','marketing'].map(k=>button(k,(events.find(x=>x.purpose===k)?.granted?'Revogar':'Permitir')+(k==='analytics'?' análise de uso':' marketing'))).join('')+'<hr>'+form('request',select('kind','Solicitação',kinds)+input('message','Descrição sem senhas ou dados bancários','text','required maxlength="1000"'),'Registrar pedido')+requests.map(x=>'<p>'+esc(kinds.find(k=>k[0]===x.kind)?.[1])+' · '+esc(x.status)+' · '+esc(x.response)+'</p>').join(''))
 }
 if(levels.currentLevel==='aal2'&&await rpc('can_manage',{}))ui+=queueForm()+await promoPanel(read)
 if(!current())return
 company=selected;scope=nextScope;cache=fresh
 patch(ui,op,same)
 if(!sync.isConnected)main.before(sync)
 if(!targeted)lastFull=Date.now()
 stamp.textContent=summary()
 if(status.textContent==='Empresa ou permissão alterada. Conferindo seu acesso.')status.textContent='Empresa ou permissões atualizadas.'
 schedule()
}
async function perform(op,d,el){
 switch(op){
 case 'login': await take(auth.signInWithPassword({email:d.email,password:d.password}));break
 case 'google':return take(auth.signInWithOAuth({provider:'google',options:{redirectTo:callback}}))
 case 'register':main.innerHTML=card('Criar conta',form('signup',input('email','E-mail','email')+password,'Cadastrar')+button('back','Voltar'));return
 case 'signup':await take(auth.signUp({email:d.email,password:d.password,options:{emailRedirectTo:callback}}));status.textContent='Confira a confirmação no e-mail.';break
 case 'reset':case 'resend':
 if(!d.email||!el.elements.email.checkValidity()){status.textContent='Informe um e-mail válido.';return}
 if(op==='reset')await auth.resetPasswordForEmail(d.email,{redirectTo:callback})
 else await auth.resend({type:'signup',email:d.email,options:{emailRedirectTo:callback}})
 status.textContent='Se o endereço estiver habilitado, você receberá instruções por e-mail.';return
 case 'logout':await take(auth.signOut());company='';recovering=false;break
 case 'others':await take(auth.signOut({scope:'others'}));status.textContent='Encerramento solicitado para as demais sessões.';break
 case 'change':main.innerHTML=card('Alterar senha',form('password',password,'Salvar senha e encerrar sessões')+button('back','Voltar'));return
 case 'password':await take(auth.updateUser({password:d.password}));await take(auth.signOut());recovering=false;company='';break
 case 'email':main.innerHTML=card('Novo e-mail',form('newmail',input('email','E-mail','email'),'Solicitar confirmação')+button('back','Voltar'));return
 case 'newmail':await take(auth.updateUser({email:d.email},{emailRedirectTo:callback}));status.textContent='Confira a confirmação nos endereços envolvidos.';break
 case 'mfa':{
 const data=await take(auth.mfa.enroll({factorType:'totp',friendlyName:'GiroZelo '+Date.now()}));factor=data.id
 main.innerHTML=card('Verificação em duas etapas','<p>Leia o código no seu autenticador. Não compartilhe esta imagem.</p><img width="210" alt="QR do autenticador">'+form('verify',code,'Confirmar')+button('cancelFactor','Cancelar'))
 main.querySelector('img').src=data.totp.qr_code;return}
 case 'cancelFactor':await take(auth.mfa.unenroll({factorId:factor}));break
 case 'verify':await take(auth.mfa.challengeAndVerify({factorId:factor,code:d.code}));break
 case 'switch':
 if(d.company!==company&&main.querySelector('form[data-dirty]:not([data-op=switch])')&&!confirm('Descartar rascunhos e trocar de empresa?'))return
 const oldCompany=company
 company=d.company
 try{await render('switch')}catch(error){company=oldCompany;throw error}
 return
 case 'company':company=await rpc('create_company',{p_name:d.name,p_segment:d.segment,p_plan:d.plan});break
 case 'product':await rpc('create_product',{p_company:company,p_name:d.name,p_code:d.code,p_price:Math.round(d.price*100),p_cost:Math.round(d.cost*100),p_kind:d.kind,p_stock:Number(d.stock)});break
 case 'finance':await rpc('add_account',{p_company:company,p_request:d.request,p_label:d.label,p_kind:d.kind,p_amount:Math.round(d.value*100),p_fixed:Math.round(d.fixed*100),p_due:d.due,p_competence:d.competence});break
 case 'settlement':{
 const [id,paid]=d.account.split('|')
 await rpc('settle_account',{p_company:company,p_account:id,p_request:d.request,p_amount:Math.round(d.value*100),p_day:d.day,p_expected:Number(paid)});break}
 case 'quick':{
 const cents=Math.round(Number(d.value)*100)
 if(!confirm('Somar '+cash(cents)+' ao dia '+d.day.split('-').reverse().join('/')+' sem movimentar estoque?'))return
 await rpc('quick_sale',{p_company:company,p_request:d.request,p_day:d.day,p_amount:cents,p_method:d.method,p_count:Number(d.count),p_cost:d.cost===''?null:Math.round(Number(d.cost)*100)})
 status.textContent='Venda avulsa registrada.';break}
 case 'sale':{
 const item=await take(api.from('gz_products').select('price_cents').eq('company_id',company).eq('id',d.item).single())
 const shown=(await cache.get('products'))?.find(p=>p.id===d.item)
 if(!shown||item.price_cents!==shown.price_cents){
  await render()
  status.textContent='O preço foi alterado. Confira o item antes de confirmar.'
  return
 }
 const total=item.price_cents*Number(d.quantity)
 if(!confirm('Registrar venda de '+cash(total)+'?'))return
 await rpc('record_sale',{p_company:company,p_request:d.request,p_items:[{product_id:d.item,quantity:Number(d.quantity)}],p_payments:[{method:d.method,amount_cents:total}]})
 status.textContent='Venda registrada.';break}
 case 'marketing':case 'analytics':
 await rpc('set_consent',{p_company:company,p_purpose:op,p_version:'v1',p_granted:el.textContent.startsWith('Permitir')});break
 case 'request':await rpc('open_request',{p_company:company,p_kind:d.kind,p_message:d.message});status.textContent='Pedido registrado.';break
 case 'campaign':await rpc('campaign',{p_code:d.code,p_name:d.name,p_kind:d.kind,p_amount:Math.round(100*Number(d.amount)),p_plan:d.plan||null,p_cap:Number(d.cap),p_expires:new Date(d.expires).toISOString()});break
 case 'toggle':await rpc('pause_campaign',{p_id:d.id,p_active:d.active==='1'});break
 case 'redeem':await rpc('redeem',{p_company:company,p_code:d.code});status.textContent='Benefício disponível na carteira.';break
 case 'queue':{
 const rows=await rpc('request_queue',{p_status:d.state,p_offset:Number(d.offset)})
 main.innerHTML=card('Control Center • Atendimento',rows.map(x=>form('review',input('id','','hidden','value="'+esc(x.request_id)+'"')+'<p>'+esc(x.kind)+' · '+esc(x.created_at)+'</p>'+input('reason','Justificativa do acesso','text','required minlength="10" maxlength="160"'),'Abrir com registro em auditoria')).join('')||'Nenhum pedido nesta página.')+queueForm();return}
 case 'review':{
 const r=await rpc('review_request',{p_id:d.id,p_reason:d.reason})
 main.innerHTML=card('Atendimento','<p>'+esc(r.message)+'</p>'+form('reply',input('id','','hidden','value="'+esc(d.id)+'"')+input('reason','Justificativa','text','required minlength="10" maxlength="160"')+select('state','Situação',[['review','Em análise'],['resolved','Resolvido'],['declined','Indeferido']])+input('response','Resposta'),'Registrar resposta')+button('back','Voltar'));return}
 case 'reply':await rpc('review_request',{p_id:d.id,p_reason:d.reason,p_status:d.state,p_response:d.response});break
 }
 if(impacts[op]){
  for(const k of impacts[op])cache.delete(k)
  if(el.tagName==='FORM'){
   el.reset();delete el.dataset.dirty
   if(el.elements.request)el.elements.request.value=crypto.randomUUID()
  }
 }
 try{await render(op)}catch(error){
  if(!impacts[op])throw error
  status.textContent='Alteração confirmada. A visualização ainda não foi atualizada.'
  notifyStale()
 }
}
function queueForm(){return card('Control Center',form('queue',select('state','Solicitações',[['open','Abertas'],['review','Em análise'],['resolved','Resolvidas'],['declined','Indeferidas']])+input('offset','Registros a pular','number','required min="0" value="0"'),'Consultar fila')+button('back','Voltar'))}
function failure(){status.textContent='Operação não confirmada. Confira os dados, o acesso e a conexão. Antes de repetir uma venda, consulte o histórico.'}
async function run(op,el){
 if(busy)return
 stopRead()
 busy=true;status.textContent=''
 const data=el.tagName==='FORM'?Object.fromEntries(new FormData(el)):{}
 main.inert=true
 try{await perform(op,data,el)}catch{failure()}finally{
  busy=false;main.inert=false
  if(!main.querySelector('form[data-op=switch],form[data-op=company]'))resetScope()
  else schedule()
 }
}
main.onsubmit=e=>{e.preventDefault();run(e.target.dataset.op,e.target)}
main.onclick=e=>{const b=e.target.closest('button[data-op]');if(b)run(b.dataset.op,['reset','resend'].includes(b.dataset.op)?main.querySelector('form[data-op=login]'):b.closest('form')||b)}
auth.onAuthStateChange(event=>{
 if(event==='PASSWORD_RECOVERY'){resetScope();recovering=true;setTimeout(()=>render().catch(failure),0)}
 if(event==='SIGNED_OUT'){resetScope();company='';main.innerHTML='';login()}
})
render().catch(()=>{login();failure()})

async function promoPanel(read){
 const rows=await read('campaigns',()=>rpc('campaigns',{}))
 const code=crypto.randomUUID().slice(0,13).toUpperCase()
 const fields=input('name','Nome da campanha','text','required minlength="2" maxlength="100"')+input('code','Código personalizável','text','required pattern="[A-Za-z0-9_\\-]{6,48}" value="'+code+'"')+
 select('kind','Benefício',[['percent','Desconto em %'],['fixed','Desconto em R$'],['gift','Vale em R$'],['credit','Crédito em R$']])+amount('amount','Valor em reais ou percentual até 100%',.01)+
 select('plan','Elegibilidade',[['','Todos os planos'],['essencial','Essencial'],['starter','Starter'],['gestao','Gestão'],['business','Business']])+input('cap','Máximo de empresas','number','required min="1" max="100000" value="1"')+input('expires','Válido até','datetime-local')
 return card('GiroZelo Promo',form('campaign',fields,'Criar campanha')+'<hr>'+rows.map(r=>form('toggle','<p>'+esc(r.name)+' · '+esc(r.code)+' · '+r.used+'/'+r.cap+'</p>'+input('id','','hidden','value="'+esc(r.id)+'"')+input('active','','hidden','value="'+(r.active?'0':'1')+'"'),r.active?'Pausar':'Reativar')).join(''))
}
