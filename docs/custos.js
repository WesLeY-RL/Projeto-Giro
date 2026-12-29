'use strict';
// Valores internos em centavos. Fichas e cenários são estimativas, sem baixa ou lançamento.
const GZCosts=(()=>{
 const salary=['Salário bruto','Horas extras (valor)','Transporte','Alimentação','Benefícios','Comissões','Encargos','Férias','Terço de férias','13º salário','Outros'];
 const expenses=['Materiais ou mercadorias','Embalagem','Energia','Água','Gás','Deslocamento','Combustível','Equipamentos','Perdas em reais','Outros gastos'];
 const titles=['Operação e meta de lucro','Equipe e contratação','Produto ou serviço','Simular mudanças'];
 const percent=x=>x==null?'Sem base':(x*100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
 const valid=(condition,msg)=>{if(!condition)throw Error(msg)};
 function n(v,min=0,max=10000000){
  const x=Number(v||0);valid(Number.isFinite(x)&&x>=min&&x<=max,'Confira os valores e limites dos campos.');return x
 }
 const cents=v=>Math.round(n(v)*100);
 const totalFields=(list,d)=>sum(list.map((_,i)=>cents(d['v'+i])));
 function goal(base,d){
  const {fixed,variable,gross}=base;
  const days=n(d.days,1,31),target=cents(d.target),rate=d.rate===''||d.rate==null?(gross>0?(gross-variable)/gross:null):n(d.rate,0,100)/100;
  const minimum=rate>0?Math.ceil(fixed/rate):null,needed=rate>0?Math.ceil((fixed+target)/rate):null;
  const unit=cents(d.ticket);
  return {rate,minimum,needed,remaining:needed===null?null:Math.max(0,needed-gross),daily:needed===null?null:Math.ceil(needed/days),units:unit&&needed!==null?Math.ceil(needed/unit):null};
 }
 function team(base,d){
  const count=n(d.people,1,10000),days=n(d.days,1,31),hours=n(d.hours,.01,744);
  const total=+d.mode===1?totalFields(salary,d)*count:cents(d.total),monthly=total/count;
  const extra=d.included?0:total;
  return {monthly,year:monthly*12,day:monthly/days,hour:monthly/hours,total,extra,share:total/(base.fixed+base.variable+extra||1),result:base.gross-base.variable-base.fixed-extra}
 }
 const units=['un','kg','g','L','mL'],factors=[1,1000,1,1000,1],families=[0,1,1,2,2];
 function materials(d){
  let value=0;
  for(let i=0;d['part'+i]!==undefined;i++){
   const a=+d['buyUnit'+i],b=+d['useUnit'+i];
   valid(families[a]===families[b],'Use medidas compatíveis para o mesmo ingrediente.');
   value+=cents(d['price'+i])*n(d['used'+i])*factors[b]/(n(d['bought'+i],.00001)*factors[a]);
  }
  return value
 }
 function price(base,d){
  const amount=n(d.amount,1),hours=n(d.time)/60,labor=cents(d.wage)*hours*n(d.people,1),ingredients=materials(d);
  const direct=totalFields(expenses,d)+labor+ingredients;
  const mode=+d.allocation;
  const share=mode===0?0:mode<=2?amount/n(d.volume,1):mode===3?hours/n(d.productive,.01):mode===4?cents(d.revenue)/n(base.gross,1,Number.MAX_SAFE_INTEGER):n(d.share,0,100)/100;
  valid(share<=1,'A parcela do lote excede o total mensal. Confira a base de distribuição.');
  const allocated=base.fixed*share,unit=(direct+allocated)/amount;
  const tax=[d.fees,d.tax,d.commission].reduce((a,b)=>a+cents(b),0),margin=cents(d.margin);
  valid(tax+margin<10000,'Taxas, impostos, comissões e margem devem somar menos de 100%.');
  const minimum=Math.ceil(unit*10000/(10000-tax)),suggested=Math.ceil(unit*10000/(10000-tax-margin));
  const current=cents(d.current),sale=current||suggested,actual=Math.round(sale*(1-n(d.discount,0,100)/100)),profit=actual*(1-tax/10000)-unit;
  return {ingredients,labor,direct,allocated,unit,minimum,suggested,actual,profit,contribution:profit+allocated/amount,margin:actual?profit/actual:null,markup:unit?(actual-unit)/unit:null,discount:sale?Math.max(0,1-minimum/sale):null,hour:hours?(direct+allocated)/hours:null,delta:current?suggested-current:null}
 }
 const config=()=>db.costPlan||{days:22,open:8,productive:120,target:0,rate:''};
 const row=(label,value)=>line(label,value===null?'Sem base':money(Math.round(value)));
 function targetRows(base,d){
  const g=goal(base,d);
  return line('Margem de contribuição',percent(g.rate))+(g.rate>0?
   row('Para cobrir as contas no mês',g.minimum)+row('Por dia aberto',Math.ceil(g.minimum/d.days))+row('Meta com lucro desejado',g.needed)+row('Meta por dia',g.daily)+row('Falta vender',g.remaining)+(g.units!==null?line('Produtos ou serviços para a meta',g.units):''):
   '<p>'+(g.rate===null?'Informe uma margem de contribuição para simular.':'Sem equilíbrio viável com essa margem.')+'</p>')
 }
 function result(k,base,d){
  if(k===0){
   const total=base.fixed+base.variable,days=n(d.days,1,31),open=days*n(d.open,.01,24),productive=n(d.productive,.01);valid(productive<=open,'As horas produtivas excedem o horário de funcionamento.');
   return row('Custo mensal',total)+row('Por dia',total/days)+row('Por hora aberta',total/open)+row('Por hora produtiva',total/productive)+['atendimento','produto','serviço'].map((x,i)=>n(d['qty'+i])?row('Por '+x+' (base integral)',total/d['qty'+i]):'').join('')+targetRows(base,d)
  }
  if(k===1){
   const t=team(base,d);
   return row('Por pessoa no mês',t.monthly)+row('Por pessoa no ano',t.year)+row('Por pessoa por dia',t.day)+row('Por pessoa por hora',t.hour)+row('Equipe por mês',t.total)+line('Participação nos custos',percent(t.share))+row('Resultado após a simulação',t.result)
  }
  if(k===2){
   const p=price(base,d);
   return row('Ingredientes',p.ingredients)+row('Mão de obra',p.labor)+row('Diretos do lote',p.direct)+row('Fixos distribuídos',p.allocated)+row('Lote completo',p.direct+p.allocated)+row('Por hora',p.hour)+row('Custo por unidade ou serviço',p.unit)+row('Preço mínimo',p.minimum)+row('Preço sugerido',p.suggested)+row('Sugestão menos preço atual',p.delta)+row('Preço após desconto',p.actual)+row('Contribuição por unidade',p.contribution)+row('Lucro por unidade',p.profit)+line('Margem sobre o preço',percent(p.margin))+line('Markup sobre custo',percent(p.markup))+line('Desconto máximo sobre preço base',percent(p.discount))
  }
  const volume=1+n(d.volume,-100,10000)/100,changes=cents(d.hire)+cents(d.rent)+cents(d.energy)+cents(d.expansion)-cents(d.reduce);
  const gross=base.gross*volume*(1+n(d.price,-100,10000)/100),variable=base.variable*volume*(1+n(d.supplier,-100,10000)/100);
  const before=base.gross-base.variable-base.fixed,after=gross-variable-base.fixed-changes;
  valid(base.fixed+changes>=0,'A redução supera os custos fixos.');
  return row('Resultado atual',before)+row('Resultado simulado',after)+row('Variação',after-before)+row('Após investimento pontual',after-cents(d.equipment))+targetRows({gross,variable,fixed:base.fixed+changes},{days:d.days||22,rate:'',target:d.target})
 }
 function ingredient(i,d={}){
  return '<fieldset style="min-width:0;border:1px solid var(--edge);border-radius:12px">'+field('Ingrediente ou insumo','part'+i,d['part'+i]||'','text','maxlength="80"')+num('Preço da compra (R$)','price'+i,d['price'+i]||0)+num('Quantidade comprada','bought'+i,d['bought'+i]||1,.00001,.00001)+select('Medida de compra','buyUnit'+i,units,d['buyUnit'+i])+num('Quantidade usada','used'+i,d['used'+i]||0,0,.00001)+select('Medida usada','useUnit'+i,units,d['useUnit'+i])+'</fieldset>'
 }
 function fields(k,d){
  const val=(key,label,def=0,min=0,step='.01')=>num(label,key,d[key]??def,min,step);
  const group=list=>list.map((x,i)=>val('v'+i,x+' (R$)')).join('');
  const name=field('Nome da simulação ou função','name',d.name||'','text','maxlength="80"');
  const target=val('target','Lucro desejado no mês (R$)',config().target);
  if(k===0)return val('days','Dias abertos no mês',22,1,1)+val('open','Horas abertas por dia',8,.01)+val('productive','Horas produtivas no mês',120,.01)+target+field('Margem de contribuição manual (%)','rate',d.rate??'','number','min="0" max="100" step=".01"')+'<small>Em branco, usamos a proporção de vendas que sobra após custos variáveis. Os valores do mês podem estar incompletos.</small>'+val('ticket','Preço médio para calcular quantidade (R$)')+'<details><summary>Volumes mensais para custo médio</summary>'+['Atendimentos','Produtos','Serviços'].map((x,i)=>val('qty'+i,x,0,0,1)).join('')+'</details>';
  if(k===1)return name+val('people','Pessoas',1,1,1)+val('days','Dias trabalhados por mês',22,1,1)+val('hours','Horas mensais por pessoa',176,.01)+select('Cálculo','mode',['Simples • total da equipe','Detalhado • por pessoa'],d.mode)+val('total','Total mensal da equipe no modo simples (R$)')+'<details id="gzPay"><summary>Valores mensais por pessoa no modo detalhado</summary>'+field('Contratação e regime','regime',d.regime||'','text','maxlength="100"')+group(salary)+'</details>'+check('Já incluí essa equipe nas despesas do mês','included',!!d.included)+'<small>Informe os valores aplicáveis ao seu regime. A simulação não lança despesas.</small>';
  if(k===2){
   let list='';for(let i=0;d['part'+i]!==undefined;i++)list+=ingredient(i,d);
   return name+select('Usar preço e custo do catálogo','catalog',['Preencher manualmente',...db.products.filter(x=>!x.inactive).map(x=>x.name)])+
   val('amount','Rendimento do lote ou nº de serviços',1,1,1)+val('v0','Materiais ou custo direto do lote (R$)')+
   '<div id="gzMix">'+list+'</div>'+btn('Adicionar ingrediente','GZCosts.add()')+
   '<details><summary>Tempo e outros custos diretos</summary>'+val('time','Minutos no lote ou serviço')+val('people','Pessoas envolvidas',1,1,1)+val('wage','Hora de cada pessoa (R$)')+expenses.slice(1).map((x,i)=>val('v'+(i+1),x+' (R$)')).join('')+'</details>'+
   select('Distribuir os fixos mensais','allocation',['Sem rateio','Por produção • lote ÷ produção mensal','Por vendas • lote ÷ vendas mensais','Por tempo • horas do lote ÷ horas produtivas','Por receita • valor do lote ÷ faturamento mensal','Percentual do mês para este lote'],d.allocation)+
   '<div id="gzSplit">'+val('volume','Unidades produzidas ou vendidas no mês',1,1,1)+val('productive','Horas produtivas do mês',config().productive,.01)+val('revenue','Receita do lote (R$)')+val('share','Parcela personalizada (%)')+'</div>'+
   '<small>Evite repetir custos já incluídos nos materiais ou nos fixos. O cálculo não modifica o preço cadastrado.</small>'+
   val('margin','Margem desejada (%)')+val('current','Preço atual por unidade (R$)')+val('discount','Desconto simulado (%)')+'<details><summary>Percentuais sobre a venda</summary>'+val('fees','Taxas (%)')+val('tax','Impostos (%)')+val('commission','Comissões (%)')+'</details>'
  }
  return name+val('hire','Nova contratação mensal (R$)')+val('rent','Aumento do aluguel (R$)')+val('energy','Aumento da energia (R$)')+val('expansion','Expansão mensal (R$)')+val('reduce','Redução mensal dos fixos (R$)')+val('equipment','Equipamento à vista (R$)')+val('volume','Variação do volume (%)',0,-100)+val('price','Variação do preço ou desconto negativo (%)',0,-100)+val('supplier','Variação dos custos variáveis (%)',0,-100)+target+'<small>Custos variáveis acompanham o volume. O equipamento é descontado só uma vez.</small>'
 }
 function add(){
  const mix=$('gzMix'),i=mix.children.length;
  if(i>=50)return notify('Máximo de 50 insumos por ficha.');
  mix.insertAdjacentHTML('beforeend',ingredient(i))
 }
 function open(k,index){
  if(!allowed(2))return;
  const saved=db.costHistory?.[index],d=saved?.data||(k===0?config():{});
  show(titles[k],'<form class="stack">'+fields(k,d)+'<div id="gzResult" aria-live="polite"></div><button class="primary">'+(k===0?'Salvar parâmetros e meta':'Salvar simulação')+'</button></form>');
  const f=modal.querySelector('form'),out=$('gzResult');
  function update(event){
   if(event?.target.name==='catalog'&&+event.target.value){
    const product=db.products.filter(x=>!x.inactive)[+event.target.value-1];
    f.elements.namedItem('name').value=product.name;f.elements.current.value=product.price/100;f.elements.v0.value=product.cost/100;f.elements.amount.value=1
   }
   if(k===1){$('gzPay').open=+f.elements.mode.value===1;f.elements.total.parentElement.hidden=$('gzPay').open}
   if(k===2)Array.from($('gzSplit').children).forEach((el,i)=>el.hidden=!(i===0?[1,2].includes(+f.elements.allocation.value):i+2===+f.elements.allocation.value));
   const data=Object.fromEntries(new FormData(f)),base=costBase();if(k===3)data.days=config().days;
   try{const html=result(k,base,data);out.innerHTML='<b>Estimativa</b>'+html;return {k,data,base,date:today()}}
   catch(e){out.textContent=e.message}
  }
  f.oninput=update;update();
  f.onsubmit=e=>{
   e.preventDefault();const r=update();if(!r||!allowed(2))return;
   const next={...db,costHistory:[r,...(db.costHistory||[])]};
   if(k===0)next.costPlan=r.data;
   try{sessionStorage.setItem(key,JSON.stringify(next))}catch{return notify('Sem espaço para guardar a ficha.')}
   db=next;modal.close();render();notify('Estimativa salva nesta aba')
  }
 }
 function history(){
  if(!allowed(2))return;
  show('Estimativas salvas',(db.costHistory||[]).map(({k,date,data,base},i)=>'<details><summary>'+esc(date)+' · '+esc(data.name||titles[k])+'</summary>'+result(k,base,data)+btn('Reutilizar com custos atuais','GZCosts.open('+k+','+i+')')+'</details>').join(''))
 }
 return {goal,price,team,materials,open,add,history,config,result,targetRows,titles};
})();
function costPanel(){
 if(!allowed(2))return '';
 const b=costBase(),d=GZCosts.config(),total=b.fixed+b.variable;
 return card('Quanto custa manter o negócio?',line('Mês atual',money(total))+line('Por dia aberto',money(total/d.days))+line('Por hora produtiva',money(total/d.productive))+
 GZCosts.targetRows(b,d)+'<small>Estimativa com dados do mês. Confira dias e horas em Operação e meta de lucro.</small><div class="row wrap block">'+GZCosts.titles.map((x,i)=>btn(x,'GZCosts.open('+i+')',i===0?'primary':'')).join('')+(db.costHistory?.length?btn('Histórico de estimativas','GZCosts.history()'):'')+'</div>')
}
