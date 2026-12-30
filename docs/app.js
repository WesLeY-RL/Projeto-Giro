'use strict';
const $=id=>document.getElementById(id), modal=$('modal'),root=$('root'), esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),sum=(a,f=x=>x)=>a.reduce((t,x)=>t+f(x),0),pct=x=>Math.round(x*100)+'%',uid=()=>Math.random().toString(36).slice(2),today=(offset=0)=>{let d=new Date();d.setDate(d.getDate()+offset);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)},date=s=>s.slice(5).split('-').reverse().join('/'),key='gz.preview.2';
const paths=['M3 3h7v7H3z M14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M2 3h3l3 13h11l3-9H6M9 20h1M18 20h1','M20 7H4a2 2 0 0 1 0-4h14v4M2 5v14q0 2 2 2h16V7M21 12h-6v4h6z','M12 2l10 5v10l-10 5L2 17V7zM2 7l10 5 10-5M12 12v10M7 5l10 5','M3 17V5h12v12H8M15 9h4l3 5v3h-2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0','M3 21v-2q0-5 6-5t6 5v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4q6 3 0 7M18 14q4 1 4 6','M3 21V3h12v18M15 10h6v11H2M7 7h4M7 11h4M7 15h4','M2 5h20v14H2zM2 10h20M6 15h4','M4 20V10M10 20V4M16 20V8M22 20H2','M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l9-9M17 3v4h4','M10 3Q10 12 2 13q8 1 8 9 1-8 9-9-8-1-9-10M19 2v6M16 5h6','M12 2l9 3v7q0 6-9 10-9-4-9-10V5zM8 12l3 3 5-6','M12 2l9 5v10l-9 5-9-5V7zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0','M4 6h16M4 12h16M4 18h16','M12 4v16M4 12h16','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12','M3 17l6-6 4 4 8-9M15 6h6v6','M4 5h16v16H4zM8 3v5M16 3v5M4 11h16','M4 5l15 15M19 5L4 20','M4 7h16M4 17h16M8 4v6M16 14v6','M4 4h16v16H4zM4 10h16M10 10v10','M4 9l8-6 8 6v11H4zM9 20v-7h6v7','M9 18h6M12 2v2M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 21h4'];
const icon=i=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>',btn=(s,a,c='',i)=>'<button type="button" class="'+c+'" onclick="'+a+'">'+(i!=null?icon(i):'')+s+'</button>',ib=(i,a,t)=>'<button type="button" class="bare" title="'+t+'" aria-label="'+t+'" onclick="'+a+'">'+icon(i)+'</button>',tag=(s,c='')=>'<span class="tag '+c+'">'+s+'</span>',opts=(a,v)=>a.map((x,i)=>'<option value="'+i+'" '+(i==v?'selected':'')+'>'+esc(x)+'</option>').join(''),table=(heads,rows)=>'<div class="scroll block"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(rows.length?'':'<p class="sub">Nenhum registro neste filtro.</p>')+'</div>',card=(t,x,c='')=>'<section class="card '+c+'"><h2>'+t+'</h2>'+x+'</section>',bar=x=>'<div class="bar"><i style="width:'+Math.max(0,Math.min(100,x*100))+'%"></i></div>',line=(x,y)=>'<div class="between item"><span>'+x+'</span><b>'+y+'</b></div>';
const plans=['Essencial','Starter','Gestão','Business'],prices=Object.values(DEMO_CATALOG.plans).map(p=>p.monthly),annual=Object.values(DEMO_CATALOG.plans).map(p=>p.annual),extra=Object.values(DEMO_CATALOG.plans).map(p=>p.extraStore),limits=Object.values(DEMO_CATALOG.plans).map(p=>p.users),term=Object.values(DEMO_CATALOG.plans).map(p=>p.terminals),space=Object.values(DEMO_CATALOG.plans).map(p=>p.launchBytes/1000000+' MB'),segments=['Lanchonete','Salão de beleza','Loja de roupas','Atacadista','Personalizado'],pay=['Pix','Cartão','Dinheiro','Fiado'],roles=['Proprietário','Vendedor','Financeiro','Estoque','Personalizado','Admin GiroZelo'],names=['Visão geral','Vendas','Financeiro','Estoque','Logística','Clientes','Fornecedores','Maquininhas','Relatórios','Planejamento','Giro IA','Equipe','Configurações','Agenda','Administração'],ic=[0,1,2,3,4,5,6,7,8,9,10,11,12,17,12],colors=['var(--a)','var(--blue)','#eca64a','#ae83dc'],sets=[['Café especial','Pão de queijo','Suco natural','Tapioca','Sanduíche','Combo da casa'],['Corte','Escova','Hidratação','Coloração'],['Camisa M','Vestido P','Calça G','Blusa M'],['Caixa de leite','Fardo de arroz','Açúcar 10 kg','Óleo 12 un.'],['Produto A','Produto B','Serviço A','Produto C']];
function seed(seg=0){let products=sets[seg].map((name,i)=>({name,price:(seg===0?[5,6,9,12,16,25][i]:[48,65,92,110][i])*100,stock:[75,4,27,15,28,32][i],cost:(seg===0?[2,2,4,5,7,11][i]:[20,24,48,62][i])*100,service:seg===1,detail:''})),sales=[];
for(let d=0;d<60;d++)for(let j=0;j<9;j++){let id=(j*5+d)%products.length,p=products[id],qty=1+Math.floor((Math.sin(d*2.6)+1.6+((d*7+j*13)%11)/3)*(d<30?1.9:1.5)*(seg?0.42:1));sales.push({id:uid(),day:today(-d),name:p.name,items:[[id,qty]],value:p.price*qty,cost:p.cost*qty,method:[0,1,0,2,1,0,2,0,1][j],seller:j%2?'Ana':'Wesley',client:'',due:today(5-d)})}
return {seg,products,sales,accounts:[['Aluguel',175000,-9],['Energia',32700,-5],['Embalagens',18500,-2],['Compra de insumos',89500,1],['Internet',11900,3],['Pedido corporativo',125000,6]].map(([name,value,d],i)=>({name,value,day:today(d),done:d<0,income:i===5})),lists:{4:[{name:'Pedido 104 • Boa Vista',detail:today(),stage:0}],5:[{name:'Marina Costa',detail:'Cliente frequente'}],6:[{name:'Distribuidora Sol',detail:'Prazo de 15 dias'}],11:[{name:'Ana',detail:'Vendedor'}],13:[]},orders:[],goal:seg?6000000:3500000,opening:750000,enabled:names.map((_,i)=>i!==13||seg===1),mandatory:seg===3,role:0,custom:[1,5],plan:3,store:['Café do Bairro','Studio Bela','Vitrine','Central Atacado','Meu negócio'][seg],theme:2,fav:[],technical:false,widgets:[0,1,2,3,4,5],sizes:[2,1,2,1,2,1],accent:0,terminals:[],fees:[],comm:3,admin:[['Café do Bairro','Business',1],['Studio Bela','Starter',1],['Vitrine','Gestão',0]],tickets:['Conferir importação'],codes:[],staff:[],errors:['Importação incompleta • linha 4'],features:true}}
let db=seed(),page=0,days=30,menu=false,editing=false,cart=[],drag=null,period=rangeMenu,timer,compact=false;
try{db=JSON.parse(sessionStorage.getItem(key))||db}catch{}
function notify(s){$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3500)}
function show(t,html){modal.innerHTML='<div class="between"><h2>'+t+'</h2>'+ib(18,'modal.close()','Fechar')+'</div>'+html;if(!modal.open)modal.showModal()}
function field(t,n,v='',type='text',attrs='required'){return '<label>'+t+'<input name="'+n+'" type="'+type+'" value="'+esc(v)+'" '+attrs+'></label>'}
const select=(t,n,a,i=0)=>'<label>'+t+'<select name="'+n+'">'+opts(a,i)+'</select></label>',num=(t,n,v,min=0,step='.01')=>field(t,n,v,'number','required min="'+min+'" step="'+step+'" max="10000000"'),check=(t,n,b)=>'<label class="check"><input type="checkbox" name="'+n+'" '+(b?'checked':'')+'>'+esc(t)+'</label>',cash=x=>Math.round(Number(x)*100);
function form(t,x,save,label='Salvar'){show(t,'<form class="stack">'+x+'<small id="err" class="bad"></small><button class="primary">'+label+'</button></form>');let f=modal.querySelector('form');f.onsubmit=e=>{e.preventDefault();let err=save(Object.fromEntries(new FormData(f)));if(err){$('err').textContent=err;return}modal.close();render();notify('Alterações aplicadas à prévia')}}
const mm=matchMedia('(prefers-color-scheme: dark)'),small=matchMedia('(max-width:1140px)');mm.onchange=()=>render();small.onchange=()=>{menu=false;render()};
// O plano define o painel. O segmento e o perfil continuam filtrando módulos.
const tiers=[
 {style:'A',label:'Rotina do dia',summary:'Vendas, saldo e meta do mês',metrics:[0,2],blocks:[2,5],widths:[1,1,1,1,1,1]},
 {style:'S',label:'Operação',summary:'Vendas, resultado e estoque',metrics:[0,1,2],blocks:[0,4,2,5],widths:[2,1,2,1,1,1]},
 {style:'B',label:'Gestão',summary:'Desempenho, recebimentos e logística',metrics:[0,1,2,3],blocks:[2,1,0,5,4,3],widths:[2,1,2,1,2,1]},
 {style:'C',label:'Painel personalizado',summary:'Indicadores e gráficos configuráveis',metrics:[0,1,2,3]}
];
function tier(){return tiers[db.plan]}
function planPicker(){
 if(db.role!==0)return tag(plans[db.plan]);
 return '<select aria-label="Simular assinatura" title="Plano da prévia • sem cobrança" onchange="switchPlan(+this.value)">'+opts(plans,db.plan)+'</select>'
}
function switchPlan(n){
 if(db.role!==0||!tiers[n]||n===db.plan)return;
 if(db.terminals.length>term[n]){render();notify('O plano aceita até '+term[n]+' terminal(is). Nenhuma alteração feita.');return}
 db.plan=n;
 go(0);
 notify(plans[n]+' · '+tier().label+' · Simulação sem cobrança');
}
function widthFor(i){return (tier().widths||db.sizes)[i]}
function allowed(i){if(db.role===5)return i===14;if(i===14)return false;if(i===0)return true;if((i===4&&db.plan<2)||(i===3&&db.plan===0)||(i===10&&(!db.features||db.plan===0))||(i===11&&db.plan===0)||(i===6&&db.plan===0))return false;if(!db.enabled[i]&&i!==12)return false;return [null,[1,5,13],[2,7,8,9],[3,4,6],db.custom][db.role]?.includes(i)??true}
function go(i){menu=false;editing=false;page=i;render();scrollTo(0,0)}
function who(){form('Simular acesso',select('Perfil','r',roles,db.role)+'<small>Perfis de demonstração. Não há autenticação real. O painel administrativo usa dados fictícios.</small>',f=>{if(cart.length&&!confirm('Descartar o pedido em andamento ao trocar de perfil?'))return 'Pedido mantido.';db.role=+f.r;page=db.role===5?14:0;editing=false;cart=[]},'Entrar na prévia')}
function nav(){let item=i=>'<div class="group '+(page===i?'active':'')+'"><button class="bare" title="'+names[i]+'" onclick="go('+i+')">'+icon(ic[i])+'<span>'+names[i]+'</span></button>'+(i&&i!==14?btn(db.fav.includes(i)?'★':'☆','favorite('+i+')','bare star '+(db.fav.includes(i)?'yes':'')):'')+'</div>';
return '<aside class="rail '+(menu?'open':'')+'">'+brand()+'<nav>'+[[0,...db.fav],[1,2,3,4,5,6,7,13],[8,9,10],[11,12,14]].map((arr,k)=>{let items=arr.filter(i=>allowed(i)&&(!k||!db.fav.includes(i)));return items.length?(k?'<label>'+['','Operação','Análise','Gestão'][k]+'</label>':'')+items.map(item).join(''):''}).join('')+'</nav><footer><div>'+btn('Conhecer o GiroZelo','go(20)','bare',21)+'<br>Demonstração • Dados fictícios</div></footer></aside>'+(menu?'<div class="shade" onclick="toggleMenu()"></div>':'')}
function brand(){return '<div class="brand"><img alt="" src="icon.png"><span>GiroZelo</span></div>'}
function favorite(i){db.fav=db.fav.includes(i)?db.fav.filter(x=>x!==i):[...db.fav,i];render()}
function toggleMenu(){if(small.matches)menu=!menu;else compact=!compact;render()}
function render(){if(db.plan!==3||db.role!==0)editing=false;if(page!==20&&!allowed(page))page=db.role===5?14:0;try{sessionStorage.setItem(key,JSON.stringify(db))}catch{notify('Sessão sem espaço. Se recarregar, você perderá as últimas alterações.')}
let dark=db.theme===1||db.theme===2&&mm.matches;document.body.className=tier().style+(dark?' dark':'')+(compact&&!small.matches?' compact':'');document.body.style.setProperty('--a',db.accent?(dark?'#9cb5ff':'#3153ac'):'');
let role=roles[db.role],a=allowed;
root.innerHTML=page===20?landing():nav()+'<div class="shell"><header><div class="row">'+ib(13,'toggleMenu()','Menu')+'<span class="mobileName">GiroZelo</span><div class="row company">'+(db.logo?'<img width="32" height="32" src="'+esc(db.logo)+'">':'<span class="tile">'+icon(6)+'</span>')+'<div><b>'+esc(db.store)+'</b><br><small>'+segments[db.seg]+' · '+plans[db.plan]+'</small></div></div></div><div class="row">'+planPicker()+ib(15,'db.theme=(db.theme+1)%3;render();notify([\'Tema claro\',\'Tema escuro\',\'Tema automático\'][db.theme])','Alternar tema')+(a(2)?ib(22,'alerts()','Alertas'):'')+'<button title="Simular acesso" class="profile bare" onclick="who()"><span class="avatar">'+(db.role===1?'AN':'WR')+'</span><span>'+(db.role===1?'Ana':'Wesley')+'<br><small>'+role+'</small></span></button></div></header><main>'+view()+'<div class="row wrap"><small>Atualizado às '+new Date().toLocaleTimeString('pt-BR')+'</small>'+btn('Atualizar','manualRefresh()','link')+'</div><p class="hint">Ambiente de teste · Dados fictícios nesta aba · Sem sincronização com o Drive</p></main><div class="bottom">'+[0,1,2,3,10,14].filter(a).slice(0,4).map(i=>btn(i?names[i]:'Início','go('+i+')','bare',ic[i])).join('')+btn('Menu','toggleMenu()','bare',13)+'</div></div>'}
function sales(){return db.sales.filter(s=>!s.cancel&&(db.role!==1||s.seller==='Ana'))}
let endOffset=0,rangeChoice='30',financeFilter=0;
const gapDays=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
function rangeMenu(){
 const list=[['today','Hoje'],['yesterday','Ontem'],['week','Esta semana'],['month','Este mês'],['year','Este ano'],['7','Últimos 7 dias'],['15','Últimos 15 dias'],['30','Últimos 30 dias'],['custom',rangeChoice==='custom'?date(today(1-days-endOffset))+' a '+date(today(-endOffset)):'Personalizado']];
 return '<select aria-label="Período" onchange="chooseRange(this.value)">'+list.map(([k,t])=>'<option value="'+k+'" '+(k===rangeChoice?'selected':'')+'>'+t+'</option>').join('')+'</select>'
}
function chooseRange(k){
 if(k==='custom'){render();return form('Escolher período',field('De','start',today(1-days-endOffset),'date')+field('Até','end',today(-endOffset),'date'),f=>{
 const n=gapDays(f.start,f.end)+1;if(!Number.isInteger(n)||n<1||n>366||f.end>today())return 'Escolha até 366 dias, sem datas futuras.';
 days=n;endOffset=gapDays(f.end,today());rangeChoice=k;
 })}
 rangeChoice=k;endOffset=k==='yesterday'?1:0;
 days=({today:1,yesterday:1,week:(new Date().getDay()+6)%7+1,month:+today().slice(-2),year:gapDays(today().slice(0,4)+'-01-01',today())+1})[k]||+k;
 render()
}
const fixedNames=['Aluguel','Salários','Encargos','Pró-labore','Internet','Telefone','Contabilidade','Seguros','Licenças','Alvarás','Segurança','Assinaturas','Manutenção','Energia','Água','Gás','Outros'];
const variableNames=['Matérias-primas','Ingredientes','Mercadorias','Embalagens','Taxas de cartão','Comissões','Impostos sobre vendas','Fretes','Entregas','Combustível','Mão de obra variável','Perdas','Energia','Água','Gás','Descontos','Devoluções','Outros'];
const categories=[...new Set([...fixedNames,...variableNames])];
const activeAccounts=()=>db.accounts.filter(x=>!x.cancel);
const payments=x=>x.payments??(x.done?[{day:x.paidDay||x.day,value:x.value}]:[]);
const applied=x=>sum(payments(x),p=>p.value);
const business=x=>!x.stockPurchase&&!['withdraw','capital','transfer','distribution','included'].includes(x.kind);
function fixedPart(x){return x.kind==='mixed'?x.fixed:x.kind==='fixed'||(!x.kind&&fixedNames.includes(x.name))?x.value:0}
function stats(end=0,n=days,offset=endOffset){
 const from=today(1-n-end-offset),to=today(-end-offset),inside=d=>d>=from&&d<=to;
 const all=sales(),s=all.filter(x=>inside(x.day)),gross=sum(s,x=>x.value),cost=sum(s,x=>x.cost);
 let received=0,inc=0,expense=0,fixed=0,variable=0,other=0,planned=0,actual=0,taxes=0,deductions=0;
 const groups=new Map(),byDay=new Map();
 for(const x of all){
  const credit=salePart(x,3);
  if(inside(x.receivedDay||x.day))received+=x.value-credit;
  if(x.paid&&inside(x.paidDay||x.day))received+=credit
 }
 for(const x of activeAccounts()){
  if(x.kind==='transfer')continue;
  for(const p of payments(x))if(inside(p.day)){if(x.income)inc+=p.value;else expense+=p.value}
  if(!inside(x.competence||x.day)||!business(x))continue;
  if(x.income){other+=x.value;continue}
  const f=fixedPart(x),cat=x.category||x.name;
  fixed+=f;variable+=x.value-f;planned+=x.expected??x.value;actual+=applied(x);
  if(cat==='Impostos sobre vendas')taxes+=x.value-f;
  if(['Descontos','Devoluções'].includes(cat))deductions+=x.value-f;
  groups.set(cat,(groups.get(cat)||0)+x.value)
 }
 for(const x of s)byDay.set(x.day,(byDay.get(x.day)||0)+x.value);
 const points=Array.from({length:n},(_,i)=>byDay.get(today(i+1-n-end-offset))||0);
 const operating=fixed+variable,contribution=gross-cost-variable,profit=contribution-fixed+other;
 return {s,count:sum(s,x=>x.count||1),missing:s.some(x=>x.costMissing),gross,profit,operating,expense,received,inc,other,fixed,variable,contribution,cost,planned,actual,taxes,deductions,groups,points,balance:received+inc-expense,pending:sum(debt().filter(x=>x.income&&inside(x.day)),x=>x.value)}
}
function costBase(){
 const s=stats(0,+today().slice(-2),0);
 const future=activeAccounts().filter(x=>business(x)&&!x.income&&(x.competence||x.day)>today()&&(x.competence||x.day).slice(0,7)===today().slice(0,7));
 return {gross:s.gross,fixed:s.fixed+sum(future,fixedPart),variable:s.variable+s.cost+sum(future,x=>x.value-fixedPart(x))}
}
const debt=()=>activeAccounts().filter(x=>x.kind!=='transfer'&&!x.done).map(x=>({...x,value:x.value-applied(x)})).concat(sales().filter(saleDue).map(x=>({...x,value:saleDue(x),income:true,day:x.due}))),low=()=>db.products.filter(x=>!x.inactive&&!x.service&&x.stock<=(x.minimum??5)),available=()=>db.opening+sum(sales(),salePaid)+sum(activeAccounts(),x=>x.kind==='transfer'?0:applied(x)*(x.income?1:-1)),project=()=>available()+sum(debt().filter(x=>x.day<=today(30)),x=>x.income?x.value:-x.value);
const cycles=['Uma vez','Diária','Semanal','Mensal','Trimestral','Semestral','Anual','Intervalo em dias'];
function dueDate(base,cycle,i,interval){
 const d=new Date(base+'T00:00:00Z'),m=[0,0,0,1,3,6,12,0][cycle]*i;
 if(m){const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+m);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()))}
 else d.setUTCDate(d.getUTCDate()+i*([0,1,7,0,0,0,0,interval][cycle]));
 return d.toISOString().slice(0,10)
}
function account(income){
 if(!allowed(2))return;
 const types=income?['Receita adicional','Aporte do proprietário','Transferência interna']:['Fixa','Variável','Mista','Retirada pessoal','Distribuição de lucros','Transferência interna','Custo já incluído na venda'];
 form(income?'Novo recebimento':'Nova despesa',field('Descrição','name','','text','required maxlength="100"')+num('Valor por lançamento (R$)','v','',.01)+select('Classificação','kind',types)+
 (income?'':select('Categoria','category',categories,categories.indexOf('Outros'))+field('Parte fixa se mista (R$)','fixed','','number','min="0" step=".01"'))+
 field('Vencimento','day',today(),'date')+check('Já liquidado','done',true)+
 '<details><summary>Repetição, competência e detalhes</summary>'+field('Data de competência (opcional)','competence','','date','')+field('Valor previsto (R$)','expected','','number','min="0" step=".01"')+select('Repetir','cycle',cycles)+num('Total de lançamentos, incluindo o primeiro','count',1,1,1)+num('Intervalo personalizado em dias','interval',30,1,1)+field('Unidade','unit','','text','maxlength="80"')+field('Meio de pagamento','method','','text','maxlength="50"')+field('Observações','note','','text','maxlength="240"')+'</details><small>Apenas a primeira ocorrência pode nascer paga. Aportes e retiradas mudam o saldo sem entrar no lucro. Transferências internas têm efeito líquido zero.</small>',
 f=>createAccount(f,!!income))
}
function createAccount(f,income){
 const cycle=Number(f.cycle||0),count=cycle?Number(f.count):1,interval=Number(f.interval||30),value=posCents(f.v),kind=(income?['income','capital','transfer']:['fixed','variable','mixed','withdraw','distribution','transfer','included'])[Number(f.kind||0)],fixed=posCents(f.fixed),expected=f.expected?posCents(f.expected):value;
 if(!validSaleDate(f.day)||(f.competence&&!validSaleDate(f.competence)))return 'Confira o vencimento e a competência.';
 if(!allowed(2)||!kind||!f.name.trim()||!Number.isSafeInteger(value)||value<1||!Number.isSafeInteger(expected)||!cycles[cycle]||!Number.isInteger(count)||count>120||count<(cycle?2:1)||!Number.isInteger(interval)||interval<1||interval>3650)return 'Confira os dados. Para repetir, escolha de 2 a 120 ocorrências.';
 if(kind==='mixed'&&!(fixed>0&&fixed<value))return 'A parcela fixa deve estar entre zero e o total.';
 if(f.done&&f.day>today())return 'Escolha uma data até hoje para liquidar.';
 const series=uid(),rows=Array.from({length:count},(_,i)=>({id:uid(),series,name:f.name.trim(),category:categories[f.category]||'Outros',value,expected,day:dueDate(f.day,cycle,i,interval),competence:dueDate(f.competence||f.day,cycle,i,interval),kind,fixed,unit:f.unit,method:f.method,note:f.note,income,done:i===0&&!!f.done,cycle}));
 if(rows.some(x=>activeAccounts().some(y=>x.day===y.day&&x.name===y.name&&x.value===y.value&&x.income===y.income)))return 'Já existe uma conta igual nesta data. Revise a série.';
 const next={...db,accounts:rows.concat(db.accounts)};
 if(typeof sessionStorage.setItem==='function')try{sessionStorage.setItem(key,JSON.stringify(next))}catch{return 'Sem espaço para salvar as contas.'}
 db=next
}
function settle(i,isSale){
 if(!allowed(2))return;
 if(isSale){const x=db.sales[i];if(!x||x.cancel||x.paid)return;x.paid=true;x.paidDay=today()}
 else{const x=db.accounts[i];if(!x||x.cancel||x.done)return;recordPayment(x,x.value-applied(x),today())}
 render()
}
function recordPayment(x,value,day){
 if(!allowed(2)||x.linkedSale||x.done||x.cancel||!Number.isSafeInteger(value)||value<=0||value>x.value-applied(x)||day>today())return 'Confira o valor restante e a data.';
 (x.payments??=[]).push({value,day});x.done=applied(x)===x.value
}
function payAccount(i){
 const x=db.accounts[i],before=applied(x);
 form(x.income?'Registrar recebimento':'Registrar pagamento',num('Valor em reais','amount',(x.value-before)/100,.01)+field('Data efetiva','day',today(),'date','required max="'+today()+'"'),f=>db.accounts[i]!==x||before!==applied(x)?'A conta mudou. Reabra o lançamento.':recordPayment(x,posCents(f.amount),f.day))
}
function cancelAccount(i){
 const x=db.accounts[i];if(!allowed(2)||!x||x.cancel||x.stockPurchase||x.linkedSale||applied(x))return;
 if(confirm('Cancelar somente este lançamento em aberto?')){x.cancel=true;x.canceledAt=new Date().toISOString();render()}
}
function finance(){
 const s=stats(),base=costBase(),open=debt(),filters=['Todos','A pagar','A receber','Fixas','Variáveis','Vencidas','Liquidadas'];
 const rows=db.accounts.flatMap((x,i)=>{
 if(x.cancel)return [];
 const paid=applied(x),late=!x.done&&x.day<today();
 if(![true,!x.done&&!x.income,!x.done&&x.income,business(x)&&!x.income&&fixedPart(x)>0,business(x)&&!x.income&&fixedPart(x)<x.value,late,x.done][financeFilter])return [];
 return [[esc(x.name)+(x.unit?' · '+esc(x.unit):'')+'<br><small>'+esc(x.category||'')+'</small>',date(x.day),x.income?'Entrada':'Saída',money(x.value),x.done?tag(x.income?'Recebido':'Pago'):tag((paid?'Parcial · ':'')+(late?'Vencido':'Em aberto')+' · '+money(x.value-paid),'warn')+btn('Liquidar','payAccount('+i+')','link')+(!paid&&!x.stockPurchase&&!x.linkedSale?btn('Cancelar','cancelAccount('+i+')','link'):'')]]
 });
 for(const x of sales().filter(x=>salePart(x,3)>0))if([true,false,!x.paid,false,false,!x.paid&&x.due<today(),x.paid][financeFilter])rows.push([esc(x.client),date(x.due),'Entrada',money(salePart(x,3)),x.paid?tag('Recebido'):btn('Liquidar','settle('+db.sales.indexOf(x)+',true)')]);
 return metrics([['Saldo atual',money(available()),'Inclui saldo inicial',2],['Recebimentos',money(s.received+s.inc),'No período',16],['Saídas',money(s.expense),'No período',7],['Saldo projetado',money(project()),'Em 30 dias',17]])+
 '<div class="grid">'+card('Gastos do período',line('Fixos',money(s.fixed))+line('Variáveis',money(s.variable))+line('Previsto',money(s.planned))+line('Liquidado dessas contas',money(s.actual))+'<details><summary>Participação por categoria</summary>'+[...s.groups].map(([k,v])=>line(esc(k),money(v)+' · '+pct(v/(s.operating||1)))).join('')+'</details>')+
 card('Compromissos',line('A pagar',money(sum(open.filter(x=>!x.income),x=>x.value)))+line('A receber',money(sum(open.filter(x=>x.income),x=>x.value)))+line('Fixos deste mês',money(base.fixed))+line('Projeção anual dos fixos',money(base.fixed*12))+'<small>Projeção se o mês atual se repetir por 12 meses.</small>')+'</div><div id="costAnchor"></div>'+costPanel()+
 card('Contas e vendas a prazo','<select aria-label="Filtrar contas" onchange="financeFilter=+this.value;render()">'+opts(filters,financeFilter)+'</select>'+table(['Lançamento','Vencimento','Tipo','Valor','Situação'],rows)+'<small>Contas de todas as datas. O resultado segue a competência e o caixa segue o pagamento.</small>')
}
function plot(a,b=[],color='var(--a)',mini=false){let max=Math.max(100,...a,...b)*1.1,W=mini?100:600,H=mini?35:221,L=mini?0:56,T=mini?1:12,R=W-(mini?0:21),B=H-(mini?1:31),x=i=>L+i*(R-L)/Math.max(1,a.length-1),y=v=>B-v*(B-T)/max,path=q=>q.map((v,i)=>(i?'L':'M')+x(i)+','+y(v)).join(' '),id='g'+uid(),step=Math.max(1,Math.ceil((a.length-1)/6));
return '<svg aria-label="Vendas diárias" class="'+(mini?'spark':'plot')+'" viewBox="0 0 '+W+' '+H+'"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".24"/><stop offset="100%" stop-color="'+color+'" stop-opacity=".01"/></linearGradient></defs>'+(mini?'':[0,1,2,3,4].map(i=>'<path stroke="var(--edge)" stroke-dasharray="4 4" d="M'+L+' '+y(max*i/4)+'H'+R+'"/><text font-size="12" fill="var(--mut)" y="'+(y(max*i/4)+4)+'" x="0">'+Math.round(max*i/400).toLocaleString('pt-BR')+'</text>').join(''))+'<path d="'+path(a)+' L'+R+','+B+' H'+L+'Z" fill="url(#'+id+')"/>'+(b.length?'<path d="'+path(b)+'" fill="none" stroke="#9dafbd" stroke-width="2" stroke-dasharray="5 5"/>':'')+'<path stroke-linejoin="round" d="'+path(a)+'" stroke="'+color+'" stroke-width="'+(mini?2:3)+'" fill="none"/>'+(mini?'':a.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(i===a.length-1?5:3)+'" fill="'+color+'"><title>'+date(today(i+1-days-endOffset))+' · '+money(v)+'</title></circle>'+((i%step===0&&i<a.length-step/2-1)||i===a.length-1?'<text x="'+x(i)+'" y="'+(H-7)+'" fill="var(--mut)" font-size="12" text-anchor="middle">'+date(today(i+1-days-endOffset))+'</text>':'')).join(''))+'</svg>'}
function metrics(items){return '<div class="stats count'+items.length+'">'+items.map(([label,n,delta,i,trend],k)=>'<div class="card metric"><div class="row"><span class="tile" style="color:'+colors[k]+';background:color-mix(in srgb,'+colors[k]+' 11%,var(--card))">'+icon(i)+'</span>'+label+'</div><strong>'+n+'</strong><div class="between">'+tag(delta,delta.startsWith('↓')?'bad':'')+(trend?plot(trend,[],colors[k],true):'')+'</div></div>').join('')+'</div>'}
function ring(s){let offset=0,methods=[...pay,'Não informado'],data=methods.map((p,i)=>sum(s.s,x=>salePart(x,i)||0)),stops=data.map((n,i)=>{let old=offset;offset+=n/(s.gross||1)*100;return (colors[i]||'#8b96a3')+' '+old+'% '+offset+'%'});return '<div class="ring" style="background:'+(s.gross?'conic-gradient('+stops+')':'var(--edge)')+'"><div><b>'+s.count+'</b><small>vendas</small></div></div>'+data.map((n,i)=>'<div class="between" style="margin-top:7px;font-size:12px"><span><i class="dot" style="background:'+(colors[i]||'#8b96a3')+'"></i>'+methods[i]+'</span><b>'+pct(n/(s.gross||1))+'</b></div>').join('')}
const titles=['Evolução das vendas','Formas de pagamento','Últimas vendas','Giro IA','Produtos mais vendidos','Meta mensal'],month=()=>sum(sales().filter(x=>x.day.slice(0,7)===today().slice(0,7)),x=>x.value);
function tip(){return allowed(3)&&low().length?'Restam '+low()[0].stock+' un. de '+esc(low()[0].name)+'. Confira o estoque antes de fazer o próximo pedido.':'A previsão de saldo para os próximos 30 dias é de '+money(project())+', considerando os lançamentos em aberto.'}
function productRanking(rows){
 const qty=new Map();
 for(const sale of rows)for(const [index,n] of sale.items)qty.set(index,(qty.get(index)||0)+n);
 return [...qty].map(([index,n])=>[db.products[index]?.name||'Item histórico',n]);
}
function widget(i,s,b){let x=[()=>'<div class="legend"><span><i class="dot" style="background:var(--a)"></i>Período atual</span><span>┄ Período anterior</span></div>'+plot(s.points,b.points),()=>ring(s),()=>salesTable(s.s.slice(0,5)),()=>'<p>'+tip()+'</p>'+btn('Perguntar ao Giro IA →','go(10)','link'),()=>productRanking(s.s).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([n,q])=>line(esc(n),q+' un.')).join(''),()=>'<h1 class="block">'+pct(month()/db.goal)+'</h1>'+bar(month()/db.goal)+money(month())+' de '+money(db.goal)][i]();
return '<section class="card w'+widthFor(i)+(i===3?' idea':'')+(editing?' edit':'')+'" '+(editing?'draggable="true" ondragstart="drag='+i+'" ondragover="event.preventDefault()" ondrop="move(drag,'+i+')"':'')+'><div class="between"><h2 class="row">'+(i===3?icon(10):'')+titles[i]+'</h2>'+(editing?'<div>'+btn('←','move('+i+',-1)','bare')+btn('Largura '+db.sizes[i],'db.sizes['+i+']=db.sizes['+i+']%3+1;render()','bare')+ib(18,'toggleWidget('+i+')','Ocultar')+'</div>':i===2&&allowed(1)?btn('Ver todas →','go(1)','link'):'')+'</div>'+x+'</section>'}
function toggleMetric(i){let h=db.hidden||[];db.hidden=h.includes(i)?h.filter(x=>x!==i):[...h,i];render()}
function toggleWidget(i){db.widgets=db.widgets.includes(i)?db.widgets.filter(n=>n!==i):[...db.widgets,i];render()}
function move(i,j){if(i==null)return;let a=db.widgets,x=a.indexOf(i),y=j<0?Math.max(0,x-1):a.indexOf(j);if(x>=0&&y>=0)a.splice(y,0,a.splice(x,1)[0]);db.arranged=true;drag=null;render()}
const title=(name,sub,actions='')=>'<div class="between title"><div><h1>'+name+'</h1><p class="sub">'+sub+'</p></div><div class="row wrap">'+actions+'</div></div>',primary=(s,a)=>btn(s,a,'primary',14);
function driveAccess(){return '<div class="between wrap card"><small>Demonstração · Dados fictícios nesta aba</small><a href="./drive.html" target="_blank" rel="noopener" style="color:inherit;font-weight:700">Usar com Google Drive ↗</a></div>'}
function home(){let s=stats(),b=stats(days),sale=allowed(1)?primary('Registrar venda','quickSale()')+btn('Resumo do dia','dailySummary()')+btn(db.shift?'Ir ao caixa':'Vendas','go(1)'):'',edit=db.role===0&&db.plan===3,admin=db.role===0,widgets=(tier().blocks||db.widgets).filter(i=>[8,8,1,10,3,9].map(allowed)[i]),delta=k=>b[k]?(s[k]>=b[k]?'↑ ':'↓ ')+pct(Math.abs(s[k]/b[k]-1))+' vs. anterior':'Sem base',intro=driveAccess()+title(admin?'Visão geral':roles[db.role],admin?tier().label+' · '+tier().summary:'Painel de demonstração · '+esc(db.store),period()+(edit?ib(19,'editing=!editing;render()','Personalizar painel'):'')+impBtn()+sale);
if(db.role===3)return intro+(allowed(3)?inventory():card("Estoque indisponível","Confira o plano e os módulos da loja."));
if(db.role===4)return intro+'<div class="grid">'+db.custom.filter(allowed).map(i=>btn(names[i],'go('+i+')','',ic[i])).join('')+'</div>';
if(db.role===1)return intro+metrics([['Minhas vendas',money(s.gross),s.count+' vendas',1],...(db.plan>=2?[['Comissão',money(Math.round(s.gross*db.comm/100)),db.comm+'%',16]]:[])])+card('Meus lançamentos',salesTable(s.s));
let data=[[db.technical?'Faturamento':'Quanto vendi',money(s.gross),delta('gross'),1,s.points.slice(-12)],[db.technical?'Resultado estimado':'Lucro estimado',money(s.profit),s.missing?'Há vendas sem custo informado':delta('profit'),16],[db.technical?'Disponibilidades':'Saldo disponível',money(available()),'Saldo atual',2],[db.technical?'Contas a receber':'A receber',money(sum(debt().filter(x=>x.income),x=>x.value)),debt().filter(x=>x.income).length+' em aberto',17]];

return intro+(allowed(2)?'<div class="row wrap title">'+btn('Custos e preços','openCosts()')+'<small>Recebido '+money(s.received+s.inc)+' · Saídas '+money(s.expense)+' · A pagar '+money(sum(debt().filter(x=>!x.income),x=>x.value))+'</small></div>':'')+(editing?'<div class="row wrap title">'+data.map((x,i)=>btn(((db.hidden||[]).includes(i)?'+ ':'✓ ')+x[0],'toggleMetric('+i+')')).join('')+titles.map((x,i)=>btn((db.widgets.includes(i)?'✓ ':'+ ')+x,'toggleWidget('+i+')')).join('')+btn('Concluir','editing=false;render()','primary')+'</div>':'')+metrics(tier().metrics.filter(i=>db.plan!==3||!(db.hidden||[]).includes(i)).map(i=>data[i]))+(db.plan===0?(allowed(2)?'<div class="row wrap title">'+btn('Despesa','account(0)','',14)+btn('Recebimento','account(1)','',14)+'</div>':''):'<div class="row wrap title">'+(allowed(2)?btn('Despesa','account(0)','',14)+btn('Recebimento','account(1)','',14):'')+(allowed(3)?btn('Produto','product()','',14)+'':'')+(allowed(10)?btn('Giro IA','go(10)','link',10):'')+'</div>')+'<div class="widgets">'+widgets.map(i=>widget(i,s,b)).join('')+'</div>'}
function alerts(){show('Alertas',(allowed(3)&&db.stockAlert!==false?low():[]).map(p=>line(esc(p.name),p.stock+' un.')).join('')+debt().filter(x=>db.bills!==false&&x.day<=today(7)).map(x=>line((x.day<today()?'Vencida · ':'')+esc(x.name)+' · '+date(x.day),money(x.value))).join('')||'Tudo em dia.')}
const total=()=>sum(cart,([j,q])=>db.products[j].price*q),detail=()=>cart.map(([j,q])=>q+' × '+db.products[j].name).join(', ');
function quote(){if(!cart.length)return notify('Selecione um item');db.orders.push({items:structuredClone(cart),name:detail()});cart=[];render()}
function loadOrder(i){if(cart.length)return notify('Conclua o pedido atual primeiro');cart=db.orders[i].items;db.orders.splice(i,1);render()}
function inventory(){return operationPanel()+card('Produtos e serviços','<div class="row wrap block">'+primary('Cadastrar','product()')+impBtn(3)+'</div>'+table(['Item','Detalhe','Custo','Preço','Saldo','Ação'],db.products.flatMap((p,i)=>p.inactive?[]:[[esc(p.name),esc(p.detail),money(p.cost),money(p.price),p.service?'Serviço':tag(p.stock+' un.',p.stock<=(p.minimum??5)?'warn':''),btn('Ajustar','product('+i+')','link')+btn('Desativar','toggleItem('+i+')','link')]]))+archivedItems())}
function product(i){let p=db.products[i]||{};form('Produto ou serviço',field('Nome','name',p.name)+field(['Validade ou lote','Duração','Cor e tamanho','Depósito','Detalhes'][db.seg],'detail',p.detail,'text','')+num('Preço','price',p.price/100||'',.01)+num('Custo unitário','cost',p.cost/100||0)+num('Saldo em estoque','stock',p.stock||0,0,1)+num('Mínimo para reposição','minimum',p.minimum??5,0,1)+check('Serviço sem baixa de estoque','service',p.service??db.seg===1),f=>{if(cart.some(x=>x[0]===i))return 'Retire o item do pedido antes de ajustar.';if(i!=null)(db.priceLog??=[]).unshift({name:p.name,price:p.price,cost:p.cost,at:new Date().toISOString()});db.products[i??db.products.length]={...p,...f,minimum:+f.minimum,price:cash(f.price),cost:cash(f.cost),stock:+f.stock,service:!!f.service}})}
function download(s,name){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',s],{type:'text/csv;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function listAdd(){let i=page;form('Adicionar em '+names[i],field(i===4?'Pedido e destino':'Nome','name')+(i===11?select('Cargo','r',roles.slice(1,5)):field(i===4?'Prazo':i===13?'Data e horário':'Contato ou observação','detail','',i===4?'date':i===13?'datetime-local':'text')),f=>{if(i===11&&db.lists[11].length+1>=limits[db.plan])return 'Cota de usuários atingida.';db.lists[i].push({name:f.name,detail:i===11?roles[+f.r+1]:f.detail,stage:0})})}
function listing(){let i=page;return card(names[i],db.lists[i].map((x,j)=>line(esc(x.name)+'<br><small>'+esc(x.detail)+'</small>',(i===4?btn(['Separar','Despachar','Confirmar entrega','Entregue ✓'][x.stage],'db.lists[4]['+j+'].stage=Math.min(3,'+(x.stage+1)+');render()'):'')+btn('Remover','removeRow('+i+','+j+')','bare'))).join('')||'<p class="sub">Comece adicionando um registro.</p>')+(i===11?btn('Permissões do perfil personalizado','permissions()'):'')}
function removeRow(i,j){if(confirm('Remover da prévia?')){db.lists[i].splice(j,1);render()}}
function permissions(){form('Perfil personalizado',names.map((n,i)=>i>0&&i<11?check(n,'m'+i,db.custom.includes(i)):'').join(''),f=>{db.custom=Object.keys(f).map(k=>+k.slice(1))})}
function terminal(){form('Cadastrar terminal de teste',field('Operadora e identificação','name')+num('Taxa (%)','rate',2.5),f=>{if(db.terminals.length>=term[db.plan])return 'Limite do plano atingido.';if(+f.rate>100)return 'Taxa inválida.';db.terminals.push(f)})}
function reconcile(){if(!db.terminals.length)return notify('Cadastre um terminal de teste.');let cards=stats().s.filter(x=>salePart(x,1)>0&&!db.fees.some(f=>f.id===x.id));if(!cards.length)return notify('Sem venda pendente no período');form('Conferir linha do extrato',select('Terminal','t',db.terminals.map(t=>t.name))+select('Venda','s',cards.map(x=>date(x.day)+' · '+x.name+' · '+money(salePart(x,1))))+num('Taxa cobrada (R$)','fee',0)+num('Depósito (R$)','deposit',0),f=>{let x=cards[f.s],t=db.terminals[f.t];db.fees.unshift({id:x.id,name:t.name,value:salePart(x,1),delta:cash(f.deposit)+cash(f.fee)-salePart(x,1),fee:cash(f.fee),expected:Math.round(t.rate*salePart(x,1)/100)})})}
function machines(){return card('Terminais • '+db.terminals.length+' de '+term[db.plan],db.terminals.map(t=>line(esc(t.name),t.rate+'%')).join('')+'<p class="sub">Conferência manual de extrato. Nenhuma cobrança é enviada à operadora.</p>')+card('Conciliação',table(['Terminal','Venda','Taxa real','Taxa prevista','Diferença no repasse'],db.fees.map(x=>[esc(x.name),money(x.value),money(x.fee),money(x.expected),money(x.delta)])))}
function report(){let s=stats();return '<div class="grid">'+card('Resultado simplificado',line('Vendas antes dos descontos',money(s.gross+sum(s.s,x=>x.discount||0)))+line('Descontos e devoluções',money(s.deductions+sum(s.s,x=>x.discount||0)))+line('Impostos sobre vendas',money(s.taxes))+line('Receita líquida',money(s.gross-s.taxes-s.deductions))+line('Custo dos itens',money(s.cost))+line('Outros gastos variáveis',money(s.variable-s.taxes-s.deductions))+line('Margem de contribuição',money(s.contribution))+line('Gastos fixos',money(s.fixed))+line('Resultado operacional',money(s.contribution-s.fixed))+line('Outras receitas',money(s.other))+line('Resultado estimado',money(s.profit))+(s.missing?'<small>Há vendas sem custo informado. O resultado pode estar acima do real.</small>':'')+line('Ticket médio',money(s.gross/(s.count||1))))+widget(1,s)+ '</div>'+card('Vendas diárias',plot(s.points))}
function exportReport(){download('data;valor;pagamento\n'+stats().s.map(x=>x.day+';'+(x.value/100).toFixed(2).replace('.',',')+';'+saleLabel(x)).join('\n'),'vendas.csv')}
function goal(){form('Planejamento',num('Meta de vendas do mês','v',db.goal/100,1)+(db.plan>=2?num('Comissão (%)','c',db.comm):''),f=>{if(+f.c>100)return 'Revise a comissão.';db.goal=cash(f.v);if(f.c!==undefined)db.comm=+f.c})}
function plan(){return card('Meta de vendas mensais',bar(month()/db.goal)+line('Realizado',money(month()))+line('Falta vender',money(Math.max(0,db.goal-month())))+line('Previsão de saldo em 30 dias',money(project())))+(db.plan===0?'':card('Simular contratação','<p class="sub">Custo mensal total informado, com receitas constantes. Simulação sem alterações no caixa.</p><div class="row wrap block"><input aria-label="Custo mensal" type="number" min="0" id="hire" value="2000" oninput="simulate()">'+btn('Calcular','simulate()')+'</div><div id="sim"></div>'))}
function simulate(){if(!$('hire').checkValidity())return;$('sim').innerHTML=line('Resultado dos últimos 30 dias com esse custo',money(stats30()-cash($('hire').value)))}
function stats30(){return stats(0,30,0).profit}
function ai(){return card('Giro IA · Prévia orientada por regras','<p class="sub">Respostas locais baseadas nos dados fictícios dos últimos '+days+' dias. Sem modelo conectado.</p><div class="row wrap block">'+['Estou tendo lucro?','O que repor?','Quanto falta para a meta?','Previsão de saldo','Como cadastrar uma despesa?','Por que as vendas mudaram?','Posso contratar?','Qual a maior taxa?'].map((x,i)=>btn(x,'answer('+i+')')).join('')+'</div><div class="row block"><input id="question" placeholder="Sua pergunta" style="flex:1" onkeydown="if(event.key===\'Enter\')answer()">'+btn('Perguntar','answer()','primary')+'</div><p id="reply" class="block">'+tip()+'</p>','idea')}
function answer(i){let s=stats(),b=stats(days),x=[/lucro|resultado/,/estoque|repor|comprar/,/meta/,/saldo|gastar/,/despesa/,/vend/,/contrat/,/taxa|maquin/];i=i??x.findIndex(r=>r.test($('question').value.toLowerCase()));$('reply').textContent=['Resultado estimado de '+money(s.profit)+' após custos e despesas registradas, antes de ajustes fiscais.',low().map(p=>p.name+' • '+p.stock+' un.').join(', ')||'Nenhum item com cinco unidades ou menos.',money(Math.max(0,db.goal-month()))+' para atingir a meta mensal.',money(project())+' em 30 dias com os lançamentos atuais, sem novas vendas.','Abra Financeiro, escolha Despesa e preencha valor e data.',s.count+' vendas contra '+b.s.length+' no período anterior. Variação bruta de '+money(s.gross-b.gross)+'. Compare o ticket médio em Relatórios.','Abra Planejamento para simular o custo. Resultado estimado em 30 dias passados de '+money(stats30())+'.',db.terminals.length?'Maior taxa cadastrada de '+Math.max(...db.terminals.map(t=>+t.rate))+'%.':'Cadastre uma maquininha para comparar.'][i]||'Escolha uma das perguntas disponíveis nesta prévia.'}
function setup(planChoice=db.plan){form('Configurar meu negócio','<p class="sub">A escolha de um novo segmento substitui os exemplos desta aba por um catálogo próprio. Você pode ajustar os módulos depois.</p>'+select('Qual é a sua atividade?','s',segments,db.seg)+field('Nome da empresa (opcional)','company','','text','maxlength="50"')+select('Porte','size',['Autônomo / MEI','Microempresa','Pequena empresa','Média empresa'],db.size||0)+num('Pessoas da equipe','team',db.team||1,1,1)+num('Unidades','branches',db.branches||1,1,1)+select('Experiência em gestão','level',['Estou começando','Uso planilhas','Já utilizo um sistema'],db.level||0)+select('Como quer ler os indicadores?','tech',['Linguagem simples','Termos técnicos'],+db.technical)+select('Plano para experimentar','p',plans,planChoice)+btn('Pular e explorar','modal.close();go(0)','bare'),f=>{if(+f.s!==db.seg){if(db.shift)return 'Feche o turno antes de trocar de segmento.';if(!confirm('Substituir os dados de exemplo desta aba?'))return 'Configuração mantida.';db={...seed(+f.s),theme:db.theme};cart=[]}if(db.terminals.length>term[f.p])return 'A quantidade de terminais excede o plano.';db.store=f.company.trim()||db.store;db.size=+f.size||0;db.team=+f.team||1;db.branches=+f.branches||1;db.level=+f.level||0;db.technical=!!+f.tech;db.role=0;db.plan=+f.p;page=0;editing=false},'Abrir painel')}
function config(){form('Preferências',field('Empresa','name',db.store,'text','required maxlength="50"')+select('Tema','theme',['Claro','Escuro','Automático'],db.theme)+select('Cor de destaque','accent',['Verde GiroZelo','Azul'],db.accent)+select('Plano simulado','p',plans,db.plan)+check('Termos técnicos','technical',db.technical)+check('Exigir cliente nas vendas','mandatory',db.mandatory)+'<b>Módulos visíveis</b>'+names.map((x,i)=>i&&i<14&&i!==12?check(x,'m'+i,db.enabled[i]):'').join(''),f=>{if(!f.m1&&(db.shift||cart.length))return 'Finalize o pedido e o turno antes de desativar vendas.';if(db.terminals.length>term[f.p])return 'A quantidade de terminais excede o plano.';Object.assign(db,{theme:+f.theme,accent:+f.accent,store:f.name,plan:+f.p,technical:!!f.technical,mandatory:!!f.mandatory,enabled:names.map((_,i)=>!!f['m'+i])})})}
function logo(input){let file=input.files[0];if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>150000)return notify('Use PNG, JPG ou WebP até 150 KB');let r=new FileReader();r.onload=()=>{db.logo=r.result;render()};r.readAsDataURL(file)}
function settings(){return '<div class="grid">'+card('Minha empresa',line(esc(db.store),segments[db.seg])+line('Plano',plans[db.plan])+line('Armazenamento promocional previsto',space[db.plan])+line('Preço durante o lançamento',money(0))+line('Referência comercial futura',money(prices[db.plan])+' / mês')+line('Preço anual futuro',money(annual[db.plan])+' / ano')+'<div class="stack block">'+btn('Alterar segmento','setup()')+'<label>Marca da empresa<input type="file" accept="image/png,image/jpeg,image/webp" onchange="logo(this)"></label>'+btn('Remover marca','delete db.logo;render()')+'</div>')+card('Simular lojas adicionais','<p class="sub">Cálculo ilustrativo sem cobrança.</p><select class="block" onchange="this.nextElementSibling.textContent=money(prices[db.plan]+this.value*extra[db.plan])">'+[0,1,2,3,4].map(i=>'<option value="'+i+'">'+(i+1)+' loja(s)</option>').join('')+'</select><h2 class="block">'+money(prices[db.plan])+'</h2><small>Por mês · '+money(extra[db.plan])+' por loja adicional</small>')+'</div>'+card('Experiência',line('Prévia comercial',btn('Ver apresentação','go(20)'))+line('Simular perfil',btn('Trocar','who()'))+line('Forma de uso',btn('Organizar menu','simpleProfile()'))+line('Primeiros passos',btn('Checklist','showChecklist()'))+line('Privacidade e ajuda',btn('Abrir','demoPrivacy()'))+line('Empresa sem exemplos',btn('Começar do zero','emptyStore()'))+line('Dados desta aba',btn('Restaurar exemplos','resetAll()')))}
function resetAll(){if(db.shift)return notify('Feche o turno antes de restaurar.');if(confirm('Descartar as alterações desta aba?')){db=seed();cart=[];go(0)}}
function adminAdd(k){form('Novo registro',field('Descrição','v'),f=>{db[k].push(f.v)})}
function admin(){let active=db.admin.filter(x=>x[2]);return metrics([['Empresas',db.admin.length,active.length+' ativas',6],['Receita mensal',money(0),'Lançamento gratuito',2],['Armazenamento','1,8 GB','Uso simulado',3],['Custo de IA','R$ 18,40','Neste mês',10]])+card('Assinaturas · simulação',table(['Empresa','Plano','Usuários ativos','Pagamento','Acesso'],db.admin.map(([n,p,v],i)=>[n,p,v?[4,2,3][i]:0,v?'Gratuito':'Inativo',btn(v?'Suspender':'Reativar','db.admin['+i+'][2]=1-'+v+';render()')])))+'<div class="grid">'+['tickets','staff','codes','errors'].map((k,i)=>card(['Suporte','Equipe GiroZelo','Cupons e campanhas','Erros'][i],db[k].map((v,j)=>line(esc(v),btn('Remover',"db."+k+".splice("+j+",1);render()",'bare'))).join('')+btn('Adicionar',"adminAdd('"+k+"')",'link'))).join('')+'</div>'+card('Recursos',line('Giro IA • empresas de exemplo',btn(db.features?'Ativado':'Desativado','db.features=!db.features;render()')))}
function landing(){return '<header>'+brand()+btn('Entrar em modo de teste','who()')+'</header><main><div class="hero"><div><h1>Seu negócio, do balcão ao fechamento.</h1><p>Registre vendas, acompanhe o estoque e veja quanto sobra no fim do mês.</p><div class="row wrap">'+btn('Configurar meu negócio','setup()','primary')+btn('Abrir demonstração','db.role=0;go(0)','bare')+'</div></div>'+card('Vendas no período','<h1>'+money(stats().gross)+'</h1>'+plot(stats().points))+'</div><h1 style="margin:32px 0 16px">Escolha seu plano de teste</h1><div class="stats">'+plans.map((p,i)=>card(p,'<h2 class="block">'+money(0)+' no lançamento</h2><small>Referência futura '+money(prices[i])+' / mês · '+money(annual[i])+' / ano</small><p class="sub">'+limits[i]+' usuário(s) · '+space[i]+'<br>'+term[i]+' maquininha(s)</p><p class="item">'+tiers[i].summary+'</p>'+btn('Experimentar','setup('+i+')','link'))).join('')+'</div><small>Lançamento gratuito previsto · Cotas promocionais de homologação · Nenhuma conta é criada aqui.</small></main>'}
function view(){if(!page)return home();let p=page,act=({1:period(),2:period()+impBtn(2)+primary('Despesa','account(0)')+primary('Recebimento','account(1)'),7:period()+primary('Terminal','terminal()')+btn('Conferir','reconcile()'),8:period()+btn('Exportar CSV','exportReport()'),9:btn('Editar meta','goal()'),10:period(),12:btn('Preferências','config()','primary')})[p]||(db.lists[p]?impBtn(p)+primary('Adicionar','listAdd()'):'');let body=({1:pdv,2:finance,3:inventory,7:machines,8:report,9:plan,10:ai,12:settings,14:admin})[p]||listing;return title(names[p],p===14?'Control Center de demonstração · Sem acesso administrativo real':esc(db.store)+' · '+segments[db.seg],act)+'<div class="stack">'+body()+'</div>'}
if(location.protocol==='https:'&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notify('Modo offline indisponível'));

