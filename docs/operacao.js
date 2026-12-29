'use strict';

// Operações da prévia. O extrato de vendas permanece no PDV.
function operationPanel() {
  if (!allowed(3) || !db.products.some(p => !p.inactive&&!p.service)) return '';
  const history = db.stockLog || [];
  const actions = (allowed(2) ? btn('Registrar compra','stockForm(true)','primary',14) : '') +
    btn('Conferir inventário','stockForm(false)') +
    (history.length ? btn('Histórico ('+history.length+')','stockHistory(0)') : '');
  return card('Movimentar estoque','<div class="row wrap">'+actions+'</div>'+
    (history.length ? line(esc(history[0].name),stockDelta(history[0])+' · saldo '+history[0].after) : ''));
}
function stockDelta(m) {
  const d=m.after-m.before;
  return (d>0?'+':'')+d+' un.';
}
function stockHistory(pageIndex=0) {
  if (!allowed(3)) return;
  const history=db.stockLog||[], start=pageIndex*15;
  const rows=history.slice(start,start+15).map(m=>[
    date(m.day),esc(m.name),m.purchase?'Compra':'Contagem',esc(m.note),m.before,stockDelta(m),m.after,
    ...(allowed(2)?[m.purchase?money(m.amount):'—']:[])
  ]);
  show('Compras e contagens',table(['Data','Produto','Tipo','Fornecedor ou motivo','Antes','Variação','Saldo',...(allowed(2)?['Valor']:[])],rows)+
    '<div class="row wrap">'+(start?btn('Anterior','stockHistory('+(pageIndex-1)+')'):'')+
    (start+15<history.length?btn('Próxima','stockHistory('+(pageIndex+1)+')'):'')+'</div>');
}
function stockForm(purchase) {
  if (!allowed(3) || (purchase && !allowed(2))) return;
  const items=db.products.map((p,i)=>p.inactive||p.service?'':'<option value="'+i+'">'+esc(p.name)+' · '+p.stock+' un.</option>').join('');
  const productSelect='<label>Produto<select name="item" required>'+items+'</select></label>';
  const fields=purchase?
    num('Quantidade recebida','qty','',1,1)+
    field('Custo por unidade (R$)','unit','','text','required inputmode="decimal" placeholder="0,00"')+
    field('Fornecedor (opcional)','note','','text','maxlength="120"')+
    select('Pagamento','payment',['Pago hoje','A pagar'])+
    field('Vencimento se for a prazo','due',today(),'date','min="'+today()+'"')+
    '<small>A compra atualiza o custo médio do produto e gera uma saída no financeiro.</small>':
    num('Quantidade total contada','qty','',0,1)+field('Motivo da conferência','note','','text','maxlength="120" required')+
    '<small>O saldo será substituído pela contagem. Nenhum pagamento será lançado.</small>';
  const request=uid();
  form(purchase?'Registrar compra':'Conferir inventário',productSelect+fields,
    f=>recordStock(f,purchase,request),purchase?'Confirmar compra':'Salvar contagem');
}
function recordStock(f,purchase,request) {
  if (!allowed(3) || (purchase && !allowed(2))) return 'Perfil sem acesso a esta operação.';
  if (!request || db.stockLog?.some(m=>m.id===request)) return 'Operação já registrada.';
  const index=Number(f.item),p=db.products[index],qty=Number(f.qty),note=String(f.note||'').trim();
  if (!/^\d+$/.test(f.item) || !p || p.inactive || p.service) return 'Selecione um produto com estoque.';
  if (cart.some(([i])=>i===index)) return 'Retire este produto do pedido aberto antes da alteração.';
  if (!/^\d{1,7}$/.test(f.qty) || !Number.isSafeInteger(qty) || (purchase && qty===0)) return 'Confira a quantidade em unidades inteiras.';
  if (note.length>120 || (!purchase && !note)) return 'Informe o motivo da contagem em até 120 caracteres.';
  const before=p.stock, after=purchase?before+qty:qty;
  if (!Number.isSafeInteger(after) || after<0 || after>9999999) return 'Saldo fora do limite da prévia.';
  const entry={id:request,day:today(),index,name:p.name,before,after,purchase,note,role:db.role};
  let accountEntry, cost=p.cost;
  if (purchase) {
    const unit=posCents(f.unit), amount=qty*unit, inventoryValue=before*p.cost+amount;
    if (!(unit>0) || !Number.isSafeInteger(amount) || !Number.isSafeInteger(inventoryValue)) return 'Confira o custo por unidade.';
    if (!['0','1'].includes(f.payment)) return 'Selecione o pagamento.';
    const done=f.payment==='0',day=done?today():f.due;
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || day<today() || !Number.isFinite(Date.parse(day)) ||
        new Date(day).toISOString().slice(0,10)!==day) return 'Confira a data de vencimento.';
    cost=Math.round(inventoryValue/after);
    Object.assign(entry,{unit,amount,cost});
    accountEntry={stockPurchase:request,name:'Compra · '+p.name+(note?' · '+note:''),value:amount,day,done,income:false};
  }
  const products=db.products.slice();
  products[index]={...p,stock:after,cost};
  const next={...db,products,stockLog:[entry,...(db.stockLog||[])],
    accounts:purchase?[accountEntry,...db.accounts]:db.accounts};
  try {sessionStorage.setItem(key,JSON.stringify(next))}
  catch {return 'Sem espaço na sessão. Nenhum lançamento foi aplicado.'}
  db=next;
}
