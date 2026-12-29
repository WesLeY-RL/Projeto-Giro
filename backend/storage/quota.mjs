// Pure byte accounting. Values and grants must come from trusted server records.
export const SIX_HOURS = 6 * 60 * 60 * 1000;
export const MB = 1_000_000;
export const GB = 1_000 * MB;
export const NOMINAL_DRIVE_BYTES = 15 * GB;
export const DEFAULT_ALLOCATION = Object.freeze({clients:60,backups:15,internal:10,temporary:5,reserve:10});
export const PROMOTIONAL_BYTES = Object.freeze({Essencial:50*MB,Starter:100*MB,Gestão:200*MB,Business:300*MB});
const categories = Object.keys(DEFAULT_ALLOCATION);
const DAY = 24*60*60*1000;
const required = (ok, msg) => { if (!ok) throw new Error(msg) };
export function bytes(n, name='bytes') {
  if (typeof n==='string' && /^\d+$/.test(n)) n=Number(n);
  required(Number.isSafeInteger(n) && n>=0, `Valor inválido para ${name}.`);
  return n;
}
const add=(a,b)=>bytes(a+b,'soma');
function sum(values){return values.reduce(add,0)}
export function validateAllocation(a) {
  required(Object.keys(a).length===categories.length && categories.every(k=>Number.isInteger(a[k])&&a[k]>=0&&a[k]<=100),'Distribuição inválida.');
  required(sum(categories.map(k=>a[k]))===100 && a.reserve>0,'Os percentuais devem somar 100 e preservar reserva de emergência.');
  return {...a};
}
export function normalizeQuota(storageQuota, observedAt=Date.now()) {
  required(storageQuota && Object.hasOwn(storageQuota,'limit') && Object.hasOwn(storageQuota,'usage'),'Cota desconhecida ou ilimitada: defina uma capacidade verificada antes de aceitar uploads.');
  const limit=bytes(storageQuota.limit,'limite'), usage=bytes(storageQuota.usage,'uso agregado');
  required(limit>0,'Limite do provedor indisponível.');
  return {limit,usage,observedAt:bytes(observedAt,'horário'),available:Math.max(0,limit-usage)};
}
export function planStorage({quota,appUsage={},tenantQuotas=[],pendingUploads=0,allocation=DEFAULT_ALLOCATION,promo=PROMOTIONAL_BYTES,now=Date.now(),allowStale=false}) {
  const limit=bytes(quota.limit,'limite'), usage=bytes(quota.usage,'uso agregado');
  required(limit>0,'Limite desconhecido.');
  const age=bytes(now,'agora')-bytes(quota.observedAt,'horário da consulta');
  required(age>=0 && (allowStale || age <= SIX_HOURS+5*60*1000),'Cota desatualizada. Consulte o provedor antes de aceitar novos compromissos.');
  allocation=validateAllocation(allocation);
  required(Object.keys(appUsage).every(k=>categories.includes(k)),'Categoria desconhecida no inventário de armazenamento.');
  const tracked=Object.fromEntries(categories.map(k=>[k,bytes(appUsage[k]??0,k)]));
  const recorded=sum(Object.values(tracked));
  required(recorded<=usage,'Inventário de arquivos incompatível com a cota observada. Reconcilie antes de ampliar.');
  const external=usage-recorded, pool=Math.max(0,limit-external);
  const budget=Object.fromEntries(categories.map(k=>[k,Math.floor(pool*(allocation[k]/100))]));
  const ids=new Set();
  const tenants=tenantQuotas.map(t=>{
    required(typeof t.id==='string'&&t.id && !ids.has(t.id),'Empresa duplicada ou não identificada.');
    ids.add(t.id);
    return {id:t.id,granted:bytes(t.granted,'cota da empresa'),used:bytes(t.used,'uso da empresa'),pending:bytes(t.pending??0,'upload em curso')};
  });
  const committed=sum(tenants.map(t=>Math.max(t.granted,add(t.used,t.pending))));
  const pending=bytes(pendingUploads,'uploads em curso');
  const tenantPending=sum(tenants.map(t=>t.pending));
  // Pending bytes already included in reservations of the respective tenants; global pending is separate.
  const free=Math.max(0,limit-usage-add(pending,tenantPending));
  const assignedUsed=sum(tenants.map(t=>t.used));
  required(assignedUsed<=tracked.clients,'Uso das empresas excede o inventário de arquivos dos clientes. Reconcilie antes de ampliar.');
  // Órfãos e arquivos sem empresa identificada ainda ocupam espaço; não os conte como cota disponível.
  const orphanBytes=tracked.clients-assignedUsed;
  const clientUsed=tracked.clients;
  const clientCommitment=add(committed,orphanBytes);
  const futureCommitted=Math.max(0,clientCommitment-clientUsed-tenantPending);
  const untouchedReserve=Math.max(0,budget.reserve-tracked.reserve);
  const enrollmentHeadroom=Math.max(0,Math.min(budget.clients-clientCommitment,free-untouchedReserve-futureCommitted));
  const occupancy=usage/limit;
  const quotas=Object.fromEntries(Object.keys(PROMOTIONAL_BYTES).map(k=>[k,bytes(promo[k],k)]));
  return {limit,usage,external,pool,budget,tracked,tenants,clientUsed,orphanBytes,committed:clientCommitment,pending,free,occupancy,
    enrollmentHeadroom,quotas,observedAt:quota.observedAt,
    maxNewPromotional:Object.fromEntries(Object.entries(quotas).map(([k,q])=>[k,q?Math.floor(enrollmentHeadroom/q):0])),
    writeState: occupancy>=1?'bloqueado':occupancy>=.95?'essenciais':'normal'};
}
// Return a decision, not a mutation. Recheck and reserve under a DB transaction.
export function grantDecision(plan,{tenantId,newQuota}) {
  required(typeof tenantId==='string'&&tenantId,'Empresa inválida.');
  newQuota=bytes(newQuota,'nova cota');
  const old=plan.tenants.find(t=>t.id===tenantId);
  const oldReserved=old?Math.max(old.granted,add(old.used,old.pending)):0;
  if(old && newQuota<add(old.used,old.pending)) return {ok:false,reason:'Cota inferior aos arquivos e uploads atuais.'};
  const extra=Math.max(0,newQuota-oldReserved);
  if(extra && (extra>plan.enrollmentHeadroom || plan.writeState!=='normal')) return {ok:false,reason:'Capacidade comprometida ou insuficiente.'};
  return {ok:true,additionalCommitment:extra};
}
export function uploadDecision(plan,{tenantId,category='clients',size,essential=false}) {
  size=bytes(size,'tamanho do upload');
  required(categories.includes(category)&&category!=='reserve','Categoria não autorizada.');
  if (plan.writeState==='bloqueado') return {ok:false,reason:'Armazenamento esgotado; consultas continuam disponíveis.'};
  if(plan.writeState==='essenciais'&&!essential) return {ok:false,reason:'Uploads não essenciais temporariamente restritos.'};
  if(size>plan.free || size>Math.max(0,plan.free-plan.budget.reserve+plan.tracked.reserve)) return {ok:false,reason:'Capacidade física ou reserva insuficiente.'};
  if(category==='clients'){
    const t=plan.tenants.find(x=>x.id===tenantId);
    if(!t || size>Math.max(0,t.granted-t.used-t.pending)) return {ok:false,reason:'Cota da empresa insuficiente.'};
    if(plan.clientUsed+sum(plan.tenants.map(x=>x.pending))+size>plan.budget.clients)return {ok:false,reason:'Área de clientes sem capacidade.'};
  } else if(size>Math.max(0,plan.budget[category]-plan.tracked[category]-plan.pending)){
    return {ok:false,reason:'Área de armazenamento sem capacidade.'};
  }
  return {ok:true};
}
export function growthForecast(history,quota,now=Date.now()){
  const points=history.filter(x=>Number.isFinite(x.at)&&x.at<=now&&now-x.at<=30*DAY&&Number.isSafeInteger(x.usage)&&x.usage>=0).sort((a,b)=>a.at-b.at);
  // Regressão linear: requer pelo menos 24h de observações reais para reduzir alarmes espúrios.
  if(points.length<3 || points.at(-1).at-points[0].at<DAY) return {dailyGrowth:null,daysRemaining:null,projected:null,anomaly:false};
  const unique=[...new Map(points.map(p=>[p.at,p])).values()];
  if(unique.length<3) return {dailyGrowth:null,daysRemaining:null,projected:null,anomaly:false};
  const xx=unique.map(p=>(p.at-unique[0].at)/DAY), yy=unique.map(p=>p.usage);
  const mx=xx.reduce((s,n)=>s+n,0)/xx.length,my=yy.reduce((s,n)=>s+n,0)/yy.length;
  const variance=xx.reduce((s,n)=>s+(n-mx)**2,0);
  const slope=variance?xx.reduce((s,n,i)=>s+(n-mx)*(yy[i]-my),0)/variance:0;
  const dailyGrowth=Math.max(0,Math.round(slope));
  const daysRemaining=dailyGrowth>0?Math.max(0,quota.limit-quota.usage)/dailyGrowth:null;
  const projected=Object.fromEntries([3,6,12].map(m=>[m*30,Math.ceil(quota.usage+dailyGrowth*m*30)]));
  const elapsed=(unique.at(-1).at-unique.at(-2).at)/DAY;
  const recent=elapsed>0?(unique.at(-1).usage-unique.at(-2).usage)/elapsed:0;
  return {dailyGrowth,daysRemaining,projected,anomaly:recent>Math.max(3*dailyGrowth,.02*quota.limit)};
}

