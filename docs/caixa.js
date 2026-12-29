'use strict';

// As parcelas são líquidas de troco, em centavos. A ordem é a mesma de pay.
function salePart(x, i) {
  return x.parts ? x.parts[i] : (+x.method === i ? x.value : 0);
}
function saleDue(x) { return x.paid ? 0 : salePart(x, 3); }
function salePaid(x) { return x.value - saleDue(x); }
function saleLabel(x) {
  return pay.filter((_, i) => salePart(x, i) > 0).join(' + ') +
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
  const indexed = db.products.map((p,i)=>[p,i]).filter(([p]) => !query || posFold([p.name,p.sku,p.code,p.detail].join(' ')).includes(query));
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
  if (!p || !Number.isInteger(d) || !d) return;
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
  const size=20,from=today(1-days),to=today();
  const rows=db.sales.filter(x=>x.day>=from && x.day<=to && (db.role!==1 || x.seller==='Ana'));
  posHistoryPage=Math.min(posHistoryPage, Math.max(0,Math.ceil(rows.length/size)-1));
  return salesTable(rows.slice(posHistoryPage*size,(posHistoryPage+1)*size),true)+posPager(posHistoryPage,rows.length,size,'posHistoryBrowse');
}
function posHistoryBrowse(n) { posHistoryPage=n; $('posHistory').innerHTML=posHistory(); }
function pdv() {
  const search='<input class="pos-search block" type="search" aria-label="Buscar produto ou serviço" placeholder="Buscar produto ou serviço" oninput="posBrowse(0,this.value)" value="'+esc(posQuery)+'">';
  const history=(db.shifts||[]).map(x=>[esc(x.start),esc(x.end),money(x.gross),money(x.expected),money(x.counted),money(x.difference)]);
  return '<div class="row wrap">'+primary('Registrar venda','quickSale()')+'<small>Hoje ou em outra data, sem abrir caixa.</small></div>'+shiftPanel() + '<div class="cols pos-layout">' +
    card('Catálogo',search+'<div id="posCatalog">'+posCatalog()+'</div>','pos-catalog')+
    card('Pedido atual',posCart(),'pos-cart')+'</div>'+
    (db.orders.length ? card('Orçamentos',db.orders.map((o,i)=>line(esc(o.name),btn('Carregar pedido','loadOrder('+i+')'))).join('')) : '')+
    (history.length ? card('Turnos encerrados',table(['Abertura','Fechamento','Vendas','Esperado','Contado','Diferença'],history)) : '')+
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
function posFill(i, all=false) {
  const inputs=pay.map((_,j)=>$('posPart'+j));
  if (all) inputs.forEach(x=>x.value='');
  const rest = total()-sum(inputs,(x)=>x===inputs[i]?0:posCents(x.value));
  if (Number.isSafeInteger(rest)) inputs[i].value=(Math.max(0,rest)/100).toFixed(2).replace('.',',');
  posUpdate();
}
function posUpdate() {
  const f=Object.fromEntries(pay.map((_,i)=>['p'+i,$('posPart'+i).value]));
  const r=posSplit(f,total());
  $('posBalance').textContent=r.error || (r.change ? 'Troco de '+money(r.change) : 'Pagamento completo');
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
  form('Receber '+money(value),
    '<p class="sub">Escolha um meio para o valor integral ou divida entre os campos abaixo.</p><div class="row wrap">'+quick+'</div>'+
    '<div class="grid pay-grid">'+fields+'</div><b id="posBalance" aria-live="polite">Faltam '+money(value)+'.</b>'+
    field('Cliente'+(db.mandatory?'':' (opcional, exceto fiado)'),'client','','text','id="posClient" maxlength="75" list="posClients"'+(db.mandatory?' required':''))+
    '<datalist id="posClients">'+db.lists[5].map(x=>'<option value="'+esc(x.name)+'">').join('')+'</datalist>'+
    '<div id="posCredit" hidden>'+field('Vencimento do fiado','due',today(7),'date','min="'+today()+'"')+'</div>',
    f => {
      if (!cart.length || shift!==db.shift || value!==total()) return 'O pedido mudou. Confira o caixa.';
      const {parts,change,error}=posSplit(f,value);
      if (error) return error;
      const client=(f.client||'').trim();
      if ((db.mandatory||parts[3]) && !client) return 'Informe o cliente.';
      if (parts[3] && (!/^\d{4}-\d{2}-\d{2}$/.test(f.due)||f.due<today()||!Number.isFinite(Date.parse(f.due))||new Date(f.due).toISOString().slice(0,10)!==f.due)) return 'Confira o vencimento do fiado.';
      if (cart.some(([j,q])=>!db.products[j].service && db.products[j].stock<q)) return 'Estoque insuficiente.';
      const lines=cart.map(([j,q])=>({name:db.products[j].name,price:db.products[j].price,qty:q,stocked:!db.products[j].service}));
      const cost=sum(cart,([j,q])=>db.products[j].cost*q);
      if (!Number.isSafeInteger(cost)) return 'Confira o custo do pedido.';
      db.sales.unshift({id:uid(),shift:shift.id,seller:db.role===1?'Ana':'Wesley',name:detail(),items:cart,lines,
        day:today(),time:posTime(),value,cost,method:parts[3]?3:parts.findIndex(n=>n>0),parts,change,client,due:parts[3]?f.due:''});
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
        (x.cancel?'':closed?tag('Turno fechado'):btn('Estornar','refund('+i+')','link')));
    }
    return [esc(x.name)+(x.quick?' · Avulsa':'')+(x.cancel?' · Estornada':''),date(x.day),tag(esc(saleLabel(x)),saleDue(x)?'warn':''),money(x.value),...actions];
  }));
}
function refund(i) {
  const x=db.sales[i];
  if (!x || x.cancel || !allowed(1) || (db.role===1 && x.seller!=='Ana')) return;
  if (x.shift && x.shift!==db.shift?.id) return notify('O turno dessa venda foi encerrado.');
  if (!confirm('Estornar '+money(x.value)+'? O saldo e o estoque movimentado serão corrigidos.')) return;
  x.cancel=true;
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
  const parts=pay.map((p,j)=>salePart(x,j)?line(p,money(salePart(x,j))):'').join('');
  show('Recibo de simulação','<div class="receipt"><h2>'+esc(db.store)+'</h2><small>'+esc(x.quick?x.day.split('-').reverse().join('/')+' · Lançada em '+new Date(x.recordedAt).toLocaleString('pt-BR'):x.time||x.day)+' · '+esc(x.seller)+' · '+esc(x.id)+'</small>'+
    (x.cancel?'<h2>Venda estornada</h2>':'')+items+line('Total',money(x.value))+parts+
    (x.change?line('Dinheiro entregue',money(salePart(x,2)+x.change))+line('Troco',money(x.change)):'')+
    line('Cliente',esc(x.client||'Balcão'))+(!x.cancel && saleDue(x)?line('Vencimento',esc(x.due)):'')+
    '<small>Sem valor fiscal · Dados de demonstração</small></div><div class="row wrap block">'+btn('Imprimir','window.print()')+btn('Voltar ao caixa','modal.close()','primary')+'</div>');
}

