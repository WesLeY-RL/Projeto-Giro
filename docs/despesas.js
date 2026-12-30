// Valores em centavos. As parcelas são as próprias contas, sem uma segunda saída pelo contrato.
const Gasto=(()=>{
 const types=['Compra à vista ou conta única','Conta recorrente','Compra parcelada','Financiamento','Empréstimo ou dívida']
 const kinds=['variable','fixed','mixed','investment','debt','withdraw','distribution','transfer','included','interest']
 const labels=['Variável','Fixa','Parte fixa e parte variável','Investimento','Devolução de empréstimo','Retirada pessoal','Distribuição de lucros','Transferência interna','Custo já incluído na venda','Juros e encargos financeiros']
 const extra=['Materiais','Fornecedores','Veículo','Máquinas','Equipamentos','Imóvel','Empréstimo','Impostos','Taxas','Investimentos']
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
 const real=n=>(n/100).toFixed(2).replace('.',',')
 const amount=(s,zero=false)=>{const n=posCents(s);assert(Number.isSafeInteger(n)&&n>=(zero?0:1)&&n<=1e12,'Confira os valores em reais, com até duas casas decimais.');return n}
 const count=(v,min=1,max=600)=>{const n=Number(v);assert(Number.isInteger(n)&&n>=min&&n<=max,'Informe uma quantidade inteira entre '+min+' e '+max+'.');return n}
 const day=(v,past=false)=>{assert(validSaleDate(v)&&(!past||v<=today()),past?'Informe uma data de pagamento até hoje.':'Confira as datas.');return v}
 const split=(n,i,total)=>Math.floor(n/total)+(i<n%total?1:0)
 const principal=x=>x.value-(x.fee||0)
 const remaining=x=>x.value-applied(x)
 const owed=x=>Math.min(principal(x),remaining(x))
 const cashField=(label,key,value='',required=false)=>posMoneyInput(label,key,value,required?'required':'')
 const dateField=(label,key,d,paid=false)=>field(label,key,d,'date','required'+(paid?' max="'+today()+'"':''))
 const list=values=>[...new Set(values.filter(Boolean))].map(x=>'<option value="'+esc(x)+'"></option>').join('')
 const frequency=(i=3,d=30)=>select('Frequência','cycle',cycles.slice(1),i-1)+'<div data-custom>'+num('A cada quantos dias?','interval',d,1,1)+'</div>'
 function timing(f){const cycle=count(+f.cycle+1,1,7),interval=cycle===7?count(f.interval,1,3650):30;return {cycle,interval}}
 function charge(total,down,n,f){
  const base=total-down
  assert(base>=n,'A entrada deve deixar pelo menos um centavo por parcela.')
  const charges=amount(f.charges,true),interest=amount(f.interest,true)
  const agreed=f.each?amount(f.each)*n:base+interest+charges
  assert(Number.isSafeInteger(agreed)&&agreed>=base+charges&&(!f.each||!f.interest||agreed===base+charges+interest),'Confira o valor das parcelas. Juros e encargos já devem estar incluídos na parcela informada.')
  return {base,agreed,charges,interest:agreed-base-charges}
 }
 function terms(common,info,n,first,t){
  return Array.from({length:n},(_,i)=>{
   const value=split(info.agreed,i,n),fee=value-split(info.base,i,n),due=day(dueDate(first,t.cycle,i,t.interval))
   return {...common,...t,id:uid(),part:i+1,totalParts:n,day:due,value,fee,expected:value-fee,done:false,payments:[]}
  })
 }
 function build(f){
  const mode=count(f.mode,0,4),repeat=mode===1,loan=mode>=2,kind=mode===4?'debt':kinds[f.kind]
  const value=amount(f.value),first=day(f.day),date0=day(f.competence||first)
  const n=mode?count(f.count,repeat?2:1):1,t=mode?timing(f):{cycle:0,interval:30}
  const fixed=kind==='mixed'?amount(f.fixed):0
  assert(kind&&f.name.trim()&&(!loan||['fixed','variable','debt','investment','included'].includes(kind)),'Informe a descrição e a finalidade da compra.')
  assert(fixed<value,'A parte fixa precisa ser menor que o total.')
  const common={series:uid(),name:f.name.trim(),kind,category:f.category?.trim()||'Outros',vendor:f.vendor?.trim()||'',method:f.method,unit:f.unit,note:f.note,mode,income:false,competence:date0}
  let rows,info
  if(loan){
   const down=amount(f.down,true)
   info=charge(value,down,n,f)
   rows=terms(common,info,n,first,t)
   if(down)rows.unshift({...common,id:uid(),part:0,totalParts:n,value:down,day:day(f.downDay),fee:0,done:false,payments:[]})
   rows[0].contract={...info,down,total:value}
  }else{
   const expected=f.expected?amount(f.expected):value
   rows=Array.from({length:n},(_,i)=>({...common,...t,id:uid(),value,fixed,expected,estimate:repeat&&+f.estimate===1,day:day(dueDate(first,t.cycle,i,t.interval)),competence:day(dueDate(date0,t.cycle,i,t.interval)),done:false,payments:[]}))
  }
  const pay=(x,v,d)=>{assert(v<=x.value,'O pagamento excede o valor da conta.');x.payments=[{value:v,day:day(d,true)}];x.done=v===x.value}
  const start=loan&&rows[0].part===0?1:0
  if(start&&f.downPaid)pay(rows[0],rows[0].value,f.downDay)
  const paid=mode?count(f.paid||0,0,n):0
  for(let j=0;j<paid;j++){const x=rows[start+j];pay(x,x.value,x.day)}
  const next=rows[start+paid]
  if(next){
   next.scheduled=+f.state===3
   if(+f.state===1)pay(next,next.value,f.paidDay)
   if(+f.state===2){const v=amount(f.partial);assert(v<next.value,'Para pagar o total, escolha Já paga.');pay(next,v,f.paidDay)}
  }
  return {rows,info}
 }
 function commit(rows,message){
  assert(allowed(2)&&loaded&&!conflict,'Acesso indisponível. Reabra a empresa.')
  const next={...db,accounts:rows}
  assert(new Blob([JSON.stringify(next)]).size<=Math.min(capacity,3999500),'Limite de armazenamento atingido. Nenhuma alteração aplicada.')
  db=next;modal.close();refresh();notify(message)
 }
 function dialog(title,body,action,save){
  show(title,'<form id="gzExpense" class="stack">'+body+'<small class="bad" id="err" role="alert"></small><button class="primary">'+action+'</button></form>')
  const el=$('gzExpense'),data=()=>Object.fromEntries(new FormData(el))
  el.onsubmit=e=>{e.preventDefault();try{save(data())}catch(err){$('err').textContent=err.message}}
  return {el,data}
 }
 function toggle(el,selector,on){
  el.querySelectorAll(selector).forEach(box=>{box.hidden=!on;box.querySelectorAll('input,select').forEach(e=>e.disabled=!on)})
 }
 function open(copy){
  if(!allowed(2))return
  const prev=db.accounts[copy],recent=[],suppliers=[],cats=[]
  const source=prev?.totalParts?related(prev).find(r=>r.contract&&r.totalParts===prev.totalParts)?.contract:null
  for(let i=0;i<db.accounts.length&&recent.length<8;i++){
   const x=db.accounts[i];if(x.cancel||x.income)continue
   if(x.vendor)suppliers.push(x.vendor)
   if(!x.linkedSale&&!x.stockPurchase&&!recent.some(y=>y.name===x.name))recent.push({...x,index:i})
  }
  for(const x of activeAccounts())if(!x.income&&x.category)cats.push(x.category)
  const use=recent.length?'<select aria-label="Reaproveitar despesa" onchange="if(this.value)Gasto.open(+this.value)"><option value="">Usar uma despesa anterior…</option>'+recent.map(x=>'<option value="'+x.index+'">'+esc(x.name)+'</option>').join('')+'</select>':''
  const heading=(n,text)=>'<h3><span>'+n+'</span> '+text+'</h3>'
  const type=prev?.mode??(prev?.cycle?1:0)
  const {el,data}=dialog('Nova despesa',
   heading(1,'O que você está pagando?')+use+
   field('Descrição','name',prev?.name||'','text','required maxlength="100" placeholder="Ex. Aluguel, energia ou material" list="gzNames"')+'<datalist id="gzNames">'+list([...categories,...extra])+'</datalist>'+
   '<div class="exPair">'+select('Como vai pagar?','mode',types,type)+select('Tipo de gasto','kind',labels,Math.max(0,kinds.indexOf(prev?.kind)))+'</div>'+
   field('Categoria','category',prev?.category||'','text','list="gzCats" maxlength="60" placeholder="Escolha ou escreva uma nova"')+'<datalist id="gzCats">'+list([...cats,...categories,...extra])+'</datalist>'+
   heading(2,'Quanto custa?')+cashField('Valor total','value',source?real(source.total):prev&&!prev.totalParts?real(prev.value):'',true)+
   '<div id="gzMixed">'+cashField('Parte fixa','fixed',prev?.fixed?real(prev.fixed):'',true)+'</div>'+
   '<div id="gzLoan" class="stack">'+cashField('Entrada','down',source?real(source.down):'')+'<div id="gzDown">'+dateField('Data da entrada','downDay',today())+check('Entrada já paga','downPaid',true)+'</div>'+
   '<b id="financed"></b>'+cashField('Parcela contratada, com juros (opcional)','each',source&&source.agreed%prev.totalParts===0?real(source.agreed/prev.totalParts):'')+
   '<details><summary>Juros e encargos</summary>'+cashField('Juros totais','interest',source?real(source.interest):'')+cashField('Outros encargos totais','charges',source?real(source.charges):'')+'<small>Sem valor de parcela, somamos os custos ao principal. Se informar a parcela, use o valor final combinado.</small></details></div>'+
   '<div id="gzRepeat">'+select('Valor por ocorrência','estimate',['Fixo','Variável · ajustar ao receber a conta'],prev?.estimate?1:0)+'</div>'+
   heading(3,'Como e quando será pago?')+
   dateField('Vencimento','day',today())+
   '<div id="gzMulti" class="stack"><div class="exPair">'+num('Quantidade','count',prev?.totalParts||12,1,1)+frequency(prev?.cycle||3,prev?.interval)+'</div>'+
   num('Quantas já foram pagas no vencimento?','paid',0,0,1)+'<small>Para pagamentos em datas diferentes, registre cada um no cronograma.</small></div>'+
   '<div id="gzStatus">'+select('Situação','state',['Pendente','Já paga','Parcialmente paga','Programada'],1)+'</div><div id="gzPartial">'+cashField('Já pago','partial','',true)+'</div><div id="gzPaid">'+dateField('Data do pagamento','paidDay',today(),true)+'</div>'+
   '<div id="gzAcq">'+dateField('Data da compra ou contrato','competence',today())+'<small>Gastos operacionais entram no resultado na compra. Investimentos e principal da dívida afetam só o caixa. Juros seguem os vencimentos.</small></div>'+
   '<details><summary>Fornecedor e outros detalhes</summary>'+field('Fornecedor','vendor',prev?.vendor||'','text','list="gzVendors" maxlength="80"')+'<datalist id="gzVendors">'+list([...suppliers,...(db.lists[6]||[]).map(x=>x.name)])+'</datalist>'+
   '<div id="gzOptional">'+field('Mês de referência · escolha uma data','competence','','date','')+cashField('Valor previsto','expected')+'</div>'+
   field('Unidade','unit',prev?.unit||'','text','maxlength="80"')+field('Pagamento por','method',prev?.method||'','text','maxlength="50"')+field('Observações','note','','text','maxlength="240"')+'</details><div id="gzPreview" aria-live="polite"></div>',
   'Salvar despesa',f=>{
    const {rows}=build(f),keys=new Set(activeAccounts().filter(x=>!x.income).map(x=>JSON.stringify([x.day,x.name,x.value,x.vendor||''])))
    assert(!rows.some(x=>keys.has(JSON.stringify([x.day,x.name,x.value,x.vendor]))),'Já existe um lançamento igual. Confira data, descrição e fornecedor.')
    financeFilter=0;cursor=0;search='';commit(rows.concat(db.accounts),rows.length===1?'Despesa registrada':rows.length+' lançamentos registrados')
   })
  const c=el.elements;let auto=!prev,autoCat=!prev,payDate=true,previewTimer
  function update(e){
   const m=+c.mode.value,loan=m>=2,target=e?.target
   if(target===c.category)autoCat=false
   if(target===c.kind)auto=false
   if(target===c.paidDay)payDate=false
   if(target===c.name||target===c.mode){
    const name=c.name.value.toLocaleLowerCase().trim()
    const guess=[...extra,...categories].find(x=>name.length>=3&&(name.includes(x.toLowerCase())||x.toLowerCase().startsWith(name)))
    if(autoCat)c.category.value=guess||''
    if(auto)c.kind.value=m===4?4:m===3?3:fixedNames.includes(guess)&&!variableNames.includes(guess)?1:0
   }
   if(target===c.mode)c.state.value=m?0:1
   if(target===c.day){
    if(payDate)c.paidDay.value=c.day.value<=today()?c.day.value:today()
    if(c.day.value>today()&&+c.state.value===1)c.state.value=3
   }
   for(const o of c.kind.options)o.disabled=loan&&![0,1,3,4,8].includes(+o.value)
   if(m===4)c.kind.value=4
   else if(c.kind.selectedOptions[0]?.disabled)c.kind.value=0
   c.kind.disabled=m===4
   c.value.parentElement.firstChild.nodeValue=m===1?'Valor por ocorrência (R$)':m===4?'Principal da dívida (R$)':'Valor total (R$)'
   c.day.parentElement.firstChild.nodeValue=m?'Primeiro vencimento':'Vencimento'
   c.state.parentElement.firstChild.nodeValue=m?'Situação da próxima parcela ou conta':'Situação'
   const hasNext=!m||+c.paid.value<+c.count.value
   for(const [id,on] of Object.entries({Mixed:+c.kind.value===2,Loan:loan,Down:loan&&posCents(c.down.value)>0,Repeat:m===1,Multi:!!m,Acq:loan,Optional:!loan,Status:hasNext,Partial:hasNext&&+c.state.value===2,Paid:hasNext&&[1,2].includes(+c.state.value)}))toggle(el,'#gz'+id,on)
   toggle(el,'[data-custom]',!!m&&+c.cycle.value===6)
   $('financed').textContent='Valor financiado · '+money(Math.max(0,posCents(c.value.value)-posCents(c.down.value))||0)
   const out=$('gzPreview');out.textContent=''
   clearTimeout(previewTimer)
   if(!m||!c.value.value)return
   previewTimer=setTimeout(()=>{
   if(!el.isConnected)return
   try{
    const {rows,info}=build(data())
    out.innerHTML=line('Total',money(sum(rows,x=>x.value)))+line('Falta pagar',money(sum(rows,remaining)))+(info?line('Juros e encargos',money(info.agreed-info.base)):'')+
     '<details><summary>Conferir '+rows.length+' vencimentos</summary><div class="exDates"></div></details>'
    out.querySelector('details').ontoggle=e=>{if(e.target.open)e.target.lastElementChild.innerHTML=rows.map(x=>line(date(x.day),money(x.value)+(x.done?' · Pago':''))).join('')}
   }catch(err){out.textContent=err.message}
   },180)
  }
  el.oninput=update;update()
 }
 const related=x=>db.accounts.filter(y=>!y.cancel&&y.series&&y.series===x.series).sort((a,b)=>a.day.localeCompare(b.day))
 function audit(x,reason){
  const {changes,...old}=x
  return {...x,changes:[...(changes||[]),{reason,at:new Date().toISOString(),old}]}
 }
 function edit(i){
  const x=db.accounts[i]
  if(!allowed(2)||!x||x.cancel||x.income||x.stockPurchase||x.linkedSale||applied(x))return
  const repeat=x.cycle&&!x.totalParts&&x.series
  const {el}=dialog('Ajustar despesa',field('Descrição','name',x.name,'text','required maxlength="100"')+field('Categoria','category',x.category||'','text','maxlength="60"')+
   cashField(x.totalParts?'Valor com juros':'Valor','value',real(x.value),true)+(x.totalParts?cashField('Juros e encargos incluídos','fee',real(x.fee)):'')+
   dateField('Vencimento','day',x.day)+(!x.totalParts?dateField('Data de referência','competence',x.competence||x.day):'')+
   (repeat?select('Alterar','scope',['Só esta conta','Esta e as seguintes em aberto','Toda a programação a partir de hoje'])+'<small>Contas com pagamentos são preservadas. Mudar o vencimento desloca as datas pelo mesmo número de dias.</small>':''),
   'Salvar alterações',f=>{
    assert(db.accounts[i]===x&&f.name.trim(),'Reabra o lançamento e confira a descrição.')
    const value=amount(f.value),fee=amount(f.fee,true),scope=+f.scope||0
    assert(fee<=value,'Os juros não podem superar a parcela.')
    const shift=(d,a,b)=>a===b?d:day(dueDate(d,1,Math.round((Date.parse(day(b))-Date.parse(a))/86400000),1))
    let changed=0
    const rows=db.accounts.map(y=>{
     if(scope?(!repeat||y.series!==x.series||y.cancel||y.income||y.stockPurchase||y.linkedSale||applied(y)||y.day<(scope===1?x.day:today())):y!==x)return y
     const d=shift(y.day,x.day,f.day)
     assert(y.kind!=='mixed'||y.fixed<value,'O valor deve superar a parte fixa.')
     const comp=x.totalParts?y.competence:shift(y.competence||y.day,x.competence||x.day,f.competence)
     changed++
     return {...audit(y,'Edição'),name:f.name.trim(),category:f.category.trim()||'Outros',value,fee,day:d,competence:comp,estimate:false}
    })
    assert(changed,'Nenhuma ocorrência aberta nesse intervalo.')
    if(changed>1&&!confirm('Atualizar '+changed+' contas ainda sem pagamento?'))return
    commit(rows,'Programação atualizada')
   })
 }
 function details(i){
  const x=db.accounts[i];if(!allowed(2)||!x||x.cancel)return
  const all=x.series?related(x):[x],loan=!!x.totalParts,unpaid=all.filter(y=>remaining(y)>0)
  const fees=sum(unpaid,y=>remaining(y)-owed(y)),base=sum(unpaid,owed)
  const action=(label,fn)=>btn(label,'Gasto.'+fn+'('+i+')','link')
  show(esc(x.name),'<div class="stack">'+line('Vencimento',date(x.day))+line('Total',money(x.value))+line('Pago',money(applied(x)))+
   payments(x).map(p=>line(date(p.day),money(p.value))).join('')+line('Em aberto',money(remaining(x)))+
   [x.vendor,x.method,x.unit,x.note].filter(Boolean).map(t=>'<small>'+esc(t)+'</small>').join('')+
   '<div class="row wrap">'+(!x.done?btn(x.day>today()?'Antecipar':'Pagar','payAccount('+i+')','primary'):'')+
   (!x.stockPurchase&&!x.linkedSale&&!applied(x)?action('Editar','edit')+btn('Cancelar conta','cancelAccount('+i+')','link'):'')+
   (!x.stockPurchase&&!x.linkedSale?action('Repetir despesa','open'):'')+'</div>'+
   (loan?'<h3>Saldo do contrato</h3>'+line('Principal restante',money(base))+line('Juros e encargos a vencer ou em atraso',money(fees))+line('Total a pagar',money(base+fees))+
    (base?'<div class="row wrap">'+['Amortizar','Renegociar','Quitar'].map((n,k)=>btn(n,'Gasto.adjust('+i+','+k+')')).join('')+'</div>':''):'')+
   (all.length>1?'<details><summary>Cronograma · '+all.length+' contas</summary><div class="exDates">'+all.map(y=>line(date(y.day)+(y.done?' · Paga':''),money(y.value))).join('')+'</div></details>':'')+
   (x.changes||[]).map(c=>line(esc(c.reason)+' · antes',date(c.old.day)+' · '+money(c.old.value))).join('')+'</div>')
 }
 function adjust(i,op){
  const x=db.accounts[i]
  if(!allowed(2)||!x?.totalParts)return
  const pending=related(x).filter(y=>remaining(y)>0),base=sum(pending,owed),fee=sum(pending,y=>remaining(y)-owed(y))
  const label=['Amortização','Renegociação','Quitação'][op]
  const {el}=dialog(label,line('Principal em aberto',money(base))+line('Juros e encargos restantes',money(fee))+
   (op===1?num('Novas parcelas','count',pending.length,1,1)+cashField('Novo valor por parcela','each','',true)+dateField('Primeiro vencimento','day',today())+frequency()+'<small>O novo acordo substitui o saldo em aberto. Informe o valor final com juros. Pagamentos anteriores ficam registrados.</small>':
   dateField('Data do pagamento','day',today(),true)+(op===0?cashField('Reduzir o principal em','amount','',true)+cashField('Desconto de juros confirmado pelo credor','discount')+'<small>O valor reduz as últimas parcelas primeiro. Os juros só diminuem com desconto informado.</small>':cashField('Valor final combinado','settlement',real(base+fee),true)))+
   '<small>Confira o acordo com o credor. Use a opção de pagamento comum para antecipar uma parcela.</small>',
   'Revisar e confirmar',f=>{
    assert(db.accounts[i]===x&&base>0,'Confira o contrato.')
    const at=day(f.day,op!==1),next=db.accounts.slice(),replaced=new Map()
    let added=[],notice
    if(op===1){
     const n=count(f.count),info=charge(base,0,n,f)
     added=terms({series:x.series,mode:x.mode,name:x.name,category:x.category,kind:x.kind,vendor:x.vendor,competence:x.competence,income:false,note:'Renegociação'},info,n,at,timing(f))
     notice='Substituir '+money(base+fee)+' por '+n+' parcelas de '+money(amount(f.each))+'?'
    }else{
     const paid=op===0?amount(f.amount):amount(f.settlement)
     const cut=op===0?amount(f.discount,true):base+fee-paid
     assert(cut>=0&&cut<=fee&&(!op?paid<base:true),'Confira o desconto de juros. Para liquidar todo o principal, use Quitar. O total da quitação deve ficar entre o principal e a dívida.')
     added=[{id:uid(),series:x.series,mode:x.mode,name:x.name,category:x.category,kind:x.kind,vendor:x.vendor,competence:x.competence,income:false,day:at,done:true,payments:[{value:paid,day:at}],value:paid,fee:op===2?paid-base:0,note:label,totalParts:x.totalParts,action:label}]
     notice='Registrar '+money(paid)+' e deixar '+money(base+fee-paid-cut)+' em aberto?'
    }
    let reduce=op===0?amount(f.amount):base,discount=op===0?amount(f.discount,true):fee
    for(const y of [...pending].reverse()){
     const p=Math.min(owed(y),reduce),j=Math.min(remaining(y)-owed(y),discount)
     if(!p&&!j)continue
     const a=audit(y,label)
     a.value-=p+j;a.fee-=j;a.expected=principal(a)
     a.done=a.value===applied(y)
     if(!a.value){a.cancel=true;a.canceledAt=new Date().toISOString()}
     replaced.set(y,a);reduce-=p;discount-=j
    }
    if(!confirm(notice))return
    commit(added.concat(next.map(y=>replaced.get(y)||y)),label+' registrada')
   })
  if(op===1){const update=()=>toggle(el,'[data-custom]',+el.elements.cycle.value===6);el.oninput=update;update()}
 }
 let cursor=0,search='',cache
 const size=15
 function records(){
  if(cache&&cache.accounts===db.accounts&&cache.sales===db.sales&&cache.filter===financeFilter&&cache.search===search&&cache.day===today())return cache.items
  const items=[],now=today(),term=search.trim().toLowerCase()
  db.accounts.forEach((x,i)=>{
   if(x.cancel||term&&![x.name,x.vendor,x.category].join(' ').toLowerCase().includes(term))return
   const op=business(x)&&!x.income,f=fixedPart(x)
   if([true,!x.done&&!x.income,!x.done&&x.income,op&&f>0,op&&f<principal(x),!x.done&&x.day<now,x.done,!x.done&&x.day>=now&&!x.income,!!x.totalParts&&!x.done,!x.done&&applied(x)>0,x.scheduled&&!x.done][financeFilter])items.push({x,i,day:x.day,done:x.done})
  })
  const valid=new Set(sales())
  db.sales.forEach((x,i)=>{
   if(valid.has(x)&&salePart(x,3)>0&&(!term||String(x.client).toLowerCase().includes(term))&&[true,false,!x.paid,false,false,!x.paid&&x.due<now,x.paid][financeFilter])items.push({x,i,day:x.due,done:x.paid,sale:true})
  })
  items.sort((a,b)=>Number(!!a.done)-Number(!!b.done)||(a.done?-1:1)*String(a.day).localeCompare(b.day))
  cache={accounts:db.accounts,sales:db.sales,filter:financeFilter,search,day:now,items};return items
 }
 function rows(){
  const data=records(),pages=Math.max(1,Math.ceil(data.length/size));cursor=Math.max(0,Math.min(pages-1,cursor))
  const entries=data.slice(cursor*size,(cursor+1)*size).map(({x,i,sale})=>{
   if(sale)return [esc(x.client),date(x.due),'Entrada',money(salePart(x,3)),x.paid?tag('Recebido'):btn('Liquidar','settle('+i+',true)')]
   const paid=applied(x),late=!x.done&&x.day<today()
   const part=x.totalParts?' · '+(x.action||(x.part===0?'Entrada':x.part+'/'+x.totalParts)):''
   const state=x.done?tag(x.income?'Recebido':'Pago'):tag((paid?'Parcial · ':'')+(late?'Vencido':x.scheduled?'Programado':'Em aberto')+' · '+money(remaining(x)),'warn')
   return [esc(x.name+part)+(x.unit?' · '+esc(x.unit):'')+'<br><small>'+esc([x.category,x.vendor,x.estimate?'Estimativa':''].filter(Boolean).join(' · '))+'</small>',date(x.day),x.income?'Entrada':'Saída',money(x.value),state+(!x.done?btn(x.income?'Liquidar':'Pagar','payAccount('+i+')','link'):'')+(x.income?(!paid&&!x.linkedSale&&!x.stockPurchase?btn('Cancelar','cancelAccount('+i+')','link'):''):btn('Detalhes','Gasto.details('+i+')','link'))]
  })
  return table(['Lançamento','Vencimento','Tipo','Valor','Situação'],entries)+'<div class="between">'+(cursor?btn('Anterior','Gasto.move(-1)'):'<span></span>')+'<small>'+data.length+' registros · '+(cursor+1)+' de '+pages+'</small>'+(cursor+1<pages?btn('Próxima','Gasto.move(1)'):'<span></span>')+'</div>'
 }
 function move(n){cursor+=n;$('gzRows').innerHTML=rows()}
 function filter(v){financeFilter=+v;cursor=0;move(0)}
 function find(v){search=v;cursor=0;move(0)}
 function listPanel(){
  const filters=['Todos','A pagar','A receber','Fixas','Variáveis','Vencidas','Liquidadas','A vencer','Parcelas abertas','Parciais','Programadas']
  return card('Contas e vendas a prazo','<div class="exPair"><input type="search" aria-label="Buscar contas" placeholder="Descrição, categoria ou fornecedor" value="'+esc(search)+'" oninput="Gasto.find(this.value)"><select aria-label="Filtrar contas" onchange="Gasto.filter(this.value)">'+opts(filters,financeFilter)+'</select></div><div id="gzRows">'+rows()+'</div><small>Contas de todas as datas. Use Detalhes para editar, antecipar ou renegociar.</small>')
 }
 function summary(s,open){
  const bills=open.filter(x=>!x.income),inst=activeAccounts().filter(x=>x.totalParts&&!x.done),now=today()
  return '<div class="grid">'+card('Dívidas e parcelas',line('Principal a devolver',money(sum(inst,owed)))+line('Saldo com juros',money(sum(inst,remaining)))+line('Parcelas vencidas',money(sum(inst.filter(x=>x.day<now),remaining)))+line('Vencem hoje ou depois',money(sum(inst.filter(x=>x.day>=now),remaining)))+'<small>Valores contratuais em aberto. A quitação pode ter desconto.</small>')+
   card('Caixa e resultado',line('Saídas pagas no período',money(s.expense))+line('Investimentos pagos',money(s.invested))+line('Principal de dívidas pago',money(s.amortized))+line('Juros pagos',money(s.paidInterest))+line('Compromissos nos próximos 30 dias',money(sum(bills.filter(x=>x.day>=now&&x.day<=today(30)),x=>x.value)))+line('Juros por competência',money(s.interest))+line('Resultado estimado',money(s.profit))+'<small>O principal pago pode fazer parte do investimento. Os detalhes não devem ser somados às saídas.</small>')+'</div>'
 }
 function refresh(){
  cache=null
  if(page!==2||!$('gzFinance'))return render()
  changed()
  const node=$('gzFinance'),expanded=[...node.querySelectorAll('details')].map(x=>x.open)
  node.innerHTML=financeBody()
  node.querySelectorAll('details').forEach((x,i)=>x.open=!!expanded[i])
  const stamp=$('gzUpdated');if(stamp)stamp.textContent='Atualizado às '+new Date().toLocaleTimeString('pt-BR')
 }
 return {open,build,edit,details,adjust,summary,listPanel,move,filter,find,refresh,principal,reset(){cache=null}}
})()