const horizons=[30,15,7,3,1];
// Process every six hours with persisted state and transactional outbox. Stable IDs let retries deduplicate.
export function monitorStorage({quota,history=[],state={},now=Date.now(),failed=false,levels=[70,85,95]}){
  required(Array.isArray(levels)&&levels.length===3&&levels.every((n,i)=>Number.isInteger(n)&&n>0&&n<100&&(!i||n>levels[i-1])),'Limiares inválidos');
  const thresholds=[[levels[0],'atenção'],[levels[1],'planejamento'],[levels[2],'crítico'],[100,'bloqueio']];
  const active={},events=[];
  const forecasts=quota?growthForecast(history,quota,now):null;
  function alert(key,critical,details){
    const prior=state.active?.[key];
    const sentAt=prior?.sentAt ?? null;
    const due=sentAt===null || (critical && now-sentAt>=DAY);
    active[key]={sentAt:due?now:sentAt};
    if(due)events.push({id:`storage:${key}:${now}`,key,critical,at:now,details});
  }
  if(failed||!quota) alert('monitoramento-falhou',true,{});
  if(quota) {
    const reached=thresholds.filter(([n])=>100*quota.usage>=quota.limit*n).at(-1);
    if(reached) alert('ocupacao-'+reached[0],reached[0]>=levels[1],{percent:reached[0],level:reached[1]});
    const remaining=forecasts.daysRemaining;
    if(remaining!==null){
      const horizon=horizons.filter(d=>remaining<=d).at(-1);
      if(horizon)alert('previsao-'+horizon,horizon<=3,{days:remaining,thresholdDays:horizon});
    }
    if(forecasts.anomaly)alert('crescimento-anormal',true,{dailyGrowth:forecasts.dailyGrowth});
  }
  // Preserve existing conditions during a failed observation; do not emit false recovery/new alerts.
  if(failed||!quota)for(const [k,v] of Object.entries(state.active??{}))if(k!=='monitoramento-falhou'&&!active[k])active[k]=v;
  return {state:{active,lastCheck:now,nextCheck:now+SIX_HOURS},events,forecasts};
}
