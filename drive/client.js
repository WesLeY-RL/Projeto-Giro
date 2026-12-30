'use strict';
const cloud=!!window.google?.script?.run, info=document.querySelector('#syncText'),retryButton=$('retryDrive');
let fileHandle,baseline,version=null,revision=0,saving=false,dirty=false,loaded=false,pendingWrite=null,conflict=false,checking=false;
function statusDrive(t,retry=false){info.textContent=t;retryButton.hidden=!retry}
function remote(action,v,body=null,id=null){
 return new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).driveState(action,v,body,id))
}
function blank(){
 const initial=seed();
 return {...initial,store:'Meu negócio',products:[],sales:[],accounts:[],opening:0,lists:{4:[],5:[],6:[],11:[],13:[]},admin:[],tickets:[],staff:[],codes:[],errors:[],goal:100000,role:0,features:false}
}
function decode(raw){
 const obj=JSON.parse(raw);
 if(obj.schema!==1||!Number.isSafeInteger(obj.revision)||obj.revision<0||!(obj.data===null?obj.revision===0:obj.data.role===0&&[0,1,2,3].includes(obj.data.plan)&&['sales','accounts','products','orders'].every(k=>Array.isArray(obj.data[k]))))throw Error('Formato inválido');
 return obj
}
async function localRead(){
 const f=await fileHandle.getFile();
 if(f.size>4000000)throw Error('Arquivo grande');
 const raw=await f.text();
 return {raw,version:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)))).join('-')}
}
async function localWrite(job){
 const stream=await fileHandle.createWritable({mode:'exclusive'});
 try{
  const current=await localRead();
  if(current.version!==job.version){
   await stream.abort();
   const prev=decode(current.raw);
   return prev.request===job.id&&JSON.stringify(prev.data)===job.body?{version:current.version}:{conflict:true}
  }
  const raw=JSON.stringify({schema:1,revision:revision+1,updatedAt:new Date().toISOString(),request:job.id,data:JSON.parse(job.body)});
  if(new Blob([raw]).size>4000000)throw Error('Limite');
  await stream.write(raw);await stream.close();
  const check=await localRead();if(check.raw!==raw)return {conflict:true};
  return {version:check.version}
 }catch(e){try{await stream.abort()}catch{}throw e}
}
function confirmed(){statusDrive((cloud?'Drive confirmado':'Arquivo local confirmado · sincronização pelo Drive para computador')+' · '+new Date().toLocaleTimeString('pt-BR'))}
async function flush(){
 if(saving||conflict||!loaded||!dirty)return;
 saving=true;statusDrive('Salvando…')
 try{
  while(dirty){
   pendingWrite??={version,body:JSON.stringify(db),id:crypto.randomUUID()};
   const job=pendingWrite;
   const r=cloud?await remote('write',job.version,job.body,job.id):await localWrite(job);
   if(r.conflict){conflict=true;statusDrive('Outra versão encontrada. Exporte suas alterações antes de reabrir.');root.inert=true;return}
   if(!r.version)throw Error('Versão ausente');
   baseline=job.body;version=r.version;revision++;pendingWrite=null;dirty=baseline!==JSON.stringify(db);
  }
  confirmed()
 }catch{statusDrive('Gravação não confirmada. Mantenha a aba aberta, confira o acesso e o limite de 4 MB.',true)}
 finally{saving=false}
}
function changed(){
 if(!loaded||conflict)return;
 if(!pendingWrite&&JSON.stringify(db)===baseline)return;
 dirty=true;flush()
}
function idle(){return !modal.open&&!cart.length&&!editing&&!menu&&!document.activeElement?.matches('input,textarea,select,[contenteditable]')}
async function readDrive(){
 if(checking||saving||conflict)return;
 if(dirty)return flush();
 if(loaded&&!idle())return statusDrive('Atualização adiada até concluir a edição ou pedido.');
 checking=true;
 try{
  const before=version;
  const r=cloud?await remote('read',before):await localRead();
  if(before!==version||dirty||saving||(loaded&&!idle()))return;
  if(r.same||r.version===version)return confirmed();
  const obj=decode(r.raw);
  db=obj.data||blank();revision=obj.revision;version=r.version;baseline=JSON.stringify(db);loaded=true;
  $('connectDrive').hidden=true;$('copyDrive').hidden=false;lastImport=null;
  if(page===20||!allowed(page))page=0;
  render();confirmed()
 }catch{statusDrive('Leitura não confirmada. Confira o arquivo, a conexão e as permissões.',true)}
 finally{checking=false}
}
async function pickDrive(create){
 try{
  const types=[{description:'GiroZelo',accept:{'application/json':['.json']}}];
  if(create){
   fileHandle=await showSaveFilePicker({suggestedName:'GiroZelo-'+crypto.randomUUID().slice(0,8)+'.json',types});
   const writer=await fileHandle.createWritable({mode:'exclusive'});
   if((await fileHandle.getFile()).size){await writer.abort();throw Error('O arquivo já existe. Escolha outro nome.')}
   await writer.write(JSON.stringify({schema:1,revision:0,data:null}));await writer.close()
  }else{
   [fileHandle]=await showOpenFilePicker({types});
   if(await fileHandle.requestPermission({mode:'readwrite'})!=='granted')throw Error('Permissão necessária.')
  }
  await readDrive()
 }catch(e){if(e.name!=='AbortError')statusDrive('Não foi possível abrir. Use Chrome ou Edge no computador e selecione um arquivo GiroZelo com acesso de edição.')}
}
$('copyDrive').onclick=()=>{
 const copy=JSON.stringify({schema:1,revision,updatedAt:new Date().toISOString(),data:db});
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([copy],{type:'application/json'}));link.download='GiroZelo-copia-'+Date.now()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
retryButton.onclick=()=>readDrive();
window.addEventListener('beforeunload',e=>{if(dirty||saving){e.preventDefault();e.returnValue=''}});
window.addEventListener('online',()=>{if(loaded&&!conflict)readDrive()});
setInterval(()=>{if(loaded&&!dirty&&!document.hidden&&idle())readDrive()},90000);
if(cloud){$('connectDrive').hidden=true;statusDrive('Abrindo o Drive privado…');readDrive()}
else statusDrive('Modo arquivo · Escolha uma pasta privada do Google Drive para computador.');
