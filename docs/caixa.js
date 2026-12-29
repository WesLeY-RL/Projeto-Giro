'use strict';

// As parcelas são líquidas de troco, em centavos. A ordem é a mesma de pay.
function salePart(x, i) {
  return x.parts ? (x.parts[i]||0) : (+x.method === i ? x.value : 0);
}
function saleDue(x) { return x.paid ? 0 : salePart(x, 3); }
function salePaid(x) { return x.value - saleDue(x); }
function saleLabel(x) {
  return [...pay,'Não informado'].filter((_, i) => salePart(x, i) > 0).join(' + ') +
    (x.paid && salePart(x, 3) ? ' · quitado' : '');
}
function posCents(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return 0;
  if (!/^\d{1,10}([.,]\d{1,2})?$/.test(value)) return NaN;
  const [inteiro, fracao = ''] = value.split(/[.,]/);
  return Number(inteiro) * 100 + Number(fracao.padEnd(2, '0'));
}
function posMoneyInput(label, keyName, initial = '', extra = '') {
  return field(label + ' (R$)', keyName, initial, 'text',
    'inputmode="decimal" maxlength="13" autocomplete="off" placeholder="0,00" ' + extra);
}
function posTime() { return new Date().toLocaleString('pt-BR', {dateStyle:'short', timeStyle:'short'}); }
function shiftTotals() {
  const active = db.sales.filter(x => !x.cancel && x.shift === db.shift.id);
  const parts = pay.map((_, i) => sum(active, x => salePart(x, i)));
  return {parts, count:active.length, gross:sum(parts), expected:db.shift.opening + parts[2]};
}
function openShift() {
  if (db.shift || !allowed(1)) return;
  form('Abrir o caixa',
    '<p class="sub">Informe o dinheiro para troco. Esse fundo não é uma venda e não aumenta o saldo da empresa.</p>' +
    posMoneyInput('Fundo inicial', 'opening', '50,00', 'required'),
    f => {
      const opening = posCents(f.opening);
      if (db.shift || !Number.isSafeInteger(opening) || !String(f.opening ?? '').trim()) return 'Confira o fundo inicial.';
      db.shift = {id:uid(), opening, start:posTime()};
    }, 'Iniciar turno');
}
function closeShift() {
  if (!db.shift || !allowed(1)) return;
  if (cart.length) return notify('Finalize, guarde como orçamento ou limpe o pedido.');
  const shift = db.shift, t = shiftTotals();
  form('Fechar o caixa',
    line('Fundo inicial', money(shift.opening)) +
    pay.map((p,i) => line(p, money(t.parts[i]))).join('') +
    line('Dinheiro esperado na gaveta', money(t.expected)) +
    posMoneyInput('Dinheiro contado','counted','','required oninput="posDifference(this.value)"') +
    '<b id="posDiff" aria-live="polite"></b><small>Somente o fundo e as vendas em dinheiro entram na contagem. Diferenças ficam registradas no turno.</small>',
    f => {
      const counted = posCents(f.counted);
      if (!Number.isSafeInteger(counted) || !String(f.counted ?? '').trim()) return 'Informe a contagem em reais.';
      if (db.shift !== shift || cart.length) return 'O turno foi alterado. Atualize o caixa.';
      const difference = counted - t.expected;
      if (difference && !confirm('Registrar a diferença de ' + money(difference) + ' e fechar o caixa?')) return 'Confira a contagem.';
      (db.shifts ??= []).unshift({...shift,...t,counted,difference,end:posTime()});
      db.shift = null;
    }, 'Encerrar turno');
}
function posDifference(raw) {
  const n = posCents(raw);
  $('posDiff').textContent = Number.isSafeInteger(n) && raw ? 'Diferença de ' + money(n - shiftTotals().expected) : 'Informe a contagem.';
}
function shiftPanel() {
  const importButton = db.plan >= 1 && allowed(1) ? btn('Importar vendas',"importer('vendas')",'',3) : '';
  const active = !!db.shift;
  const t = active ? shiftTotals() : null;
  const summary = active ? [
    ['Gaveta',t.expected],['Vendas',t.gross],['Pix',t.parts[0]],['Cartão',t.parts[1]],['Fiado vendido',t.parts[3]]
  ].map(([k,v]) => '<div><small>'+k+'</small><br><strong>'+money(v)+'</strong></div>').join('') : '';
  return '<section class="card shift"><div class="between"><div><h2>Caixa ' + (active ? 'aberto' : 'fechado') +
    '</h2><small>' + (active ? 'Desde '+esc(db.shift.start)+' · '+t.count+' venda(s)' : 'Monte o pedido ou inicie o turno para receber.') +
    '</small></div><div class="row wrap">' + importButton +
    (active ? btn('Fechar caixa','closeShift()') : btn('Abrir caixa','openShift()','primary',2)) +
    '</div></div>' + (active ? '<div class="row wrap block">'+summary+'</div>' : '') + '</section>';
}

