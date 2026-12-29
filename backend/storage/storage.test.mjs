import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {GB,MB,SIX_HOURS,normalizeQuota,planStorage,grantDecision,uploadDecision,growthForecast,monitorStorage} from './quota.mjs';
import {readDriveQuota} from './drive.mjs';
import {createPersonalBackup,previewPersonalRestore,createInstitutionalBackup,previewInstitutionalRestore,nextBackupAt} from './backup.mjs';
const now=Date.UTC(2026,11,28),DAY=86400000;
const quota=(usage,limit=15*GB)=>normalizeQuota({limit:String(limit),usage:String(usage)},now);
function plan(overrides={}){return planStorage({quota:quota(5*GB),appUsage:{clients:GB},tenantQuotas:[{id:'a',granted:2*GB,used:GB/2},{id:'b',granted:GB,used:GB/2,pending:MB}],now,...overrides})}
test('quota real: desconta uso externo Google e reserva a capacidade comprometida',()=>{
  const p=plan();assert.equal(p.external,4*GB);assert.equal(p.pool,11*GB);
  assert.equal(p.budget.clients,6.6*GB);assert.equal(p.committed,3*GB);
  assert.equal(p.enrollmentHeadroom,3.6*GB);
  assert.equal(p.maxNewPromotional.Essencial,72);assert.equal(p.free,10*GB-MB);
  assert.equal(plan({quota:quota(5*GB,100*GB)}).budget.clients,57.6*GB);
  assert.throws(()=>normalizeQuota({usage:'2'}));
  assert.throws(()=>plan({now:now+2*SIX_HOURS}));
  assert.throws(()=>plan({appUsage:{clients:6*GB}}));
});
test('cotas e uploads isolados, rejeição de downgrade e cota global insuficiente',()=>{
  const p=plan();assert.equal(grantDecision(p,{tenantId:'x',newQuota:4*GB}).ok,false);
  assert.equal(grantDecision(p,{tenantId:'a',newQuota:MB}).ok,false);
  assert.equal(grantDecision(p,{tenantId:'x',newQuota:100*MB}).ok,true);
  assert.equal(uploadDecision(p,{tenantId:'x',size:MB}).ok,false);
  assert.equal(uploadDecision(p,{tenantId:'a',size:2*GB}).ok,false);
  assert.equal(uploadDecision(p,{tenantId:'a',size:MB}).ok,true);
  const full=plan({quota:quota(15*GB)});
  assert.equal(uploadDecision(full,{tenantId:'a',size:1,essential:true}).ok,false);
  const critical=plan({quota:quota(14.4*GB)});
  assert.equal(critical.writeState,'essenciais');
  assert.equal(uploadDecision(critical,{tenantId:'a',size:1}).ok,false);
});
test('previsão usa histórico real e alerta deduplica em seis horas, repete críticos diariamente',()=>{
  const p=quota(13.5*GB),history=[{at:now-4*DAY,usage:12*GB},{at:now-2*DAY,usage:12.75*GB},{at:now,usage:p.usage}];
  const f=growthForecast(history,p,now);assert.equal(f.dailyGrowth,375*MB);assert.equal(f.daysRemaining,4);
  let m=monitorStorage({quota:p,history,now});assert.equal(m.events.length,2);
  const next=monitorStorage({quota:p,state:m.state,history,now:now+SIX_HOURS});assert.equal(next.events.length,0);
  const repeat=monitorStorage({quota:p,state:next.state,history,now:now+DAY});
  assert.equal(repeat.events.filter(e=>e.key==='ocupacao-85').length,1);
  const failed=monitorStorage({failed:true,state:repeat.state,now:now+DAY+SIX_HOURS});
  assert.equal(failed.events[0].key,'monitoramento-falhou');
  assert.ok(failed.state.active['ocupacao-85']);
  const expansion=monitorStorage({quota:quota(13.5*GB,100*GB),history,state:failed.state,now:now+DAY+2*SIX_HOURS});
  assert.equal(Object.keys(expansion.state.active).length,0);
});
test('Drive about usa API oficial, ignora estimativa nominal, não expõe token em falha',async()=>{
  let wasCalled=false;
  const result=await readDriveQuota({getAccessToken:async()=>'token-sintetico',now,fetchImpl:async(url,options)=>{
    wasCalled=true;
    assert.match(url,/^https:\/\/www.googleapis.com\/drive\/v3\/about\?fields=storageQuota/);
    assert.equal(options.headers.Authorization,'Bearer token-sintetico');assert.equal(options.redirect,'error');
    return {ok:true,json:async()=>({storageQuota:{limit:String(GB),usage:String(100*MB),usageInDrive:'2'}})};
  }});
  assert.ok(wasCalled);assert.equal(result.available,900*MB);
  await assert.rejects(()=>readDriveQuota({getAccessToken:async()=>'sigilo',fetchImpl:async()=>{throw Error('sigilo')}}),err=>!err.message.includes('sigilo'));
});
const key=randomBytes(32),principal={tenantId:'a',actorId:'u1',role:'owner',aal:'aal2'},grant={type:'personal-backup',tenantId:'a',id:'g1',accountId:'google1',status:'active'};
const snapshot={produtos:[{id:'cafe',estoque:10}],vendas:[{totalCentavos:100}]};
const options={principal,grant,keyId:'k1',key,snapshot,now};
test('backup criptografado roundtrip, chave errada, MFA, conta, autorização e separação entre empresas',()=>{
  const envelope=createPersonalBackup(options);
  const restored=previewPersonalRestore({principal,grant,envelope,key});
  assert.deepEqual(restored.payload,snapshot);assert.equal(restored.requiresCurrentSnapshot,true);
  assert.notEqual(createPersonalBackup(options).iv,envelope.iv);
  assert.throws(()=>previewPersonalRestore({principal,grant,envelope,key:randomBytes(32)}));
  assert.throws(()=>previewPersonalRestore({principal:{...principal,tenantId:'b'},grant,envelope,key}));
  assert.throws(()=>previewPersonalRestore({principal,grant:{...grant,accountId:'google2'},envelope,key}));
  assert.throws(()=>createPersonalBackup({...options,principal:{...principal,aal:'aal1'}}));
  assert.throws(()=>createPersonalBackup({...options,grant:{...grant,status:'revoked'}}));
  assert.throws(()=>createPersonalBackup({...options,grant:{...grant,type:'google-login'}}));
  assert.throws(()=>createPersonalBackup({...options,snapshot:{usuarios:[{access_token:'hidden'}]}}));
});
test('alteração de metadados ou conteúdo não autenticado é rejeitada, mesmo com SHA atualizado',()=>{
  const envelope=createPersonalBackup(options);
  assert.throws(()=>previewPersonalRestore({principal,grant,envelope:{...envelope,createdAt:now+1},key}));
  const bytes=Buffer.from(envelope.data,'base64');bytes[0]^=1;
  const tampered={...envelope,data:bytes.toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex')};
  assert.throws(()=>previewPersonalRestore({principal,grant,envelope:tampered,key}));
});
test('backup institucional e pessoal independentes',()=>{
  const service={tenantId:'a',actorId:'job',role:'institutional-backup',authenticated:true,grantId:'org-grant',accountId:'org-drive'};
  const envelope=createInstitutionalBackup({service,tenantId:'a',keyId:'k2',key,snapshot,now});
  assert.deepEqual(previewInstitutionalRestore({service,envelope,key}).payload,snapshot);
  assert.throws(()=>previewInstitutionalRestore({service:{...service,tenantId:'b'},envelope,key}));
  assert.throws(()=>previewPersonalRestore({principal,grant,envelope,key}));
  assert.equal(nextBackupAt({frequency:'weekly',lastSuccessAt:now,now}),now+7*DAY);
});
test('arquivos órfãos comprometem capacidade sem liberar cotas indevidamente',()=>{
 const p=plan({appUsage:{clients:2*GB}});
 assert.equal(p.orphanBytes,GB);
 assert.equal(p.committed,4*GB);
 assert.throws(()=>plan({appUsage:{clients:100*MB}}));
});
test('job grava observação, estado e outbox; não duplica checagem no intervalo',async()=>{
 const {runStorageCheck}=await import('./monitor.mjs');
 let last,history=[],saved=[];
 const repository={
   claim:async({now,interval})=>last&&now-last.state.lastCheck<interval?null:{id:'lease-'+now,state:last?.state},
   listHistory:async()=>history,
   commit:async v=>{last=v;saved.push(...v.events);if(v.quota)history.push({at:v.quota.observedAt,usage:v.quota.usage})},
   abandon:async()=>{}
 };
 const drive={getAccessToken:async()=>'synthetic',fetchImpl:async()=>({ok:true,json:async()=>({storageQuota:{limit:'15000000000',usage:'13500000000'}})})};
 let result=await runStorageCheck({repository,drive,now,recipient:'owner@example.test'});
 assert.ok(result.checked);assert.equal(result.eventCount,1);
 result=await runStorageCheck({repository,drive,now:now+1});
 assert.equal(result.checked,false);
 result=await runStorageCheck({repository,drive,now:now+SIX_HOURS,recipient:'owner@example.test'});
 assert.equal(result.eventCount,0);
 assert.equal(saved.length,1);assert.equal(saved[0].key,'ocupacao-85');
 const failed=await runStorageCheck({repository,drive:{...drive,fetchImpl:async()=>{throw Error('unavailable')}},now:now+2*SIX_HOURS,recipient:'owner@example.test'});
 assert.equal(failed.providerAvailable,false);assert.equal(saved.at(-1).key,'monitoramento-falhou');
});

test('limiares configuráveis e ordenados',()=>{
 const p=quota(10.5*GB);
 assert.equal(monitorStorage({quota:p,now}).events[0].key,'ocupacao-70');
 assert.equal(monitorStorage({quota:p,now,levels:[71,85,95]}).events.length,0);
 assert.throws(()=>monitorStorage({quota:p,now,levels:[80,70,95]}));
});
