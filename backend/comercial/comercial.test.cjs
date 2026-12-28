'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {INITIAL_MODE,INITIAL_CATALOG:c,PLAN_IDS,quote,validateCatalog,checkRedemption,generateCode,payloadHash,scheduleCommercialUpdate}=require('./index.cjs');
const now=Date.parse('2026-12-28T00:00:00Z');
const capacity={availableBytes:60e9,companyReservedBytes:0};
const q=(o={})=>quote({catalog:c,plan:'starter',companyId:'empresa',customerId:'pessoa',now,capacity,...o});
const promo=(o={})=>({id:'PROMO',kind:'percent',value:1000,active:true,plans:['starter'],...o});
test('grade oficial, lançamento gratuito e Enterprise desativado',()=>{
 assert.equal(INITIAL_MODE,'launch_free');
 for(const [i,p] of PLAN_IDS.entries()){
  const a=q({plan:p}), b=q({plan:p,interval:'annual'});
  assert.equal(a.base,[2490,4990,11990,24990][i]);
  assert.equal(b.base,[23904,47904,115104,239904][i]);
  assert.equal(a.entitlements.bytes,[50e6,100e6,200e6,300e6][i]);
  assert.equal(a.due,0);assert.equal(a.status,'benefit_direct');
  assert.equal(a.canCharge,false);assert.equal(a.requiresCard,false);
 }
 assert.throws(()=>q({plan:'enterprise'}),/Plano indisponível/);
});
test('anuais: desconto só sobre plano base, extras em doze meses',()=>{
 const a=q({mode:'sandbox',interval:'annual',extras:{user:1,terminal:1,storage:1,store:1}});
 assert.equal(a.base,47904);
 assert.equal(a.extraTotal,(790+990+990+2990)*12);
 assert.equal(a.due,a.base+a.extraTotal);assert.equal(a.status,'sandbox_quote');
 assert.deepEqual(a.entitlements,{users:4,terminals:2,stores:2,bytes:12e9});
});
test('capacidade disponível mais reservas existentes e demais limites',()=>{
 assert.throws(()=>q({capacity:{availableBytes:99e6}}),/insuficiente/);
 assert.doesNotThrow(()=>q({capacity:{availableBytes:90e6,companyReservedBytes:10e6}}));
 assert.throws(()=>q({capacity:undefined}),/Capacidade disponível/);
 assert.throws(()=>q({extras:{user:-1}}),/user inválido/);
 assert.throws(()=>q({extras:{store:1.5}}),/store inválido/);
 assert.throws(()=>q({mode:'paid',plan:'business',capacity:{availableBytes:15e9}}),/insuficiente/);
 assert.throws(()=>q({ownerAuthorized:true,extras:{storage:1},capacity:{availableBytes:1e9}}),/insuficiente/);
});
test('transição ao modo híbrido e pago não efetua cobrança',()=>{
 assert.equal(q({mode:'hybrid'}).status,'awaiting_explicit_acceptance');
 assert.equal(q({mode:'paid',acceptedPaidContract:true}).status,'charge_requires_provider');
 assert.equal(q({mode:'paid',acceptedPaidContract:true}).canCharge,false);
 assert.equal(q({mode:'paid',ownerAuthorized:true}).status,'benefit_direct');
});
test('gratuidade direcionada por empresa, período, grupo e plano',()=>{
 const grant={active:true,free:true,groups:['fundadores'],plans:['starter'],companies:['empresa'],startsAt:now-1000,expiresAt:now+1000,extraUnits:{user:1},extraBytes:25e6};
 const a=q({mode:'hybrid',groups:['fundadores'],freeGrants:[grant]});
 assert.equal(a.due,0);assert.equal(a.entitlements.users,4);assert.equal(a.entitlements.bytes,2.025e9);
 assert.equal(q({mode:'hybrid',freeGrants:[grant]}).due,4990);
 assert.equal(q({mode:'hybrid',groups:['fundadores'],freeGrants:[grant],now:now+1001}).due,4990);
});
test('cupom percentual, fixo, adicionais, arredondamento e zero',()=>{
 assert.equal(q({mode:'sandbox',coupon:promo(),extras:{user:1}}).due,4990+790-499);
 assert.equal(q({mode:'sandbox',coupon:promo({appliesToExtras:true}),extras:{terminal:1}}).due,5980-598);
 assert.equal(q({mode:'sandbox',coupon:promo({kind:'fixed',value:100000})}).due,0);
 assert.equal(q({mode:'sandbox',coupon:promo({value:10000})}).status,'benefit_direct');
 assert.throws(()=>q({mode:'sandbox',coupon:promo({value:10001})}),/Percentual/);
 assert.throws(()=>q({mode:'sandbox',coupon:promo({endsAt:now})}),/inelegível/);
 assert.throws(()=>q({mode:'sandbox',coupon:promo({referrerCompanyId:'empresa'})}),/Autorreferência/);
});
test('wallet consome por vencimento, escopo e cumulatividade',()=>{
 const wallet=[{id:'longo',companyId:'empresa',available:4500},{id:'curto',companyId:'empresa',available:850,expiresAt:now+1000},{id:'alheio',companyId:'outra',available:100000},{id:'vencido',companyId:'empresa',available:10000,expiresAt:now}];
 const a=q({mode:'sandbox',wallet});
 assert.deepEqual(a.walletDeductions,[{id:'curto',cents:850},{id:'longo',cents:4140}]);
 assert.equal(a.due,0);assert.equal(a.credits,4990);
 assert.equal(q({mode:'sandbox',wallet,coupon:promo()}).due,4491);
 assert.equal(q({mode:'sandbox',wallet,coupon:promo({cumulative:true})}).due,0);
 assert.throws(()=>q({mode:'sandbox',wallet:[{id:'dup',companyId:'empresa',available:100},{id:'dup',companyId:'empresa',available:100}]}),/duplicado/);
});
test('limites de resgate, uso anterior e prevenção de fraude',()=>{
 const coupon=promo({limit:10,perCompany:1}), x={coupon,companyId:'empresa',plan:'starter',usage:{total:9,company:0},now};
 assert.deepEqual(checkRedemption(x),{couponId:'PROMO',companyId:'empresa'});
 assert.throws(()=>checkRedemption({...x,redeemedAlready:true}),/já registrado/);
 assert.throws(()=>checkRedemption({...x,usage:{total:9,company:1}}),/por empresa/);
 assert.throws(()=>checkRedemption({...x,usage:{total:10,company:0}}),/Limite do cupom/);
 assert.equal(generateCode().length,19);assert.match(generateCode('PROMO'),/^PROMO-[0-9A-F]{16}$/);
});
test('histórico de versões e agendamento sem alterar os contratos',()=>{
 const next=structuredClone(c);next.id='v2';next.plans.starter.monthly=5990;next.plans.starter.annual=57504;
 const current=q();
 assert.throws(()=>q({catalog:next,contractedQuote:current}),/versão/);
 assert.equal(q({catalog:next,contractedQuote:current,allowQuoteRepricing:true}).base,5990);
 assert.throws(()=>q({contractedQuote:current,plan:'gestao'}),/aceite/);
 const s={previous:c,newCatalog:next,now,effectiveAt:now+31*86400000,reason:'Revisão de catálogo'};
 assert.throws(()=>scheduleCommercialUpdate(s),/reforçada/);
 assert.throws(()=>scheduleCommercialUpdate({...s,masterVerified:true,effectiveAt:now+29*86400000}),/30 dias/);
 assert.deepEqual(scheduleCommercialUpdate({...s,masterVerified:true}).reminders.map(d=>Math.round((d-now)/86400000)),[1,16,24,30]);
 assert.equal(c.plans.starter.monthly,4990);
 const invalid=structuredClone(c);invalid.plans.starter.annual=1;assert.throws(()=>validateCatalog(invalid),/incoerente/);
});
test('hash estável para operação idempotente e sem aceitar troca de payload',()=>{
 assert.equal(payloadHash({b:2,a:[1]}),payloadHash({a:[1],b:2}));
 assert.notEqual(payloadHash({b:2,a:[1]}),payloadHash({b:1,a:[1]}));
});
