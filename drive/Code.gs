// Projeto independente, acesso exclusivo do proprietário, Drive API v3.
function doGet(){
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('GiroZelo • Drive privado')
    .addMetaTag('viewport','width=device-width, initial-scale=1');
}
function requireGZ_(ok,msg){if(!ok)throw Error(msg)}
function protectedFile_(id,parent,folder){
  const file=Drive.Files.get(id,{fields:'id,trashed,ownedByMe,parents,mimeType,permissions(id,type,role),version,size,shared'});
  requireGZ_(!file.trashed&&file.ownedByMe&&file.shared===false&&file.permissions?.length===1&&file.permissions[0].role==='owner'&&
    (folder?file.mimeType==='application/vnd.google-apps.folder':file.mimeType==='application/json'&&file.parents?.length===1&&file.parents[0]===parent&&Number(file.size)<=4000000),'Revise a pasta e o arquivo privados.');
  return file;
}
function driveState(action,revision,body,request){
  requireGZ_(['read','write'].includes(action),'Ação inválida.');
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{
    const props=PropertiesService.getScriptProperties();
    let folder=props.getProperty('GZ_HOME'),id=props.getProperty('GZ_STORE');
    if(!folder){
      requireGZ_(!id&&action==='read','Configuração ausente.');
      folder=Drive.Files.create({name:'GiroZelo - Gestão privada',mimeType:'application/vnd.google-apps.folder'},null,{fields:'id'}).id;
      props.setProperty('GZ_HOME',folder);
    }
    protectedFile_(folder,null,true);
    if(!id){
      requireGZ_(action==='read','Abra o aplicativo antes de salvar.');
      const found=Drive.Files.list({q:"'"+folder+"' in parents and trashed = false and name = 'Gestao.json'",fields:'files(id),nextPageToken'}).files;
      requireGZ_(!found.length,'Arquivo existente. Confira a configuração antes de recuperar.');
      id=Drive.Files.create({name:'Gestao.json',parents:[folder]},Utilities.newBlob(JSON.stringify({schema:1,revision:0,data:null}),'application/json','Gestao.json'),{fields:'id'}).id;
      props.setProperty('GZ_STORE',id);
    }
    const meta=protectedFile_(id,folder,false);
    if(action==='read'&&revision===String(meta.version))return {same:true};
    const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?alt=media';
    const response=UrlFetchApp.fetch(url,{headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true});
    requireGZ_(response.getResponseCode()===200,'Não foi possível ler o Drive.');
    const raw=response.getContentText('UTF-8'),current=JSON.parse(raw);
    requireGZ_(current.schema===1&&Number.isSafeInteger(current.revision)&&current.revision>=0&&
      (current.data===null?current.revision===0:Array.isArray(current.data.sales)&&Array.isArray(current.data.accounts)&&Array.isArray(current.data.products)),'Arquivo inválido. Gravação bloqueada.');
    const version=String(meta.version);
    if(action==='read')return {version,raw};
    requireGZ_(typeof request==='string'&&/^[a-f0-9-]{36}$/.test(request),'Pedido inválido.');
    if(current.request===request&&JSON.stringify(current.data)===body)return {version};
    if(version!==revision)return {conflict:true};
    const data=JSON.parse(body);
    requireGZ_(data.role===0&&[0,1,2,3].includes(data.plan)&&['accounts','sales','products','orders'].every(k=>Array.isArray(data[k])),'Confira os dados da empresa.');
    const next=JSON.stringify({schema:1,revision:current.revision+1,request,updatedAt:new Date().toISOString(),data});
    const blob=Utilities.newBlob(next,'application/json','Gestao.json');
    requireGZ_(blob.getBytes().length<=4000000,'Limite do piloto atingido. Exporte os dados.');
    if(String(protectedFile_(id,folder,false).version)!==version)return {conflict:true};
    const updated=Drive.Files.update({},id,blob,{fields:'version'});
    return {version:String(updated.version)};
  }finally{lock.releaseLock()}
}
