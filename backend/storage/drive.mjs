import {normalizeQuota} from './quota.mjs';
const endpoint='https://www.googleapis.com/drive/v3/about?fields=storageQuota(limit,usage,usageInDrive,usageInDriveTrash)';
/**
 * Consulta de capacidade real via Drive v3. O provedor de token vem do servidor.
 * Use somente autorização institucional, verificada, com escopo suficiente, jamais a sessão de login do cliente.
 */
export async function readDriveQuota({getAccessToken,fetchImpl=globalThis.fetch,now=Date.now()}){
  if(typeof getAccessToken!=='function')throw new Error('Autorização institucional não configurada.');
  const accessToken=await getAccessToken();
  if(typeof accessToken!=='string'||!accessToken.trim()||/[\r\n]/.test(accessToken))throw new Error('Autorização institucional indisponível.');
  let response;
  try{
    response=await fetchImpl(endpoint,{headers:{Authorization:'Bearer '+accessToken,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
  }catch{
    throw new Error('Não foi possível consultar a cota do Drive.');
  }
  if(!response.ok)throw new Error('Consulta ao Drive recusada (HTTP '+response.status+').');
  try{
    return normalizeQuota((await response.json()).storageQuota,now);
  }catch{
    throw new Error('Limite ou uso agregado desconhecido. Suspenda novas cotas até reconciliação.');
  }
}
