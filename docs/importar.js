'use strict';
// A importação só produz um novo estado após validar o lote inteiro.
const GZImport = (() => {
  const MAX = 1000;
  const clean = v => String(v ?? '').trim();
  const norm = v => clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const code = v => clean(v).toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ');
  function requireValue(ok, message) { if (!ok) throw new Error(message); }

  function csv(source) {
    let text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
    const first = text.split('\n',1)[0].replace(/"[^"]*"/g,'');
    const delimiter = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
    let rows = [], row = [], value = '', quoted = false, afterQuote = false;
    for (let i=0; i<=text.length; i++) {
      const c = text[i] ?? '\n';
      if (quoted) {
        if (c !== '"') value += c;
        else if (text[i+1] === '"') { value += '"'; i++; }
        else { quoted = false; afterQuote = true; }
      } else if (c === delimiter || c === '\n') {
        requireValue(row.length < 80, 'O limite é de 80 colunas.');
        row.push(clean(value)); value = ''; afterQuote = false;
        if (c === '\n') {
          rows.push(row); row = [];
          requireValue(rows.length <= MAX+1, 'Separe o arquivo em lotes de até 1.000 linhas.');
        }
      } else if (c === '"' && !clean(value) && !afterQuote) quoted = true;
      else {
        requireValue(!afterQuote || !clean(c), 'Confira o separador e as aspas do arquivo CSV.');
        value += c;
      }
    }
    requireValue(!quoted, 'Feche as aspas do último campo.');
    return rows;
  }
  function amount(raw, field, zero=false) {
    const v = raw.replace(/^R\$\s*/i,'');
    const str = /^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(v) ? v.replace(/\./g,'') : v;
    requireValue(/^\d{1,8}([,.]\d{1,2})?$/.test(str), 'Revise '+field+'. Use reais com até duas casas decimais.');
    const n = Math.round(Number(str.replace(',','.'))*100);
    requireValue(zero || n>0, field+' deve ser maior que zero.');
    return n;
  }
  function day(raw) {
    let v = raw;
    if (/^\d{5}$/.test(raw)) v = new Date((Number(raw)-25569)*86400000).toISOString().slice(0,10);
    const m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) v = m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
    const d = new Date(v+'T00:00:00Z');
    requireValue(/^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(+d) && d.toISOString().slice(0,10)===v,'Confira a data. Use dia/mês/ano.');
    return v;
  }
  const fields = {
    id:['Identificador','id','codigo','referencia','idvenda','idexterno','documento'],
    day:['Data','data da venda','dia','data de venda','data do lançamento'],
    product:['Produto','nome','item','descricao','produto ou serviço','nome do produto'],
    qty:['Quantidade','qtd','qtde','unidades'], value:['Valor total','valor','total','valor da venda','valor bruto','total da venda'],
    payment:['Pagamento','forma de pagamento','meio de pagamento','forma pagamento'],
    client:['Cliente','nome do cliente'], due:['Vencimento','data de vencimento'],
    cost:['Custo unitário','custo','preço de custo','custo un'],
    price:['Preço de venda','preco','valor unitário','preço unitário'],
    stock:['Estoque','saldo','quantidade','qtd','saldo atual','estoque atual'],
    detail:['Detalhe','observacao','categoria','tamanho','lote'],
    name:['Nome','razao social','cliente','fornecedor','nome do cliente','nome do fornecedor'],
    contact:['Contato','telefone','celular','email','detalhe'],
    desc:['Descrição','nome','conta','historico'], type:['Tipo','movimento','natureza'], status:['Situação','status','estado']
  };
  const specs = {
    vendas: { title:'Vendas', module:1, req:['product','day','qty','value','payment'], opt:['id','client','due','cost'],
      sample:()=>[db.products[0]?.name || 'Café',today(),1,'9,90','Pix','V-001','Marina','', '3,00'],
      help:'Cada linha representa uma venda. Use o total da venda, sem multiplicar pela quantidade. No fiado informe cliente e vencimento. Produtos fora do catálogo exigem o custo unitário.' },
    servicos: { title:'Serviços', module:3, req:['product','price','cost'], opt:['detail'], sample:()=>['Consultoria','80,00','20,00','Uma hora'], help:'Serviços não têm saldo de estoque. Nome, preço e custo são obrigatórios.' },
    estoque: { title:'Estoque', module:3, req:['product','stock'], opt:['price','cost','detail'],
      sample:()=>['Cacau',10,'8,50','3,00','Lote A'],
      help:'O nome identifica o item. Para novos produtos, informe preço e custo. Nos existentes, campos opcionais vazios preservam os valores anteriores.' },
    contas: { title:'Contas', module:2, req:['desc','day','type','value'], opt:['status','id'],
      sample:()=>['Embalagens',today(),'Saída','120,00','Pendente','C-001'],
      help:'Use Entrada ou Saída. A situação pode ser Pendente, Pago ou Recebido. Em branco, a conta fica pendente. A data indica o vencimento ou a liquidação.' },
    clientes: { title:'Clientes', module:5, req:['name'], opt:['contact'], sample:()=>['Ana Silva','Contato fictício'], help:'Nomes já cadastrados são bloqueados para evitar duplicidades.' },
    fornecedores: { title:'Fornecedores', module:6, req:['name'], opt:['contact'], sample:()=>['Distribuidora Norte','Contato fictício'], help:'Nomes já cadastrados são bloqueados para evitar duplicidades.' }
  };
  const keys = t => specs[t].req.concat(specs[t].opt);
  const permitted = t => db.plan>=1 && Object.hasOwn(specs,t) && allowed(specs[t].module);
  function mapping(t,header) {
    const map = {};
    for (const k of keys(t)) {
      const matches = fields[k].map(norm);
      map[k] = header.findIndex(v=>matches.includes(norm(v)));
    }
    return map;
  }
  function prepare(type,rows,options={}) {
    requireValue(permitted(type),'Importação indisponível para esse perfil ou plano.');
    requireValue(rows.length>1 && rows.length<=MAX+1,'Use um cabeçalho e entre 1 e 1.000 linhas.');
    const spec=specs[type], cols=keys(type), header=rows[0], map=options.map||mapping(type,header);
    requireValue(header.length>0 && header.length<=80,'Confira o cabeçalho de até 80 colunas.');
    const selected = cols.map(k=>map[k]).filter(i=>i>=0);
    requireValue(selected.length===new Set(selected).size,'Selecione uma coluna diferente para cada campo.');
    for (const k of spec.req) requireValue(map[k]>=0,'Vincule a coluna '+fields[k][0]+'.');
    const next = structuredClone(db), changes=[], errors=[], records=[], seen=new Set(), index=new Map();
    const itemIndex = type==='clientes'||type==='fornecedores' ? next.lists[spec.module] : next.products;
    itemIndex.forEach((p,i)=>index.set(code(p.name),index.has(code(p.name))?-1:i));
    for(const row of type==='vendas'?db.sales:type==='contas'?db.accounts:[]) if(row.importKey) seen.add(row.importKey);
    const takeStock = type==='vendas' && options.stock;
    if(takeStock)requireValue(allowed(3),'O perfil precisa de acesso ao estoque para dar baixa.');
    if(takeStock||type==='estoque') requireValue(!cart.length,'Finalize ou limpe o pedido antes de alterar o estoque.');
    let total = 0;
    for (let n=1;n<rows.length;n++) {
      let row=rows[n];
      if(!row.some(clean)) continue;
      try {
        requireValue(!row.slice(header.length).some(clean),'Há valores sem cabeçalho. Confira os separadores.');
        const f={};
        for(const k of cols) {
          f[k]=clean(row[map[k]]);
          requireValue(f[k]||!spec.req.includes(k),'Preencha '+fields[k][0]+'.');
          requireValue(f[k].length<=150 && !/[\u0000-\u0008\uFFFD]/.test(f[k]),'Revise '+fields[k][0]+'. Use UTF-8 e até 150 caracteres.');
        }
        const key=code(f.product||f.name), j=index.get(key), p=next.products[j];
        let label=f.product||f.name||f.desc, action='Cadastrar', preview='', detail='';
        if(type==='vendas'||type==='contas') {
          const d=day(f.day), value=amount(f.value,'Valor'), importKey=f.id?'id:'+code(f.id):JSON.stringify([code(label),d,value,f.qty?+f.qty:0,code(f.client),norm(f.payment||f.type)]);
          requireValue(!seen.has(importKey), 'Registro repetido. Para movimentos distintos, informe identificadores exclusivos.');
          if(type==='vendas'){
            requireValue(!p?.inactive,'Produto desativado.');
            requireValue(d<=today(),'Não é possível importar uma venda futura.');
            requireValue(/^\d{1,6}$/.test(f.qty)&&+f.qty>0,'Quantidade deve ser um inteiro positivo.');
            const q=+f.qty, method=[['pix'],['cartao','credito','debito','cartaodecredito','cartaodedebito'],['dinheiro','especie'],['fiado','aprazo','prazo']].findIndex(group=>group.includes(norm(f.payment)));
            requireValue(method>=0,'Use Pix, cartão, dinheiro ou fiado.');
            requireValue(!(db.mandatory||method===3)||f.client,'Informe o cliente.');
            const due=method===3?day(f.due):d;
            requireValue(due>=d,'Vencimento anterior à venda.');
            requireValue(j!==-1,'Nome ambíguo no catálogo. Corrija os produtos repetidos.');
            requireValue(p||(!takeStock && f.cost),'Produto ausente. Cadastre-o ou informe o custo sem dar baixa.');
            const cost=(f.cost?amount(f.cost,'Custo',true):p.cost)*q;
            requireValue(Number.isSafeInteger(cost),'Custo total muito alto.');
            const stockApplied=!!takeStock && !p.service;
            if(stockApplied){
              requireValue(p.stock>=q,'Estoque insuficiente para a baixa.');
              p.stock-=q;
            }
            records.push({id:uid(),importKey,imported:true,stockApplied,day:d,value,name:label,items:p?[[j,q]]:[],qty:q,cost,method,client:f.client,due,seller:db.role===1?'Ana':'Importação'});
            detail=q+' un. · '+pay[method]+' · '+d;
            action=stockApplied?'Baixar '+q+' un.':p?'Sem baixa':'Sem vínculo';
          }else{
            const kind=norm(f.type), income=['entrada','receita','areceber','receber'].includes(kind), status=norm(f.status);
            requireValue(income||['saida','despesa','apagar','pagar'].includes(kind),'Use Entrada ou Saída.');
            const done=['liquidado','liquidada','pago','paga','recebido','recebida'].includes(status);
            requireValue(done||['','pendente','aberto','emaberto'].includes(status),'Situação desconhecida.');
            requireValue(!done||d<=today(),'Liquidação com data futura.');
            records.push({name:label,day:d,value,income,done,importKey,imported:true});
            action=done?'Liquidada':'Pendente';detail=(income?'Entrada':'Saída')+' · '+d;
          }
          preview=money(value);total+=value;seen.add(importKey);
        }else{
          requireValue(!seen.has(key),'Nome repetido no arquivo.');
          if(type==='servicos'){
            requireValue(j===undefined,'Produto ou serviço já existente.');
            const item={name:label,price:amount(f.price,'Preço'),cost:amount(f.cost,'Custo',true),stock:0,service:true,detail:f.detail};
            next.products.push(item);detail=money(item.price)+' · custo '+money(item.cost);preview='Serviço';
          }else if(type==='estoque'){
            requireValue(/^\d{1,7}$/.test(f.stock),'Saldo deve ser inteiro não negativo.');
            requireValue(j!==-1,'Vários produtos com o mesmo nome.');
            requireValue(!p||options.update,'Produto existente. Para substituir o saldo, marque a opção de atualização.');
            requireValue(!p?.inactive,'Produto desativado.');
            requireValue(!p?.service,'Serviços não possuem saldo de estoque.');
            requireValue(p||(f.price&&f.cost),'Produto novo exige preço e custo.');
            const item={...p,name:p?.name||label,price:f.price?amount(f.price,'Preço'):p.price,cost:f.cost?amount(f.cost,'Custo',true):p.cost,detail:f.detail||p?.detail||'',stock:+f.stock,service:false};
            next.products[j??next.products.length]=item;
            action=p?'Atualizar':'Cadastrar';detail=money(item.price)+' · custo '+money(item.cost);
            preview=(p?p.stock+' → ':'')+item.stock+' un.';
          }else{
            requireValue(j===undefined,'Cadastro já existente.');
            itemIndex.push({name:label,detail:f.contact});detail=f.contact;
          }
          seen.add(key);
        }
        changes.push([n+1,label,detail,preview,action]);
      } catch(e) { errors.push([n+1,e.message]); }
    }
    requireValue(changes.length||errors.length,'O arquivo não contém linhas preenchidas.');
    if(type==='vendas') next.sales=records.concat(next.sales).sort((a,b)=>b.day.localeCompare(a.day));
    if(type==='contas') next.accounts=records.concat(next.accounts);
    return {next:errors.length?null:next,changes,errors,total};
  }
  function open(type='vendas'){
    const choices=Object.keys(specs).filter(permitted);
    if(!choices.length)return notify('Importação disponível a partir do Starter em módulos autorizados.');
    if(!choices.includes(type))type=choices[0];
    const spec=specs[type], fieldsList=keys(type);
    let rows, version=0, result;
    const acceptsXlsx=typeof window.lerXlsx==='function';
    show('Importar dados',`<div class="importer stack block">
      <div class="between"><label>Destino <select id="impType">${choices.map(k=>'<option value="'+k+'" '+(k===type?'selected':'')+'>'+specs[k].title+'</option>').join('')}</select></label>
      <div class="row wrap"><button id="impModel">Baixar modelo CSV</button><button onclick="modal.close();undoLastImport()">Reverter último lote</button></div></div>
      <p class="sub">${spec.help}</p>
      <label class="import-drop">Selecione ou arraste um arquivo CSV${acceptsXlsx?' ou XLSX':''}
        <input id="impFile" type="file" accept=".csv,.tsv${acceptsXlsx?',.xlsx':''}">
      </label>
      <small>Até 1.000 linhas e 2 MB. Use dados fictícios. O arquivo é lido nesta aba, sem envio ao Drive.</small>
      ${type==='estoque'?check('Substituir saldos de itens existentes e atualizar os campos informados','impUpdate',false):''}
      ${type==='vendas'&&allowed(3)?check('Baixar estoque dessas vendas. Deixe desmarcado se o saldo já inclui essas saídas.','impStock',false):''}
      <div id="impMap"></div><div id="impStatus" aria-live="polite"></div>
      <div class="import-actions between wrap"><button onclick="modal.close()">Cancelar</button><button class="primary" id="impSave" disabled>Confirmar importação</button></div></div>`);
    $('impType').onchange=e=>open(e.target.value);
    const input=$('impFile'), out=$('impStatus'), save=$('impSave'), target=$('impMap');
    $('impModel').onclick=()=>{
      const values=spec.sample().map(v=>'"'+String(v).replace(/^[=+@-]/,"'").replace(/"/g,'""')+'"');
      download(fieldsList.map(k=>fields[k][0]).join(';')+'\r\n'+values.join(';'),'GiroZelo-'+type+'.csv');
    };
    function preview(){
      result=null;save.disabled=true;
      if(!rows)return;
      try{
        const map=Object.fromEntries(fieldsList.map(k=>[k,+$('imp_'+k).value]));
        result=prepare(type,rows,{map,stock:!!modal.querySelector('[name=impStock]')?.checked,update:!!modal.querySelector('[name=impUpdate]')?.checked});
        const {errors,changes,total}=result;
        let html=tag((errors.length+changes.length)+' processadas')+' '+tag(errors.filter(x=>/repetido|existente/.test(x[1])).length+' duplicidades')+' '+tag(changes.length+' válidas')+(total?' · Soma dos valores '+money(total):'');
        if(errors.length){
          html+=' '+tag(errors.length+' com erro','bad')+'<p class="sub">Nada foi alterado. Corrija as colunas ou o arquivo e envie novamente.</p>';
          html+=errors.slice(0,5).map(([n,msg])=>'<p class="bad">Linha '+n+' · '+esc(msg)+'</p>').join('')+'<button id="impErrors">Baixar erros</button>';
        }
        if(changes.length)html+='<div class="import-preview">'+table(['Linha','Registro','Detalhes','Valor ou saldo','Ação'],changes.slice(0,10).map(row=>row.map(esc)))+'</div><small>Prévia de '+Math.min(changes.length,10)+' de '+changes.length+' linhas válidas.</small>';
        out.innerHTML=html;
        if(errors.length)$('impErrors').onclick=()=>download('Linha;Erro\r\n'+errors.map(([n,msg])=>n+';"'+msg.replace(/"/g,'""')+'"').join('\r\n'),'erros.csv');
        save.disabled=!result.next;save.textContent=errors.length?'Revise os erros':'Importar '+changes.length+' registro(s)';
      }catch(e){out.textContent=e.message}
    }
    input.onchange=async()=>{
      const ticket=++version,file=input.files[0];
      result=rows=null;target.innerHTML='';save.disabled=true;out.textContent='';
      if(!file)return;
      try{
        requireValue(file.size<=2000000,'Selecione um arquivo de até 2 MB.');
        requireValue(/\.(csv|tsv|xlsx)$/i.test(file.name),'Use CSV ou XLSX.');
        out.textContent='Lendo arquivo…';
        const data=/\.xlsx$/i.test(file.name)?await window.lerXlsx(file,type):csv(await file.text());
        if(version!==ticket||!input.isConnected)return;
        requireValue(data.length>1 && data.length<=MAX+1 && data[0]?.length<=80,'Use até 80 colunas e entre 1 e 1.000 linhas de dados.');
        rows=data;
        const header=rows[0], map=mapping(type,header);
        target.innerHTML='<b>Confira as colunas</b> <small>• * obrigatório</small><div class="import-map">'+fieldsList.map(k=>'<label>'+fields[k][0]+(spec.req.includes(k)?' *':'')+'<select id="imp_'+k+'"><option value="-1">Não vincular</option>'+Array.from(header,(v,j)=>'<option value="'+j+'" '+(map[k]===j?'selected':'')+'>'+(j+1)+' · '+esc(clean(v).slice(0,60))+'</option>').join('')+'</select></label>').join('')+'</div>';
        preview();
      }catch(e){if(version===ticket)out.textContent=e.message}
    };
    target.onchange=preview;
    for(const c of modal.querySelectorAll('.importer [type=checkbox]'))c.onchange=preview;
    save.onclick=()=>{
      if(!result?.next||save.disabled)return;
      preview();
      if(!result?.next)return;
      try{
        sessionStorage.setItem(key,JSON.stringify(result.next));
      }catch{out.textContent='Sem espaço ou acesso ao armazenamento da aba. Reduza o lote ou habilite o armazenamento no navegador.';return}
      save.disabled=true;rememberImport(db,result.next);db=result.next;modal.close();render();notify(spec.title+' · '+result.changes.length+' registro(s) importado(s)');
    };
  }
  return {open,prepare,csv,mapping};
})();
function importer(tipo='vendas'){GZImport.open(tipo)}

let lastImport=null;
function rememberImport(before,after){
 lastImport={before,after:JSON.stringify(after)};
}
function undoLastImport(){
 if(db.role!==0)return notify('Somente o proprietário pode reverter esta importação.');
 if(!lastImport||lastImport.after!==JSON.stringify(db)||cart.length||db.shift)return notify('Não foi possível reverter: existem mudanças posteriores, turno ou pedido aberto.');
 if(!confirm('Reverter a última importação desta aba?'))return;
 try{sessionStorage.setItem(key,JSON.stringify(lastImport.before))}catch{return notify('Não foi possível preservar a sessão.')}
 db=lastImport.before;lastImport=null;render();notify('Importação revertida.');
}
