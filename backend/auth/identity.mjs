/**
 * Validação de identidade por Supabase Auth.
 * Use chave publicável e o JWT do usuário; PostgreSQL aplica RLS.
 * Não decodificar JWT como prova de identidade; confirmar via servidor Auth.
 */
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export class AuthError extends Error {
  constructor(message='Acesso não autorizado', status=401){super(message);this.status=status}
}
export function identityGateway({url,publishableKey,fetcher=fetch,timeout=8000}){
  const base = new URL(url);
  if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)
    throw new Error('Configure a URL HTTPS do Supabase');
  if(!publishableKey)throw new Error('Configure a chave publicável');
  function headers(jwt){return {apikey:publishableKey,authorization:'Bearer '+jwt, 'content-type':'application/json'}}
  function extract(header){
    const match=String(header||'').match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/);
    if(!match||match[1].length>8192)throw new AuthError();
    return match[1]
  }
  async function check(header){
    const jwt=extract(header);
    let response;
    try{response=await fetcher(new URL('/auth/v1/user',base),{headers:headers(jwt),signal:AbortSignal.timeout(timeout),redirect:'error'})}
    catch{throw new AuthError('Serviço de identidade temporariamente indisponível',503)}
    if(!response.ok)throw new AuthError('Sessão inválida ou expirada',response.status>=500?503:401);
    const user=await response.json();
    if(!uuid.test(user.id||'')||!user.email_confirmed_at||user.banned_until&&new Date(user.banned_until)>new Date())
      throw new AuthError('Identidade não verificada');
    // A assinatura/validade do JWT foram verificadas pelo Auth. AAL2 e privilégios
    // ficam também sujeitos à verificação da RPC no banco.
    return {id:user.id,jwt}
  }
  async function rpc(header,name,args){
    if(!['gz_create_company','gz_create_product','gz_record_sale','gz_manage_member','gz_publish_plan'].includes(name))
      throw new AuthError('Operação indisponível',404);
    const identity=await check(header);
    const response=await fetcher(new URL('/rest/v1/rpc/'+name,base),{
      method:'POST',headers:headers(identity.jwt),body:JSON.stringify(args),
      redirect:'error',signal:AbortSignal.timeout(timeout)
    });
    if(!response.ok)throw new AuthError('Operação não confirmada',response.status===401||response.status===403?response.status:409);
    return response.json()
  }
  return Object.freeze({check,rpc})
}
