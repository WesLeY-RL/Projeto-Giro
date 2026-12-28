'use strict';
const crypto = require('node:crypto');
const MB = 1000000, GB = 1000 * MB;
const DAY = 86400000;
const MODES = Object.freeze(['sandbox', 'launch_free', 'hybrid', 'paid']);
const PLAN_IDS = Object.freeze(['essencial', 'starter', 'gestao', 'business']);
const INITIAL_MODE = 'launch_free';

function fail(message) { throw new Error(message); }
function uint(v, label, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(v) || v < 0 || v > max) fail(label + ' inválido.');
  return v;
}
function required(v, label) {
  if (typeof v !== 'string' || !v.trim() || v.length > 200) fail(label + ' inválido.');
  return v.trim();
}
function timestamp(v, label = 'Data') {
  const parsed = typeof v === 'number' ? v : Date.parse(v);
  if (!Number.isFinite(parsed)) fail(label + ' inválida.');
  return parsed;
}
function plus(a,b) { return uint(a+b, 'Total'); }
function times(a,b) { return uint(a*b, 'Total'); }
function deepFreeze(o) { if (o && typeof o==='object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; }
// Seed para persistência. Não usar como versão vigente depois de configurado o banco.
const INITIAL_CATALOG = deepFreeze({
  id:'v1', annualDiscountBps:2000, trialDays:14,
  extras:{user:790, terminal:990, storage:990, storageBytes:10*GB},
  plans:{
    essencial:{monthly:2490, annual:23904, users:1, bytes:500*MB, terminals:1, stores:1, extraStore:1490, launchBytes:50*MB},
    starter:{monthly:4990, annual:47904, users:3, bytes:2*GB, terminals:1, stores:1, extraStore:2990, launchBytes:100*MB},
    gestao:{monthly:11990, annual:115104, users:8, bytes:10*GB, terminals:3, stores:1, extraStore:6990, launchBytes:200*MB},
    business:{monthly:24990, annual:239904, users:20, bytes:50*GB, terminals:10, stores:1, extraStore:14990, launchBytes:300*MB}
  }
});

function validateCatalog(catalog) {
  required(catalog?.id,'Versão');
  uint(catalog.annualDiscountBps,'Desconto anual',10000);
  uint(catalog.trialDays,'Prazo de teste',365);
  for (const id of PLAN_IDS) {
    const p=catalog.plans?.[id];
    if (!p) fail('Plano ausente: '+id);
    for(const k of ['monthly','annual','users','bytes','terminals','stores','extraStore','launchBytes']) uint(p[k], k);
    if (p.launchBytes>p.bytes) fail('Cota promocional superior à cota contratual.');
    if (p.annual !== scaled(times(p.monthly,12),10000-catalog.annualDiscountBps)) fail('Valor anual incoerente com desconto declarado.');
  }
  for(const key of ['user','terminal','storage','storageBytes']) uint(catalog.extras?.[key],key);
  if (!catalog.extras.storageBytes) fail('Pacote de armazenamento sem capacidade.');
  return catalog;
}

function scaled(cents,bps) {
  return Number((BigInt(cents)*BigInt(bps)+5000n)/10000n);
}
function extrasOf(x={}) {
  return Object.fromEntries(['user','terminal','store','storage'].map(k=>[k,uint(x[k]??0,k,1000000)]));
}
function eligible(rule, ctx, now) {
  return rule.active===true &&
    (!rule.startsAt || timestamp(rule.startsAt)<=now) &&
    (!rule.endsAt || timestamp(rule.endsAt)>now) &&
    (!rule.plans?.length || rule.plans.includes(ctx.plan)) &&
    (!rule.companies?.length || rule.companies.includes(ctx.companyId)) &&
    (!rule.customers?.length || rule.customers.includes(ctx.customerId)) &&
    (!rule.groups?.length || rule.groups.some(g=>ctx.groups?.includes(g)));
}
function activeGrant(grant, ctx, now) {
  return eligible(grant,ctx,now) && (!grant.expiresAt || timestamp(grant.expiresAt)>now);
}
// Benefícios de gratuidade são lidos de registros confiáveis. Ninguém pode declarar-se Master ou pagante pelo JSON do navegador.
function quote({catalog, mode=INITIAL_MODE, plan, interval='monthly', extras={}, capacity,
  companyId, customerId, groups=[], now=Date.now(), freeGrants=[], coupon=null, wallet=[],
  ownerAuthorized=false, acceptedPaidContract=false, contractedQuote=null, allowQuoteRepricing=false}) {
  validateCatalog(catalog);
  if (!PLAN_IDS.includes(plan)) fail('Plano indisponível.');
  if (!MODES.includes(mode)) fail('Modo comercial inválido.');
  if (!['monthly','annual'].includes(interval)) fail('Intervalo inválido.');
  required(companyId,'Empresa'); now=timestamp(now);
  // Um contrato previamente aceito mantém a versão, salvo solicitação explícita de nova proposta.
  if (contractedQuote && !allowQuoteRepricing && contractedQuote.catalogId!==catalog.id)
    fail('Carregue a versão de catálogo do contrato vigente antes da renovação.');
  if (contractedQuote && !allowQuoteRepricing && (contractedQuote.plan!==plan || contractedQuote.interval!==interval))
    fail('Mudança de plano exige nova proposta e aceite.');
  const p=catalog.plans[plan], n=extrasOf(extras), period=interval==='annual'?12:1;
  const base=p[interval];
  let extraTotal=0;
  for(const [key,price] of [['user',catalog.extras.user],['terminal',catalog.extras.terminal],['store',p.extraStore],['storage',catalog.extras.storage]])
    extraTotal=plus(extraTotal,times(times(n[key],price),period));
  const subtotal=plus(base,extraTotal);
  // Todas as empresas terão cota efetiva verificada e reserva atômica antes de ativar.
  const ctx={plan,companyId,customerId,groups};
  const grants=freeGrants.filter(g=>activeGrant(g,ctx,now));
  const entitlements={users:plus(p.users,n.user),terminals:plus(p.terminals,n.terminal),stores:plus(p.stores,n.store),
    bytes:plus(mode==='launch_free'?p.launchBytes:p.bytes,times(n.storage,catalog.extras.storageBytes))};
  for(const grant of grants) {
    const add=extrasOf(grant.extraUnits);
    entitlements.users=plus(entitlements.users,add.user);
    entitlements.terminals=plus(entitlements.terminals,add.terminal);
    entitlements.stores=plus(entitlements.stores,add.store);
    entitlements.bytes=plus(entitlements.bytes,times(add.storage,catalog.extras.storageBytes));
    entitlements.bytes=plus(entitlements.bytes,uint(grant.extraBytes??0,'Capacidade promocional'));
  }
  // Cota de clientes = capacidade ainda não comprometida + reserva atual da empresa.
  const available=uint(capacity?.availableBytes,'Capacidade disponível');
  const reserved=uint(capacity?.companyReservedBytes??0,'Reserva atual');
  if (entitlements.bytes>plus(available,reserved)) fail('Capacidade de armazenamento insuficiente.');
  // Um modo gratuito (ou promoção integral) nunca cria cobrança.
  const free = ownerAuthorized===true || mode==='launch_free' || grants.some(g=>g.free===true);
  let remaining=subtotal, discount=0, appliedCoupon=null;
  const deductions=[];
  if (free) { discount=subtotal; remaining=0; }
  if (coupon && !free) {
    required(coupon.id,'Cupom'); if (!eligible(coupon,ctx,now)) fail('Cupom inelegível.');
    if (coupon.referrerCompanyId===companyId || (coupon.referrerCustomerId && coupon.referrerCustomerId===customerId))
      fail('Autorreferência não permitida.');
    if (!['percent','fixed'].includes(coupon.kind)) fail('Tipo de desconto inválido.');
    const discountable=coupon.appliesToExtras===true?subtotal:base;
    const deduction=coupon.kind==='percent'?scaled(discountable,uint(coupon.value,'Percentual (basis points)',10000)):uint(coupon.value,'Desconto');
    discount=Math.min(deduction,discountable,remaining); remaining-=discount; appliedCoupon=coupon.id;
  }
  if (!free && remaining && (!coupon || coupon.cumulative===true)) {
    const seen=new Set();
    const valid=wallet.filter(w=>w.companyId===companyId && (!w.expiresAt||timestamp(w.expiresAt)>now))
      .sort((a,b)=>(a.expiresAt?timestamp(a.expiresAt):Number.MAX_SAFE_INTEGER)-(b.expiresAt?timestamp(b.expiresAt):Number.MAX_SAFE_INTEGER));
    for (const credit of valid) {
      required(credit.id,'Crédito');
      if(seen.has(credit.id)) fail('Crédito duplicado.');
      seen.add(credit.id);
      const amount=Math.min(remaining,uint(credit.available,'Saldo do crédito'));
      if(amount){ deductions.push({id:credit.id,cents:amount}); remaining-=amount; }
    }
  }
  const state=remaining===0?'benefit_direct':mode==='sandbox'?'sandbox_quote':!acceptedPaidContract?'awaiting_explicit_acceptance':'charge_requires_provider';
  return {
    catalogId:catalog.id,companyId,plan,interval,mode,extras:n,entitlements,base,extraTotal,subtotal,
    discount,appliedCoupon,walletDeductions:deductions,credits:subtotal-discount-remaining,
    due:remaining,status:state,canCharge:false,requiresCard:false
  };
}

// Um orçamento não é uma ativação. O adaptador SQL deve registrar operações no mesmo commit.
function payloadHash(payload) { return crypto.createHash('sha256').update(canonical(payload)).digest('hex'); }
function canonical(o) {
  if(o===null || typeof o!=='object')return JSON.stringify(o);
  if(Array.isArray(o))return '['+o.map(canonical).join(',')+']';
  return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';
}
function checkRedemption({coupon,companyId,customerId,plan,groups=[],now=Date.now(),usage,redeemedAlready=false}) {
  required(companyId,'Empresa');
  if (!coupon || !eligible(coupon,{plan,companyId,customerId,groups},timestamp(now))) fail('Cupom inelegível.');
  if (coupon.referrerCompanyId===companyId || (coupon.referrerCustomerId && coupon.referrerCustomerId===customerId)) fail('Autorreferência não permitida.');
  if (redeemedAlready) fail('Resgate já registrado.');
  if (!usage) fail('Uso do cupom não verificado.');
  const total=uint(usage.total,'Uso total'), company=uint(usage.company,'Uso por empresa');
  if(coupon.limit!=null&&total>=uint(coupon.limit,'Limite total'))fail('Limite do cupom atingido.');
  if(coupon.perCompany!=null&&company>=uint(coupon.perCompany,'Limite por empresa'))fail('Limite por empresa atingido.');
  return {couponId:required(coupon.id,'Cupom'),companyId};
}
function generateCode(prefix='GZ') {
  if(!/^[A-Z0-9-]{1,20}$/.test(prefix))fail('Prefixo inválido.');
  return prefix+'-'+crypto.randomBytes(8).toString('hex').toUpperCase();
}
// Apenas control center autenticado e com MFA pode enviar este comando. O módulo não é um endpoint.
function scheduleCommercialUpdate({previous,newCatalog,now=Date.now(),effectiveAt,reason,
  masterVerified=false,requiresExplicitAcceptance=true}) {
  if(masterVerified!==true)fail('Autorização reforçada necessária.');
  validateCatalog(previous); validateCatalog(newCatalog);
  if(previous.id===newCatalog.id)fail('Publique uma nova versão.');
  now=timestamp(now); effectiveAt=timestamp(effectiveAt);
  if(effectiveAt<now+30*DAY)fail('Antecedência mínima de 30 dias.');
  return {from:previous.id,to:newCatalog.id,reason:required(reason,'Motivo'),effectiveAt,requiresExplicitAcceptance:requiresExplicitAcceptance!==false,
    reminders:[30,15,7,1].map(d=>effectiveAt-d*DAY),changes:PLAN_IDS.map(id=>({plan:id,
      oldMonthly:previous.plans[id].monthly,newMonthly:newCatalog.plans[id].monthly,
      oldAnnual:previous.plans[id].annual,newAnnual:newCatalog.plans[id].annual,
      oldStorage:previous.plans[id].bytes,newStorage:newCatalog.plans[id].bytes
    }))};
}

module.exports={INITIAL_MODE,MODES,PLAN_IDS,INITIAL_CATALOG,validateCatalog,quote,checkRedemption,generateCode,payloadHash,scheduleCommercialUpdate};
