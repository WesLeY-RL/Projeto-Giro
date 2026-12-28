// Integração de homologação. Armazenamento e emissão de cobrança exigem orquestração no backend.
import {timingSafeEqual} from 'node:crypto';
const HOST='https://api-sandbox.asaas.com';
const compare=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
function cents(value){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||Math.abs(value*100-Math.round(value*100))>0.00001)throw Error('Valor inválido');
 const n=Math.round(value*100);if(!Number.isSafeInteger(n))throw Error('Valor inválido');return n
}
export function asaasSandbox({apiKey,webhookToken,fetcher=fetch,store,mode='development'}){
 if(!apiKey||typeof webhookToken!=='string'||webhookToken.length<32)throw Error('Integração não configurada');
 if(!['development','sandbox','free-launch'].includes(mode))throw Error('Operação restrita à homologação');
 // store.applyVerifiedEvent deve persistir ID do evento, validar vínculo/valor da cobrança,
 // transição e efeito financeiro em uma única transação. Não aceite vínculo do body.
 if(typeof store?.applyVerifiedEvent!=='function')throw Error('Conecte o armazenamento transacional de eventos');
 async function readPayment(id){
  if(!/^pay_[a-zA-Z0-9_-]{1,100}$/.test(id))throw Error('Identificador inválido');
  const res=await fetcher(HOST+'/v3/payments/'+id,{headers:{access_token:apiKey},signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!res.ok)throw Error('Não foi possível conferir o pagamento no provedor');
  const payment=await res.json();
  if(payment.id!==id)throw Error('Pagamento divergente');
  return Object.freeze({id,value:cents(payment.value),status:payment.status});
 }
 return Object.freeze({
  async accept(token,event){
   if(!compare(token,webhookToken))throw Error('Webhook não autenticado');
   if(typeof event?.id!=='string'||!/^evt_[\w-]{1,200}$/.test(event.id)||typeof event.event!=='string')throw Error('Evento inválido');
   if(!event.event.startsWith('PAYMENT_')||!event.payment?.id)return {ignored:true};
   const verified=await readPayment(event.payment.id);
   return store.applyVerifiedEvent({provider:'asaas-sandbox',eventId:event.id,type:event.event,payment:verified});
  }
 });
}