function impBtn(moduleId){
 const choices=[[1,'vendas'],[3,'estoque'],[2,'contas'],[5,'clientes'],[6,'fornecedores']];
 const choice=choices.find(([id])=>(moduleId==null||moduleId===id)&&allowed(id));
 if(db.plan===0||!choice)return '';
 return btn(moduleId?'Importar':'Importar dados',"importer('"+choice[1]+"')",'import-action',3);
}
function emptyStore(){
 if(db.role!==0||db.shift)return notify('Feche o turno antes de começar.');
 if(!confirm('Apagar todos os registros desta simulação e começar com saldo zero? Essa ação não pode ser desfeita.'))return;
 const fresh=seed(db.seg);
 for(const k of ['store','theme','plan','logo','technical','mandatory','accent','enabled','fav','custom','sizes','widgets','hidden'])if(k in db)fresh[k]=db[k];
 db={...fresh,products:[],sales:[],accounts:[],opening:0,lists:{4:[],5:[],6:[],11:[],13:[]}};
 cart=[];go(0);notify('Empresa vazia. Comece pelo cadastro dos produtos.');
}

function showChecklist(){
 const checks=[['Configurar empresa',!!db.team,'setup()'],['Cadastrar produtos ou serviços',!!db.products.length,'go(3)'],['Registrar primeira venda',!!db.sales.length,'go(1)'],['Revisar contas',!!db.accounts.length,'go(2)']];
 show('Primeiros passos',checks.filter((_,i)=>i===0||allowed([12,3,1,2][i])).map(([label,done,action])=>line(label,done?tag('Preenchido'):btn('Configurar','modal.close();'+action))).join('')+'<small>Checklist da demonstração. Nenhuma conta real é criada.</small>');
}
function demoPrivacy(){
 show('Privacidade e ajuda','<p class="sub">Os dados desta demonstração ficam nesta aba e não são enviados ao servidor. Use somente dados fictícios.</p>'+line('Envio de dados ao Drive','Desativado')+line('Marketing e análise opcional','Desativados')+line('IA externa','Desativada')+line('Importações','CSV e XLSX sem fórmulas')+'<p class="sub">A Central de Privacidade e o suporte de produção serão ligados à identidade real.</p>');
}

