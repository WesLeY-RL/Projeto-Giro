import {createCipheriv,createDecipheriv,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';

const MAX_PLAIN_BYTES=16_000_000;
const MAX_CIPHER_BYTES=17_000_000;
const MAGIC='girozelo-backup';
const SCHEMA=1;
const MODULES=new Set(['empresa','usuarios','produtos','estoque','vendas','financeiro','clientes','fornecedores','logistica','preferencias','documentos']);
const secretKeys=new Set(['password','passwordhash','senha','senhahash','token','accesstoken','refreshtoken','idtoken','authorization','secret','clientsecret','apikey','privatekey','cvv','cvc','cardnumber','numerocartao','codigorecuperacao','recoverycodes','credential','credentials','credencial','credenciais','session','sessions','cookie','cookies','otp','mfa','totpsecret','backupkey','chaveprivada']);
const fail=(ok,msg)=>{if(!ok)throw new Error(msg)};
const cleanKey=k=>k.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
function ident(x){return typeof x==='string'&&/^[a-zA-Z0-9_.-]{1,100}$/.test(x)}
function inspect(value,depth=0) {
  fail(depth<=32,'Backup contém dados profundamente aninhados.');
  if(value===null || ['string','number','boolean'].includes(typeof value)){
    fail(typeof value!=='number'||Number.isFinite(value),'Backup contém número inválido.');
    return;
  }
  fail(typeof value==='object','Backup contém tipo inválido.');
  if(Array.isArray(value)){for(const field of value)inspect(field,depth+1);return}
  fail(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null,'Backup exige objetos simples.');
  for(const [k,v] of Object.entries(value)){
    fail(!['__proto__','constructor','prototype'].includes(k) && !secretKeys.has(cleanKey(k)), 'Backup não aceita credenciais ou campos proibidos.');
    inspect(v,depth+1);
  }
}
function validateSnapshot(contents){
  fail(contents && typeof contents==='object'&&!Array.isArray(contents)&&Object.keys(contents).length>0,'Selecione conteúdos do backup.');
  fail(Object.keys(contents).every(k=>MODULES.has(k)),'Módulo não permitido no backup.');
  inspect(contents);
}
function validatePrincipal({tenantId,actorId,role,aal},expectedTenant) {
  fail(ident(tenantId)&&tenantId===expectedTenant && ident(actorId) && role==='owner' && aal==='aal2','Backup restrito ao proprietário autenticado com MFA na própria empresa.');
}
function validateGrant(grant,tenantId) {
  fail(grant && grant.type==='personal-backup' && grant.tenantId===tenantId && ident(grant.id)&&ident(grant.accountId)&&grant.status==='active','Autorização pessoal de backup ausente, revogada ou de outra empresa.');
}
function validateKey(key){fail(Buffer.isBuffer(key)&&key.length===32,'Chave de criptografia de 256 bits necessária.')}
function metaOf({tenantId,actorId,grantId,accountId,keyId,createdAt,kind='personal'}){
  fail([tenantId,actorId,grantId,accountId,keyId].every(ident),'Identidade de backup inválida.');
  fail(kind==='personal'||kind==='institutional','Finalidade de backup inválida.');
  fail(Number.isSafeInteger(createdAt)&&createdAt>0,'Horário de backup inválido.');
  return {format:MAGIC,version:SCHEMA,kind,tenantId,actorId,grantId,accountId,keyId,createdAt};
}
function aad(meta){return Buffer.from(JSON.stringify(meta),'utf8')}
function decode(raw,max){
  fail(typeof raw==='string'&&raw.length<=Math.ceil(max/3)*4&&/^[A-Za-z0-9+/]*={0,2}$/.test(raw),'Envelope inválido.');
  const bytes=Buffer.from(raw,'base64');
  fail(bytes.length<=max && bytes.toString('base64')===raw,'Formato de backup inválido.');
  return bytes;
}
const digest=b=>createHash('sha256').update(b).digest();
function encode(snapshot,meta,key) {
  validateKey(key);validateSnapshot(snapshot);
  const plain=Buffer.from(JSON.stringify(snapshot),'utf8');
  fail(plain.length<=MAX_PLAIN_BYTES,'Snapshot excede o limite desta etapa. Divida o backup em partes.');
  const compressed=gzipSync(plain,{level:6}),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(aad(meta));
  const ciphertext=Buffer.concat([cipher.update(compressed),cipher.final()]);
  return {...meta,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:ciphertext.toString('base64'),sha256:digest(ciphertext).toString('hex'),size:ciphertext.length};
}
/** Valores de principal/grant devem ser retornados do servidor, nunca de corpo HTTP não verificado. */
export function createPersonalBackup({principal,grant,keyId,key,snapshot,now=Date.now()}){
  validatePrincipal(principal,principal?.tenantId);validateGrant(grant,principal.tenantId);
  const meta=metaOf({tenantId:principal.tenantId,actorId:principal.actorId,grantId:grant.id,accountId:grant.accountId,keyId,createdAt:now});
  return encode(snapshot,meta,key);
}
/** A identidade institucional deve ser obtida do executor de jobs e da configuração privada. */
export function createInstitutionalBackup({service,tenantId,keyId,key,snapshot,now=Date.now()}){
  fail(service?.role==='institutional-backup'&&service.tenantId===tenantId&&service.authenticated===true,'Executor institucional não autorizado.');
  const meta=metaOf({tenantId,actorId:service.actorId,grantId:service.grantId,accountId:service.accountId,keyId,createdAt:now,kind:'institutional'});
  return encode(snapshot,meta,key);
}
function decrypt(envelope,key,expectedTenant,kind){
  validateKey(key);
  fail(envelope?.format===MAGIC && envelope?.version===SCHEMA && envelope?.kind===kind && envelope?.tenantId===expectedTenant,'Backup incompatível ou pertencente a outra empresa.');
  const meta=metaOf(envelope),ciphertext=decode(envelope.data,MAX_CIPHER_BYTES);
  const iv=decode(envelope.iv,12),tag=decode(envelope.tag,16);
  fail(iv.length===12&&tag.length===16&&ciphertext.length===envelope.size,'Envelope inválido.');
  fail(typeof envelope.sha256==='string'&&/^[a-f0-9]{64}$/.test(envelope.sha256)&&timingSafeEqual(digest(ciphertext),Buffer.from(envelope.sha256,'hex')),'Integridade do backup inválida.');
  try{
    const decipher=createDecipheriv('aes-256-gcm',key,iv);
    decipher.setAAD(aad(meta));decipher.setAuthTag(tag);
    const compressed=Buffer.concat([decipher.update(ciphertext),decipher.final()]);
    const payload=JSON.parse(gunzipSync(compressed,{maxOutputLength:MAX_PLAIN_BYTES}).toString('utf8'));
    validateSnapshot(payload);
    return payload;
  }catch{
    throw new Error('Não foi possível autenticar ou recuperar o conteúdo do backup.');
  }
}
/** Retorna snapshot validado, SEM substituir dados. A gravação exige confirmação e nova cópia do estado vigente. */
export function previewPersonalRestore({principal,grant,envelope,key}){
  validatePrincipal(principal,envelope?.tenantId);
  // Revogar autorização impede novos backups. Uma nova autorização da mesma conta pode servir à recuperação.
  validateGrant(grant,principal.tenantId);
  fail(grant.accountId===envelope.accountId,'Confirme acesso à identidade de origem do backup.');
  const payload=decrypt(envelope,key,principal.tenantId,'personal');
  return {payload,createdAt:envelope.createdAt,requiresConfirmation:true,requiresCurrentSnapshot:true};
}
export function previewInstitutionalRestore({service,envelope,key}){
  fail(service?.role==='institutional-backup'&&service.authenticated===true&&service.tenantId===envelope?.tenantId&&service.accountId===envelope?.accountId,'Executor institucional não autorizado.');
  return {payload:decrypt(envelope,key,service.tenantId,'institutional'),createdAt:envelope.createdAt,requiresConfirmation:true,requiresCurrentSnapshot:true};
}
export function nextBackupAt({frequency,lastSuccessAt,now=Date.now()}){
  fail(['daily','weekly','monthly'].includes(frequency),'Frequência inválida.');
  if(lastSuccessAt==null)return now;
  fail(Number.isSafeInteger(lastSuccessAt)&&lastSuccessAt>0&&lastSuccessAt<=now,'Horário de backup inválido.');
  const days={daily:1,weekly:7,monthly:30};
  return lastSuccessAt+days[frequency]*86400000;
}
