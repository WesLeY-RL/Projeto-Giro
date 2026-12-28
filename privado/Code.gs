// GiroZelo | piloto individual, implantar somente para o proprietário.
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('GiroZelo • Caixa privado')
    .addMetaTag('viewport', 'width=device-width,initial-scale=1');
}

function novo_() {return {versao:1,turno:null,ultimo:null,historico:[],revisao:0};}
function exigir_(cond,msg){if(!cond)throw new Error(msg);}
function codigo_(x){return typeof x==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(x);}
function valor_(x){return Number.isSafeInteger(x)&&x>=0&&x<=10000000000;}
function id_(){return Utilities.getUuid();}
function alterar_(db,acao,v,agora){
  let t=db.turno;
  if(acao==='abrir'){
    exigir_(!t,'Já existe um turno. Atualize a tela.');
    exigir_(valor_(v.abertura),'Confira o valor de abertura.');
    db.turno={id:id_(),inicio:agora,abertura:v.abertura,esperado:v.abertura,pedidos:[],dinheiro:0,pix:0,cartao:0,fiado:0};
  }else{
    exigir_(t&&v.turno===t.id,'Turno incorreto ou encerrado. Atualize.');
    if(acao==='fechar'){
      exigir_(valor_(v.contagem),'Contagem inválida.');
      db.ultimo=[t.esperado,v.contagem,agora];
      db.historico.push(Object.assign({},t,{fim:agora,contagem:v.contagem,diferenca:v.contagem-t.esperado}));
      db.turno=null;
    }else{
      exigir_(acao==='vender'&&codigo_(v.id)&&Array.isArray(v.itens)&&v.itens.length>0&&v.itens.length<=100,'Venda inválida.');
      const chaves=['dinheiro','pix','cartao','fiado'];
      const p={id:v.id,turno:t.id,itens:v.itens.map(i=>{
        exigir_(typeof i.nome==='string'&&i.nome.trim()&&i.nome.length<=70&&valor_(i.preco)&&i.preco>0&&Number.isInteger(i.quantidade)&&i.quantidade>=1&&i.quantidade<=999,'Item inválido.');
        return {nome:i.nome.trim(),preco:i.preco,quantidade:i.quantidade};
      })};
      chaves.forEach(k=>{exigir_(valor_(v[k]),'Confira o pagamento.');p[k]=v[k]});
      const total=p.itens.reduce((s,i)=>s+i.quantidade*i.preco,0);
      exigir_(valor_(total)&&total===chaves.reduce((s,k)=>s+p[k],0),'A soma do pagamento não fecha.');
      if(p.fiado){
        exigir_(typeof v.cliente==='string'&&v.cliente.trim()&&v.cliente.length<=90&&typeof v.vencimento==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.vencimento)&&new Date(v.vencimento).toISOString().slice(0,10)===v.vencimento,'Confira cliente e vencimento.');
        p.cliente=v.cliente.trim();p.vencimento=v.vencimento;
      }
      let anterior=t.pedidos.find(x=>x.id===p.id);
      if(anterior){
        exigir_(JSON.stringify(anterior)===JSON.stringify({...p,instante:anterior.instante}),'Venda já registrada com outro conteúdo.');
        return false;
      }
      p.instante=agora;t.pedidos.unshift(p);chaves.forEach(k=>t[k]+=p[k]);t.esperado+=p.dinheiro;
    }
  }
  db.revisao++;
  return true;
}

function ler_(id){
  let url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?alt=media';
  const resp=UrlFetchApp.fetch(url,{headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true});
  exigir_(resp.getResponseCode()===200,'Drive indisponível. Verifique a autorização e o arquivo antes de repetir.');
  const db=JSON.parse(resp.getContentText('UTF-8'));
  exigir_(db.versao===1&&Array.isArray(db.historico)&&Number.isInteger(db.revisao),'Arquivo de caixa incompatível.');
  return db;
}
function caixa(acao,v){
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{
    const props=PropertiesService.getScriptProperties();
    let id=props.getProperty('GZ_FILE');
    if(!id){
      exigir_(acao==='consultar','Atualize a página para iniciar.');
      let folder=props.getProperty('GZ_FOLDER');
      if(!folder){
        folder=Drive.Files.create({name:'GiroZelo - Piloto privado',mimeType:'application/vnd.google-apps.folder'},null,{fields:'id'}).id;
        props.setProperty('GZ_FOLDER',folder);
      }
      id=Drive.Files.create({name:'Caixa.json',parents:[folder]},Utilities.newBlob(JSON.stringify(novo_()),'application/json','Caixa.json'),{fields:'id'}).id;
      props.setProperty('GZ_FILE',id);
    }
    const db=ler_(id);
    if(acao!=='consultar' && alterar_(db,acao,v,new Date().toISOString())){
      const blob=Utilities.newBlob(JSON.stringify(db),'application/json','Caixa.json');
      exigir_(blob.getBytes().length<(acao==='fechar'?4000000:3950000),'Limite do piloto atingido. Arquive os dados antes de ampliar.');
      Drive.Files.update({},id,blob,{fields:'id'});
    }
    return {turno:db.turno,ultimo:db.ultimo,revisao:db.revisao};
  }finally{lock.releaseLock()}
}