// O catálogo e o histórico são paginados para não montar milhares de elementos por lançamento.
let posQuery = '', posPage = 0, posHistoryPage = 0;
function posFold(s) { return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(); }
function posPager(pageNo,totalCount,size,callback) {
  if (totalCount <= size) return '';
  return '<div class="between block">'+ (pageNo ? btn('Anterior',callback+'('+(pageNo-1)+')') : '<span></span>') +
    '<small>Página '+(pageNo+1)+' de '+Math.ceil(totalCount/size)+'</small>'+
    ((pageNo+1)*size < totalCount ? btn('Próxima',callback+'('+(pageNo+1)+')') : '') + '</div>';
}
function posCatalog() {
  const query = posFold(posQuery.trim()), size = 12;
  const indexed = db.products.map((p,i)=>[p,i]).filter(([p]) => !p.inactive && (!query || posFold([p.name,p.sku,p.code,p.detail].join(' ')).includes(query)));
  posPage = Math.min(posPage, Math.max(0,Math.ceil(indexed.length/size)-1));
  const out = indexed.slice(posPage*size,(posPage+1)*size).map(([p,i]) => {
    const stock = p.service ? 'Serviço' : p.stock+' un.';
    return btn(esc(p.name)+'<b>'+money(p.price)+'</b><small>'+stock+'</small>','add('+i+',1)','product');
  }).join('');
  return '<div class="grid block pos-products">'+(out || '<small>Nenhum item encontrado.</small>')+'</div>'+
    posPager(posPage,indexed.length,size,'posBrowse');
}
function posBrowse(n, query=posQuery) {
  posQuery=query; posPage=n; $('posCatalog').innerHTML=posCatalog();
}
function add(j,d) {
  const p = db.products[j], x = cart.find(it=>it[0]===j);
  if (!p || (p.inactive&&d>0) || !Number.isInteger(d) || !d) return;
  if (d>0 && !p.service && (x?.[1] || 0)+d > p.stock) return notify('Estoque insuficiente.');
  if (d>0 && (x?.[1] || 0)+d>9999) return notify('Limite de quantidade por item.');
  if (x) x[1]=Math.max(0,x[1]+d);
  else if (d>0) cart.push([j,d]);
  cart=cart.filter(it=>it[1]>0);
  render();
}
function posCart() {
  const rows = cart.map(([j,q])=> {
    const p=db.products[j];
    return line(esc(p.name),btn('−','add('+j+',-1)','bare')+q+btn('+','add('+j+',1)','bare')+money(p.price*q));
  }).join('');
  return (rows || '<p class="sub">Toque em um item para começar.</p>') + line('Total',money(total())) +
    '<div class="row wrap block">' + (db.shift ? btn('Finalizar venda','checkout()','primary') : btn('Abrir caixa para receber','openShift()')) +
    btn('Orçamento','quote()')+btn('Limpar','cart=[];render()','bare')+'</div>';
}
function posHistory() {
  const offset=typeof endOffset==="number"?endOffset:0,size=20,from=today(1-days-offset),to=today(-offset);
  const rows=db.sales.filter(x=>x.day>=from && x.day<=to && (db.role!==1 || x.seller==='Ana'));
  posHistoryPage=Math.min(posHistoryPage, Math.max(0,Math.ceil(rows.length/size)-1));
  return salesTable(rows.slice(posHistoryPage*size,(posHistoryPage+1)*size),true)+posPager(posHistoryPage,rows.length,size,'posHistoryBrowse');
}
function posHistoryBrowse(n) { posHistoryPage=n; $('posHistory').innerHTML=posHistory(); }
function pdv() {
  const search='<input class="pos-search block" type="search" aria-label="Buscar produto ou serviço" placeholder="Buscar produto ou serviço" oninput="posBrowse(0,this.value)" value="'+esc(posQuery)+'">';
  const history=(db.shifts||[]).map(x=>[esc(x.start),esc(x.end),money(x.gross),money(x.expected),money(x.counted),money(x.difference)]);
  return '<div class="row wrap">'+primary('Venda avulsa','quickSale()')+btn('Resumo do dia','dailySummary()')+'<small>Hoje ou em outra data, sem abrir caixa.</small></div>'+(db.counter===false?'':shiftPanel() + '<div class="cols pos-layout">' +
    card('Catálogo',search+'<div id="posCatalog">'+posCatalog()+'</div>','pos-catalog')+
    card('Pedido atual',posCart(),'pos-cart')+'</div>'+
    (db.orders.length ? card('Orçamentos',db.orders.map((o,i)=>line(esc(o.name),btn('Carregar pedido','loadOrder('+i+')'))).join('')) : '')+
    (history.length ? card('Turnos encerrados',table(['Abertura','Fechamento','Vendas','Esperado','Contado','Diferença'],history)) : ''))+
    card('Histórico do período','<div id="posHistory">'+posHistory()+'</div>');
}

