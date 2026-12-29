import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareDriveFolders} from './folders.mjs';
const companyId='aaaa1111-1111-4111-8111-111111111111';
const anyone={type:'anyone',id:'anyoneWithLink',role:'writer'};
function fixture({email='girozelo@gmail.com',extra=[],persist=false}={}){
  const files=new Map(),mutations=[];
  function add(id,name,parent){
    files.set(id,{id,name,parents:[parent],mimeType:'application/vnd.google-apps.folder',ownedByMe:true,
      owners:[{permissionId:'uid'}],trashed:false,capabilities:{canShare:true,canAddChildren:true}});
  }
  add('companyRoot','Aplicação','other');
  async function fetchImpl(url,options){
    const {pathname,searchParams}=new URL(url),[, , ,path,id,what,permission]=pathname.split('/');
    assert.equal(options.headers.Authorization,'Bearer fake');
    if(path==='about')return Response.json({user:{emailAddress:email,permissionId:'uid'}});
    assert.equal(path,'files');
    if(options.method==='DELETE'){
      assert.equal(permission,'anyoneWithLink');
      mutations.push('delete');
      if(!persist)extra=[];
      return new Response(null,{status:204});
    }
    if(options.method==='POST'){
      const {name,parents}=JSON.parse(options.body),id='item'+files.size;
      mutations.push(name);add(id,name,parents[0]);return Response.json({id});
    }
    if(what==='permissions')return Response.json({permissions:[{type:'user',id:'uid',role:'owner'},...(id==='companyRoot'?extra:[])]});
    if(id)return Response.json(files.get(id));
    const parent=searchParams.get('q').split("'")[1];
    return Response.json({files:[...files.values()].filter(f=>f.parents.includes(parent))});
  }
  return {mutations,files,add,run:(opts={})=>prepareDriveFolders({rootId:'companyRoot',getAccessToken:async()=>'fake',fetchImpl,...opts})};
}
test('apenas a conta institucional prepara a raiz, sem mutações em caso de recusa',async()=>{
  for(const args of [{email:'outro@example.com'},{extra:[{type:'domain',role:'reader'}]},{extra:[anyone]},{extra:[{type:'user',role:'reader'}]}]){
    const f=fixture(args);await assert.rejects(f.run());assert.deepEqual(f.mutations,[]);
  }
});
test('remoção exige opção booleana, verifica resultado e não remove acesso herdado',async()=>{
  const f=fixture({extra:[anyone],persist:true});
  await assert.rejects(f.run({removePublicLink:'true'}));assert.deepEqual(f.mutations,[]);
  await assert.rejects(f.run({removePublicLink:true}));assert.deepEqual(f.mutations,['delete']);
  const inherited=fixture({extra:[{...anyone,permissionDetails:[{inherited:true}]}]});
  await assert.rejects(inherited.run({removePublicLink:true}));assert.deepEqual(inherited.mutations,[]);
});
test('estrutura privada idempotente, com módulos separados por empresa e deduplicados',async()=>{
  const f=fixture({extra:[anyone]});
  const opts={removePublicLink:true,companyId,modules:['Vendas','Estoque','Vendas']};
  const result=await f.run(opts);
  assert.equal(f.mutations[0],'delete');assert.equal(Object.keys(result.folders).length,8);
  assert.equal(f.files.get(result.company.id).parents[0],result.folders.Empresas);
  assert.equal(f.files.get(result.company.modules.Estoque).parents[0],result.company.id);
  assert.deepEqual(await f.run(opts),result);assert.equal(f.mutations.length,12);
  const second=await f.run({...opts,companyId:companyId.replace('aaaa','bbbb')});
  assert.notEqual(second.company.modules.Vendas,result.company.modules.Vendas);
});
test('bloqueia pastas ambíguas e módulos ou empresa inválidos',async()=>{
  const f=fixture();f.add('a','Empresas','companyRoot');f.add('b','Empresas','companyRoot');
  await assert.rejects(f.run(),/duplicadas/);
  await assert.rejects(f.run({companyId:'x'}),/Empresa/);
  await assert.rejects(f.run({companyId,modules:['../']}),/Módulos/);
  assert.deepEqual(f.mutations,[]);
});