function manualRefresh(){
 if(modal.open)return;
 const fields=Array.from(root.querySelectorAll('main input:not([type=file]),main textarea')).map(e=>[e.id,e.name,e.value,e.checked]);
 const y=window.scrollY;render();
 root.querySelectorAll('main input:not([type=file]),main textarea').forEach((e,i)=>{const v=fields[i];if(v&&v[0]===e.id&&v[1]===e.name){e.value=v[2];e.checked=v[3]}});
 window.scrollTo(0,y)
}
function openCosts(){go(2);document.getElementById('costAnchor')?.scrollIntoView()}

function toggleItem(i){
 const p=db.products[i];if(!allowed(3)||!p)return;
 if(cart.some(([j])=>j===i)||db.orders.some(o=>o.items.some(([j])=>j===i)))return notify('Retire o item dos pedidos antes de desativar.');
 if(confirm(p.inactive?'Reativar este item?':'Desativar sem excluir o histórico?')){p.inactive=!p.inactive;render()}
}
function archivedItems(){
 const rows=db.products.map((x,i)=>x.inactive?line(esc(x.name),btn('Reativar','toggleItem('+i+')')):'').join('');
 return (rows?'<details><summary>Itens desativados</summary>'+rows+'</details>':'')+(db.priceLog?.length?'<details><summary>Preços e custos anteriores</summary>'+db.priceLog.map(r=>line(esc(r.name)+' · '+new Date(r.at).toLocaleDateString('pt-BR'),money(r.price)+' / custo '+money(r.cost))).join('')+'</details>':'')
}
function simpleProfile(){
 const modes=['Essencial','Comercial','Avançada'];
 form('Organizar meu menu',select('Forma de uso','mode',modes,db.usage??1)+
 '<small>Essencial prioriza vendas e finanças. Comercial inclui catálogo e clientes. Avançada mostra todos os módulos do plano. Ajuste depois em Preferências.</small>'+
 check('Exibir caixa detalhado','counter',db.counter!==false)+check('Lembrar contas próximas e vencidas','bills',db.bills!==false)+check('Avisar sobre estoque baixo','stock',db.stockAlert!==false),f=>{
 if((db.shift||cart.length)&&!f.counter)return 'Finalize o turno e o pedido antes de esconder o caixa.';
 db.usage=+f.mode;db.counter=!!f.counter;db.bills=!!f.bills;db.stockAlert=!!f.stock;
 db.enabled=names.map((_,i)=>db.usage===2||[0,1,2,8,9,12].includes(i)||db.usage===1&&[3,5,6,7,11].includes(i))
 })
}