function posSplit(f, value) {
  const parts = pay.map((_,i)=>posCents(f['p'+i]));
  if (!parts.every(Number.isSafeInteger)) return {error:'Use valores positivos com até duas casas decimais.'};
  const change=sum(parts)-value;
  if (change<0) return {error:'Faltam '+money(-change)+'.'};
  if (change>parts[2]) return {error:'Só há troco para o valor recebido em dinheiro.'};
  parts[2]-=change;
  return {parts,change};
}
function posNet(gross,raw){
 const discount=posCents(raw);
 return Number.isSafeInteger(discount)&&discount<gross?gross-discount:NaN;
}
function posFill(i, all=false) {
  const inputs=pay.map((_,j)=>$('posPart'+j));
  if (all) inputs.forEach(x=>x.value='');
  const rest = posNet(total(),$('posDiscount').value)-sum(inputs,(x)=>x===inputs[i]?0:posCents(x.value));
  if (Number.isSafeInteger(rest)) inputs[i].value=(Math.max(0,rest)/100).toFixed(2).replace('.',',');
  posUpdate();
}
function posUpdate() {
  const f=Object.fromEntries(pay.map((_,i)=>['p'+i,$('posPart'+i).value]));
  const net=posNet(total(),$('posDiscount').value);
  if(!Number.isSafeInteger(net)){$('posBalance').textContent='Confira o desconto. Deve ser menor que o valor do pedido.';return}
  const r=posSplit(f,net);
  $('posBalance').textContent='Total '+money(net)+' · '+(r.error || (r.change ? 'Troco de '+money(r.change) : 'Pagamento completo'));
  $('posCredit').hidden=!(posCents(f.p3)>0);
  $('posClient').required=db.mandatory || !$('posCredit').hidden;
}
function checkout() {
  if (!db.shift) return openShift();
  if (!cart.length) return notify('Selecione um produto.');
  const shift=db.shift, value=total();
  if (!Number.isSafeInteger(value) || value<=0) return notify('Confira o valor do pedido.');
  const quick=pay.map((p,i)=>btn(p,'posFill('+i+',true)')).join('');
  const fields=pay.map((p,i)=>'<div>'+posMoneyInput(p,'p'+i,'','id="posPart'+i+'" oninput="posUpdate()"')+
    btn('Completar','posFill('+i+')','link')+'</div>').join('');
  form('Pedido de '+money(value),
    posMoneyInput('Desconto opcional','discount','','id="posDiscount" oninput="posUpdate()"')+
    '<p class="sub">Escolha um meio para o valor integral ou divida entre os campos abaixo.</p><div class="row wrap">'+quick+'</div>'+
    '<div class="grid pay-grid">'+fields+'</div><b id="posBalance" aria-live="polite">Faltam '+money(value)+'.</b>'+
    field('Cliente'+(db.mandatory?'':' (opcional, exceto fiado)'),'client','','text','id="posClient" maxlength="75" list="posClients"'+(db.mandatory?' required':''))+
    '<datalist id="posClients">'+db.lists[5].map(x=>'<option value="'+esc(x.name)+'">').join('')+'</datalist>'+
    '<div id="posCredit" hidden>'+field('Vencimento do fiado','due',today(7),'date','min="'+today()+'"')+'</div>',
    f => {
      if (!cart.length || shift!==db.shift || value!==total()) return 'O pedido mudou. Confira o caixa.';
      const net=posNet(value,f.discount);
      if(!Number.isSafeInteger(net))return 'Confira o desconto.';
      const {parts,change,error}=posSplit(f,net);
      if (error) return error;
      const client=(f.client||'').trim();
      if ((db.mandatory||parts[3]) && !client) return 'Informe o cliente.';
      if (parts[3] && (!/^\d{4}-\d{2}-\d{2}$/.test(f.due)||f.due<today()||!Number.isFinite(Date.parse(f.due))||new Date(f.due).toISOString().slice(0,10)!==f.due)) return 'Confira o vencimento do fiado.';
      if(cart.some(([j])=>db.products[j].inactive))return 'Produto desativado.';
      if (cart.some(([j,q])=>!db.products[j].service && db.products[j].stock<q)) return 'Estoque insuficiente.';
      const lines=cart.map(([j,q])=>({name:db.products[j].name,price:db.products[j].price,qty:q,stocked:!db.products[j].service}));
      const cost=sum(cart,([j,q])=>db.products[j].cost*q);
      if (!Number.isSafeInteger(cost)) return 'Confira o custo do pedido.';
      db.sales.unshift({id:uid(),shift:shift.id,seller:db.role===1?'Ana':'Wesley',name:detail(),items:cart,lines,
        day:today(),time:posTime(),recordedAt:new Date().toISOString(),value:net,discount:value-net,cost,method:parts[3]?3:parts.findIndex(n=>n>0),parts,change,client,due:parts[3]?f.due:''});
      cart.forEach(([j,q])=>{if(!db.products[j].service)db.products[j].stock-=q});
      cart=[];posHistoryPage=0;posQuery='';posPage=0;
      if (typeof queueMicrotask==='function') queueMicrotask(()=>receipt(0));
    },'Registrar venda');
}
function salesTable(rows,act=false) {
  return table(['Produto','Data','Pagamento','Valor',...(act?['Ações']:[])], rows.map(x=>{
    const actions=[];
    if (act) {
      const i=db.sales.indexOf(x);
      const closed=x.shift && x.shift!==db.shift?.id;
      actions.push(btn('Recibo','receipt('+i+')','link')+
        (x.cancel?'':closed?tag('Turno fechado'):(x.quick&&db.role===0?btn('Corrigir','saleEditor('+i+')','link'):'')+btn('Estornar','refund('+i+')','link')));
    }
    return [esc(x.name)+(x.daily?' · Diário':x.quick?' · Avulsa':'')+(x.cancel?' · Estornada':''),date(x.day),tag(esc(saleLabel(x)),saleDue(x)?'warn':''),money(x.value),...actions];
  }));
}
function refund(i) {
  const x=db.sales[i];
  if (!x || x.cancel || !allowed(1) || (db.role===1 && x.seller!=='Ana')) return;
  if (x.shift && x.shift!==db.shift?.id) return notify('O turno dessa venda foi encerrado.');
  if (!confirm('Estornar '+money(x.value)+'? O saldo e o estoque movimentado serão corrigidos.')) return;
  if(x.quick){
    if(db.accounts.some(a=>a.linkedSale===x.id)&&!allowed(2))return notify('Solicite o estorno ao responsável financeiro.');
    const error=saveManual(null,x);
    if(error)return notify(error);
    render();notify('Lançamento estornado.');return;
  }
  x.cancel=true;x.updatedAt=new Date().toISOString();x.canceledBy=roles[db.role];
  db.fees=db.fees.filter(f=>f.id!==x.id);
  if (x.stockApplied!==false) x.items.forEach(([j,q],k)=>{
    const p=db.products[j];
    if (p && (x.lines?.[k]?.stocked ?? !p.service)) p.stock+=q;
  });
  render();notify('Venda estornada.');
}
function receipt(i) {
  const x=db.sales[i];
  if (!x) return;
  const items=x.lines?x.lines.map(l=>line(l.qty+' × '+esc(l.name),money(l.qty*l.price))).join(''):line(esc(x.name),money(x.value));
  const parts=[...pay,'Não informado'].map((p,j)=>salePart(x,j)?line(p,money(salePart(x,j))):'').join('');
  show('Recibo de simulação','<div class="receipt"><h2>'+esc(db.store)+'</h2><small>'+esc(x.quick?x.day.split('-').reverse().join('/')+' · Lançada em '+new Date(x.recordedAt).toLocaleString('pt-BR'):x.time||x.day)+' · '+esc(x.seller)+' · '+esc(x.id)+'</small>'+
    (x.cancel?'<h2>Venda estornada</h2>':'')+items+line('Total',money(x.value))+parts+
    (x.change?line('Dinheiro entregue',money(salePart(x,2)+x.change))+line('Troco',money(x.change)):'')+
    (x.discount?line('Desconto já incluído',money(x.discount)):'')+
    (x.daily&&x.debit+x.credit?line('Débito / crédito',money(x.debit)+' / '+money(x.credit)):'')+
    (x.category?line('Categoria',esc(x.category)):'')+(x.notes?line('Observação',esc(x.notes)):'')+
    (x.receivedDay?line('Recebimento à vista',esc(x.receivedDay)):'')+(x.paidDay?line('Quitação',esc(x.paidDay)):'')+
    (x.corrects?line('Correção de',esc(x.corrects)):'')+
    (x.updatedAt?line('Última alteração',esc(new Date(x.updatedAt).toLocaleString('pt-BR'))+' · '+esc(x.canceledBy||x.seller)):'')+
    line('Cliente',esc(x.client||'Balcão'))+(!x.cancel && saleDue(x)?line('Vencimento',esc(x.due)):'')+
    '<small>Sem valor fiscal · Dados de demonstração</small></div><div class="row wrap block">'+btn('Imprimir','window.print()')+btn('Voltar ao caixa','modal.close()','primary')+'</div>');
}

