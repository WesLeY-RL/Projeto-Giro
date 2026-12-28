import test from 'node:test';import assert from 'node:assert/strict';import {asaasSandbox} from './asaas.mjs';
const secret='x'.repeat(32), event={id:'evt_test',event:'PAYMENT_RECEIVED',payment:{id:'pay_test',value:999,status:'RECEIVED'}};
test('sandbox autentica, confirma dados no provedor, delega idempotência ao store',async()=>{
 let calls=0;const saved=new Map();
 let api=asaasSandbox({apiKey:'fake',webhookToken:secret,fetcher:async(url,options)=>{
  calls++;assert.equal(url,'https://api-sandbox.asaas.com/v3/payments/pay_test');assert.equal(options.headers.access_token,'fake');
  return Response.json({id:'pay_test',value:24.9,status:'RECEIVED'});
 },store:{async applyVerifiedEvent(v){if(saved.has(v.eventId))return {duplicate:true};saved.set(v.eventId,v);return {ok:true}}}});
 await assert.rejects(api.accept('bad',event));assert.equal(calls,0);
 assert.deepEqual(await api.accept(secret,event),{ok:true});assert.equal(saved.get('evt_test').payment.value,2490);
 assert.deepEqual(await api.accept(secret,event),{duplicate:true});assert.equal(saved.size,1)
});
test('não habilita produção nem aceita credencial ausente',()=>{assert.throws(()=>asaasSandbox({}));assert.throws(()=>asaasSandbox({apiKey:'fake',webhookToken:secret,mode:'paid'}))});
