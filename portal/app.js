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
async function render(){
 const {session}=await take(auth.getSession())
 if(!session)return login()
 if(recovering){main.innerHTML=card('Recuperar acesso',form('password',password,'Salvar senha e encerrar sessões')+button('logout','Sair'));return}
 const {user}=await take(auth.getUser())
 if(!user.email_confirmed_at)throw Error('unverified')
 const levels=await take(auth.mfa.getAuthenticatorAssuranceLevel())
 const verified=(await take(auth.mfa.listFactors())).totp
 if(levels.currentLevel!=='aal2'&&verified.length){
 factor=verified[0].id
 main.innerHTML=card('Confirme o acesso',form('verify',code,'Verificar')+button('logout','Sair'));return
 }
 const companies=await take(api.from('gz_companies').select('id,name').order('name'))
 if(!companies.some(c=>c.id===company))company=companies[0]?.id||''
 let ui=card('Minha conta','<p>'+esc(user.email)+'</p>'+(verified.length?'Verificação em duas etapas ativa':button('mfa','Ativar verificação em duas etapas'))+button('logout','Sair')+button('others','Encerrar outras sessões')+button('change','Alterar senha')+button('email','Alterar e-mail'))
 if(!company)ui+=card('Configurar empresa',form('company',input('name','Nome da empresa')+input('segment','Segmento')+select('plan','Plano de teste',['essencial','starter','gestao','business'].map(x=>[x,x])),'Criar empresa'))
 else{
 const query=(table,cols)=>api.from('gz_'+table).select(cols).eq('company_id',company)
 const [products,sales,roles,requests,events]=await Promise.all([take(query('products','id,name,price_cents,stock,kind').eq('active',true).order('name')),take(query('sales','total_cents,created_at,sold_on,sale_count').order('created_at',{ascending:false}).limit(10)),take(query('memberships','role').eq('user_id',user.id).single()),take(query('requests','kind,status,response,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(10)),take(query('consent_events','purpose,granted,created_at').eq('user_id',user.id).order('created_at',{ascending:false}))])
 const can=roles.role
 ui+=card('Empresa',form('switch',select('company','Unidade disponível',companies.map(x=>[x.id,x.name])).replace('value="'+company+'"','selected value="'+company+'"'),'Carregar')+'<p>Perfil · '+esc(can)+'</p>')
 if(can==='owner'){
 const benefits=await take(query('benefits','name,kind,amount,expires').order('created_at',{ascending:false}))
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
 if(levels.currentLevel==='aal2'&&await rpc('can_manage',{}))ui+=queueForm()+await promoPanel()
 main.innerHTML=ui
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
 case 'switch':company=d.company;break
 case 'company':company=await rpc('create_company',{p_name:d.name,p_segment:d.segment,p_plan:d.plan});break
 case 'product':await rpc('create_product',{p_company:company,p_name:d.name,p_code:d.code,p_price:Math.round(d.price*100),p_cost:Math.round(d.cost*100),p_kind:d.kind,p_stock:Number(d.stock)});break
 case 'quick':{
 const cents=Math.round(Number(d.value)*100)
 if(!confirm('Somar '+cash(cents)+' ao dia '+d.day.split('-').reverse().join('/')+' sem movimentar estoque?'))return
 await rpc('quick_sale',{p_company:company,p_request:d.request,p_day:d.day,p_amount:cents,p_method:d.method,p_count:Number(d.count),p_cost:d.cost===''?null:Math.round(Number(d.cost)*100)})
 status.textContent='Venda avulsa registrada.';break}
 case 'sale':{
 const item=await take(api.from('gz_products').select('price_cents').eq('company_id',company).eq('id',d.item).single())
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
 await render()
}
function queueForm(){return card('Control Center',form('queue',select('state','Solicitações',[['open','Abertas'],['review','Em análise'],['resolved','Resolvidas'],['declined','Indeferidas']])+input('offset','Registros a pular','number','required min="0" value="0"'),'Consultar fila')+button('back','Voltar'))}
function failure(){status.textContent='Operação não confirmada. Confira os dados, o acesso e a conexão. Antes de repetir uma venda, consulte o histórico.'}
async function run(op,el){
 if(busy)return
 busy=true;status.textContent=''
 const data=el.tagName==='FORM'?Object.fromEntries(new FormData(el)):{}
 main.inert=true
 try{await perform(op,data,el)}catch{failure()}finally{busy=false;main.inert=false}
}
main.onsubmit=e=>{e.preventDefault();run(e.target.dataset.op,e.target)}
main.onclick=e=>{const b=e.target.closest('button[data-op]');if(b)run(b.dataset.op,['reset','resend'].includes(b.dataset.op)?main.querySelector('form[data-op=login]'):b.closest('form')||b)}
auth.onAuthStateChange(event=>{
 if(event==='PASSWORD_RECOVERY'){recovering=true;setTimeout(()=>render().catch(failure),0)}
 if(event==='SIGNED_OUT'){company='';main.innerHTML='';login()}
})
render().catch(()=>{login();failure()})

async function promoPanel(){
 const rows=await rpc('campaigns',{})
 const code=crypto.randomUUID().slice(0,13).toUpperCase()
 const fields=input('name','Nome da campanha','text','required minlength="2" maxlength="100"')+input('code','Código personalizável','text','required pattern="[A-Za-z0-9_\\-]{6,48}" value="'+code+'"')+
 select('kind','Benefício',[['percent','Desconto em %'],['fixed','Desconto em R$'],['gift','Vale em R$'],['credit','Crédito em R$']])+amount('amount','Valor em reais ou percentual até 100%',.01)+
 select('plan','Elegibilidade',[['','Todos os planos'],['essencial','Essencial'],['starter','Starter'],['gestao','Gestão'],['business','Business']])+input('cap','Máximo de empresas','number','required min="1" max="100000" value="1"')+input('expires','Válido até','datetime-local')
 return card('GiroZelo Promo',form('campaign',fields,'Criar campanha')+'<hr>'+rows.map(r=>form('toggle','<p>'+esc(r.name)+' · '+esc(r.code)+' · '+r.used+'/'+r.cap+'</p>'+input('id','','hidden','value="'+esc(r.id)+'"')+input('active','','hidden','value="'+(r.active?'0':'1')+'"'),r.active?'Pausar':'Reativar')).join(''))
}
