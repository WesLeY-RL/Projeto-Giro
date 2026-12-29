// Rotina do servidor. ID e identidade vêm da configuração institucional.
// O chamador deve validar a empresa e serializar jobs pela raiz entre réplicas.
const mime='application/vnd.google-apps.folder';
const directories=['Administração','Empresas','Financeiro','Documentos','Relatórios','Importações','Backups','Arquivos do Sistema'];
const permittedModules=new Set([...directories.slice(2),'Vendas','Estoque','Compras','Logística','Clientes','Fornecedores','Produtos','Serviços','Caixa']);
const validId=id=>typeof id==='string' && /^[A-Za-z0-9_-]{1,180}$/.test(id);
const active=new Set();

export async function prepareDriveFolders({
  rootId, ownerEmail='girozelo@gmail.com', companyId, modules=[],
  removePublicLink=false, getAccessToken, fetchImpl=globalThis.fetch
}){
  if(!validId(rootId)||rootId==='root'||typeof ownerEmail!=='string'||!ownerEmail.includes('@'))
    throw new Error('Configure a pasta e a conta institucional.');
  if(companyId!==undefined && (typeof companyId!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(companyId)))
    throw new Error('Empresa inválida.');
  if(!Array.isArray(modules)||modules.some(name=>!permittedModules.has(name))||(!companyId&&modules.length))
    throw new Error('Módulos inválidos.');
  if(active.has(rootId))throw new Error('Preparação em andamento.');
  active.add(rootId);
  try{
    const token=await getAccessToken();
    if(typeof token!=='string'||!token.trim()||/[\r\n]/.test(token))throw new Error('Token institucional inválido.');
    async function api(path,params={},method='GET',body){
      const url=new URL('https://www.googleapis.com/drive/v3/'+path);
      url.search=new URLSearchParams(params);
      let res;
      try{
        res=await fetchImpl(url.href,{method,redirect:'error',signal:AbortSignal.timeout(12000),
          headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
      }catch{throw new Error('Drive indisponível. Verifique o estado antes de repetir.')}
      if(!res.ok)throw new Error('Operação Drive recusada (HTTP '+res.status+').');
      return method==='DELETE'?null:res.json();
    }
    const identity=await api('about',{fields:'user(emailAddress,permissionId)'});
    const user=identity.user;
    if(!user?.permissionId||user.emailAddress?.toLowerCase()!==ownerEmail.toLowerCase())
      throw new Error('Conecte a conta institucional.');
    async function list(path,params,field){
      const rows=[],seen=new Set();
      let pageToken='';
      do{
        if(seen.has(pageToken))throw new Error('Paginação inconsistente.');
        seen.add(pageToken);
        const page=await api(path,{...params,...(pageToken?{pageToken}:{})});
        if(page.incompleteSearch||!Array.isArray(page[field]))throw new Error('Consulta incompleta.');
        rows.push(...page[field]);
        pageToken=page.nextPageToken;
      }while(pageToken);
      return rows;
    }
    async function verify(id,parent,name,allowRemoval=false){
      if(!validId(id))throw new Error('Identificador inválido.');
      const path='files/'+id;
      const item=await api(path,{fields:'id,name,mimeType,ownedByMe,owners(permissionId),parents,trashed,capabilities(canShare,canAddChildren)'});
      if(item.id!==id||item.trashed!==false||item.mimeType!==mime||item.ownedByMe!==true||
        !item.owners?.some(o=>o.permissionId===user.permissionId)||!item.capabilities?.canAddChildren||
        (parent&&(item.parents?.length!==1||item.parents[0]!==parent||item.name!==name)))
        throw new Error('Pasta inválida, movida ou de outro proprietário.');
      const permissions=await list(path+'/permissions',{fields:'nextPageToken,permissions(id,type,role,permissionDetails(inherited))',pageSize:100},'permissions');
      const owner=p=>p.type==='user'&&p.role==='owner'&&p.id===user.permissionId;
      if(!permissions.some(owner)||permissions.some(p=>!owner(p)&&p.type!=='anyone'))
        throw new Error('Pasta com acesso adicional ou proprietário não confirmado. Revise as permissões.');
      const broad=permissions.filter(p=>p.type==='anyone');
      if(!broad.length)return;
      if(!allowRemoval||!item.capabilities.canShare||broad.some(p=>!validId(p.id)||p.permissionDetails?.some(d=>d.inherited)))
        throw new Error('Acesso público detectado. Suspenda a preparação até restringir a pasta.');
      for(const p of broad)await api(path+'/permissions/'+p.id,{},'DELETE');
      await verify(id,parent,name,false);
    }
    async function ensure(parent,names){
      const children=await list('files',{q:"'"+parent+"' in parents and trashed = false and mimeType = '"+mime+"'",
        fields:'nextPageToken,incompleteSearch,files(id,name)',pageSize:1000},'files');
      const ids={};
      for(const name of names){
        const matches=children.filter(f=>f.name===name);
        if(matches.length>1)throw new Error('Pastas duplicadas. Revise antes de continuar.');
        if(matches.length){
          ids[name]=matches[0].id;
          await verify(ids[name],parent,name);
        }
      }
      for(const name of names)if(!ids[name]){
        const created=await api('files',{fields:'id'},'POST',{name,mimeType:mime,parents:[parent]});
        await verify(created.id,parent,name);
        ids[name]=created.id;
      }
      return ids;
    }
    await verify(rootId,null,null,removePublicLink===true);
    const folders=await ensure(rootId,directories);
    let company=null;
    if(companyId){
      const name=companyId.toLowerCase();
      const id=(await ensure(folders.Empresas,[name]))[name];
      company={id,modules:await ensure(id,[...new Set(modules)])};
    }
    await verify(rootId);
    return {rootId,folders,company};
  }finally{active.delete(rootId)}
}