// Um lançamento manual não gera movimento de estoque e nunca reabre um turno.
function quickSale(){manualSale(false)}
function dailySummary(){manualSale(true)}
function saleEditor(i){
 const old=db.sales[i];
 if(!old?.quick||old.cancel||db.role!==0)return;
 if(old.paid||db.fees.some(x=>x.id===old.id))return notify('Reveja o recebimento ou a conciliação antes de corrigir.');
 manualSale(!!old.daily,old);
}
function manualSale(daily,old){
 if(!allowed(1))return;
 const id=uid(), d=old||{},price=n=>n?(n/100).toFixed(2).replace('.',','):'';
 const entry=(label,k,n)=>posMoneyInput(label,k,price(n),'oninput="manualPreview(this.form)"');
 const split=daily&&d.daily&&d.detailed;
 const fields=daily?
  entry('Total vendido após descontos','value',split?0:d.value)+
  '<details '+(split?'open':'')+'><summary>Separar por forma de pagamento</summary><small>Preencha as parcelas em vez do total. Informe abaixo a parte ainda a receber.</small>'+
  '<div class="grid pay-grid">'+entry('Dinheiro','cash',split&&salePart(d,2))+entry('Pix','pix',split&&salePart(d,0))+entry('Débito','debit',d.debit)+entry('Crédito','credit',d.credit)+'</div></details>':
  entry('Valor da venda após descontos','value',d.value)+select('Pagamento','method',[...pay.slice(0,3),'A receber','Não informado'],d.method??4);
 const extra=allowed(2)?entry('Taxas pagas à parte','fee',d.fee)+(daily?entry('Despesas pagas no dia','expense',d.expense):''):'';
 const amount=field('Quantidade de vendas','count',d.count??(daily?'':1),'number','min="1" max="1000000" step="1"');
 const dateField=field('Data da venda','day',d.day||today(),'date','required max="'+today()+'" min="1900-01-01" oninput="manualPreview(this.form)"');
 form(old?'Corrigir lançamento':daily?'Resumo do dia':'Registrar venda',dateField+fields+
  '<small id="manualPreview" aria-live="polite"></small>'+
  (daily?entry('Ainda a receber (incluído no total)','pending',d.daily&&saleDue(d)):'')+
  '<details><summary>Mais informações opcionais</summary>'+amount+
  field(daily?'Observações':'Produto, serviço ou descrição','label',daily?d.notes:d.name,'text','maxlength="100"')+
  field('Cliente','client',d.client,'text','maxlength="75"')+field('Categoria','category',d.category,'text','maxlength="75"')+
  posMoneyInput('Custo total dos itens','cost',d.costMissing?'':d.cost===0?'0':price(d.cost))+
  entry('Desconto já incluído no valor','discount',d.discount)+extra+
  field('Recebimento à vista','receivedDay',d.receivedDay,'date','max="'+today()+'"')+
  field('Vencimento da parte a receber','due',d.due,'date','')+'</details>'+
  (daily&&!old&&db.role===0?select('Como incluir no dia?','mode',['Somar apenas vendas novas','Total que inclui vendas já lançadas'])+'<small>No total consolidado, informe apenas o valor final e a quantidade total. Use Corrigir no histórico para substituir uma venda.</small>':'')+
  '<small>Sem alterar estoque ou gaveta. Taxas e despesas devem ser novas.</small>',
  f=>recordQuick(f,id,daily,old),old?'Confirmar correção':daily?'Salvar resumo':'Salvar venda');
 if(modal.querySelector('form')?.elements)manualPreview(modal.querySelector('form'));
}
function manualPreview(el){
 const f=Object.fromEntries(new FormData(el)), amount=posCents(f.value)||sum(['cash','pix','debit','credit','pending'],k=>posCents(f[k]));
 const prior=sum(sales().filter(x=>x.day===f.day),x=>x.value);
 $('manualPreview').textContent='Valor informado · '+money(amount||0)+(prior?' · Já registrado em '+date(f.day)+' · '+money(prior):'');
}
function validSaleDate(day){
 return /^\d{4}-\d{2}-\d{2}$/.test(day)&&day>='1900-01-01'&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;
}
function recordQuick(f,id,daily=false,old=null){
 if(!allowed(1)||!id||db.sales.some(x=>x.id===id))return 'Lançamento indisponível ou já salvo.';
 if(old&&(db.role!==0||!old.quick||old.cancel||old.paid||!db.sales.includes(old)||db.fees.some(x=>x.id===old.id)))return 'Lançamento alterado. Confira o histórico.';
 const day=f.day, receivedDay=f.receivedDay||day, due=f.due||day;
 if(!validSaleDate(day)||day>today()||!validSaleDate(receivedDay)||receivedDay<day||receivedDay>today()||!validSaleDate(due)||due<day)return 'Confira as datas de venda, recebimento e vencimento.';
 const [total,cost,discount,expense,fee,pix,cash,debit,credit,pending]=['value','cost','discount','expense','fee','pix','cash','debit','credit','pending'].map(k=>posCents(f[k]));
 if(![total,cost,discount,expense,fee,pix,cash,debit,credit,pending].every(Number.isSafeInteger))return 'Use valores positivos com até duas casas decimais.';
 if((expense||fee)&&!allowed(2))return 'Sem permissão para despesas.';
 const method=Number(f.method??4),detailed=daily&&pix+cash+debit+credit>0;
 let count=Number(f.count||1),value=total;
 if(!Number.isInteger(count)||count<1||count>1000000||!Number.isInteger(method)||method<0||method>4)return 'Confira a quantidade e o pagamento.';
 if(detailed){
  if(total)return 'Escolha o total ou a divisão por pagamento.';
  value=pix+cash+debit+credit+pending;
 }
 if(!value||pending>value)return 'Informe um valor positivo que inclua a parte a receber.';
 const rows=sales().filter(x=>x.day===day&&x!==old),already=sum(rows,x=>x.value);
 const consolidate=daily&&f.mode==='1';
 if(consolidate){
  if(db.role!==0||old||detailed||pending||expense||fee||cost||discount)return 'Para consolidar use só o total e a quantidade. Registre despesas à parte.';
  value-=already;
  if(f.count)count-=sum(rows,x=>x.count||1);
  if(value<=0||count<1)return 'O total ou a quantidade já foi lançado. Para reduzir valores, use Corrigir no histórico.';
 }
 if((already||old)&&!confirm((old?'Substituir o lançamento de '+money(old.value)+' por ':('Já há '+money(already)+' nesta data. Somar '))+money(value)+'?'))return 'Confira as vendas antes de salvar.';
 const parts=daily?[pix,debit+credit,cash,pending,detailed?0:value-pending]:[0,1,2,3,4].map(i=>method===i?value:0);
 const stamp=new Date().toISOString(), label=String(f.label||'').trim().slice(0,100);
 return saveManual({id,day,recordedAt:stamp,updatedAt:stamp,name:daily?'Resumo do dia':label||'Venda avulsa',value,method:daily?parts.findIndex(x=>x>0):method,parts,cost,count,costMissing:!String(f.cost??'').trim(),seller:db.role===1?'Ana':'Wesley',items:[],stockApplied:false,quick:true,daily,detailed,receivedDay:parts[3]===value?'':receivedDay,due:parts[3]?due:'',category:String(f.category||'').trim().slice(0,75),client:String(f.client||'').trim().slice(0,75),notes:daily?label:'',fee,expense,debit,credit,discount,corrects:old?.id},old);
}
function saveManual(entry,old){
 const stamp=new Date().toISOString(),next={...db,accounts:db.accounts.slice(),sales:db.sales.slice()};
 if(old){
  next.sales[db.sales.indexOf(old)]={...old,cancel:true,canceledBy:roles[db.role],updatedAt:stamp,replacedBy:entry?.id};
  next.fees=db.fees.filter(x=>x.id!==old.id);
  next.accounts=next.accounts.map(a=>a.linkedSale===old.id?{...a,cancel:true,updatedAt:stamp}:a);
 }
 if(entry){
  next.sales.unshift(entry);
  for(const [k,category] of [['fee','Taxas'],['expense','Despesas do dia']])if(entry[k])next.accounts.unshift({id:uid(),linkedSale:entry.id,kind:'variable',category,name:category+' · '+entry.name,value:entry[k],day:entry.day,paidDay:entry.day,income:false,done:true,recordedAt:stamp});
 }
 try{sessionStorage.setItem(key,JSON.stringify(next))}catch{return 'Sem espaço na sessão. O lançamento não foi confirmado.'}
 db=next;posHistoryPage=0;
}