// Registro avulso: data da venda e momento de digitação têm significados distintos.
function quickSale(){
 if(!allowed(1))return;
 const id=uid();
 form('Registrar venda',
  posMoneyInput('Valor recebido','value','','required autofocus')+
  field('Data da venda','day',today(),'date','required max="'+today()+'" min="1900-01-01"')+
  select('Como recebeu?','method',pay.slice(0,3))+
  '<details><summary>Descrição, custo e quantidade de vendas</summary>'+
  field('Descrição','label','','text','maxlength="100"')+
  posMoneyInput('Custo total dos itens','cost')+
  num('Número de vendas incluídas','count',1,1,1)+'</details>'+
  '<small>Registre uma venda ou o total de uma forma de pagamento. Inclua só o que ainda não lançou. O valor entra no financeiro sem alterar a gaveta ou o estoque.</small>',
  f=>recordQuick(f,id),'Salvar venda');
}
function recordQuick(f,id){
 if(!allowed(1)||db.sales.some(x=>x.id===id))return 'Lançamento indisponível ou já salvo.';
 const day=f.day,value=posCents(f.value),cost=posCents(f.cost),method=Number(f.method),count=Number(f.count||1);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<'1900-01-01'||day>today()||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return 'Confira a data da venda.';
 if(!Number.isSafeInteger(value)||value<1||!Number.isSafeInteger(cost)||!['0','1','2'].includes(f.method)||!Number.isInteger(count)||count<1||count>1000000)return 'Confira o valor, o custo e a quantidade.';
 const name=(f.label||'').trim()||(count===1?'Venda avulsa':'Resumo de '+count+' vendas');
 const rows=sales().filter(x=>x.day===day&&salePart(x,method)>0)
 if(rows.length&&!confirm('Já existem '+money(sum(rows,x=>salePart(x,method)))+' em '+pay[method]+' nessa data. Somar mais '+money(value)+'?'))return 'Confira os lançamentos antes de somar.';
 const entry={id,day,recordedAt:new Date().toISOString(),name,value,method,cost,count,costMissing:!String(f.cost??'').trim(),seller:db.role===1?'Ana':'Wesley',items:[],stockApplied:false,quick:true};
 const next={...db,sales:[entry,...db.sales]};
 try{sessionStorage.setItem(key,JSON.stringify(next))}catch{return 'Sem espaço na sessão. A venda não foi registrada.'}
 db=next;posHistoryPage=0;
}
