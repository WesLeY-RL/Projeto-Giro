import {readDriveQuota} from './drive.mjs';
import {monitorStorage,SIX_HOURS} from './quota.mjs';
/**
 * Job de verificação independente da sessão do proprietário.
 * O repositório persistente implementa claim/commit/abandon com lease e CAS.
 * commit() deve persistir observação, estado e eventos na outbox numa única transação.
 * O agendador externo invoca runStorageCheck a cada 6 h (ou com maior frequência).
 * Não envia e-mails nem contrata capacidade por conta própria.
 */
export async function runStorageCheck({repository,drive,now=Date.now(),recipient}){
  const claim=await repository.claim({now,interval:SIX_HOURS,leaseMs:60000});
  if(!claim)return {checked:false,reason:'not-due-or-running'};
  let quota=null;
  try{
    quota=await readDriveQuota({...drive,now});
  }catch{
    // Falha de provedor vira evento sem carregar mensagens que possam conter credenciais.
  }
  try{
    const history=await repository.listHistory({from:now-30*86400000,to:now});
    const observations=quota?[...history,{at:now,usage:quota.usage}]:history;
    const result=monitorStorage({quota,history:observations,state:claim.state,now,failed:!quota});
    const outbox=result.events.map(event=>({
      ...event,channel:'storage-alert',recipient,upgradeUrl:'https://one.google.com/storage'
    }));
    await repository.commit({claimId:claim.id,quota,state:result.state,events:outbox});
    return {checked:true,providerAvailable:!!quota,eventCount:outbox.length,forecasts:result.forecasts};
  }catch(error){
    await repository.abandon({claimId:claim.id}).catch(()=>{});
    throw error;
  }
}
