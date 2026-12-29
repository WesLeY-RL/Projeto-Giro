const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const sandbox={assert,console,structuredClone,document:{getElementById:()=>({})},matchMedia:()=>({matches:false}),
  sessionStorage:{getItem(){},setItem(){}},location:{protocol:'file:'}};
vm.runInNewContext(['catalogo','app','caixa','operacao'].map(f=>fs.readFileSync(__dirname+'/../docs/'+f+'.js','utf8')).join('\n')+`
const initial=available(),oldProfit=stats().profit;
const paid={item:'0',qty:'25',unit:'4,00',payment:'0',note:'Teste <b>'};
assert(operationPanel().includes('Registrar compra'));
assert.equal(recordStock(paid,true,'a'),undefined);
assert.equal(db.products[0].stock,100);assert.equal(db.products[0].cost,250);
assert.equal(stats().profit,oldProfit);assert.equal(available(),initial-10000);assert.equal(db.accounts[0].stockPurchase,'a');
assert(recordStock(paid,true,'a'));assert.equal(db.stockLog.length,1);
assert(recordStock({...paid,payment:'1',due:'2028-02-31'},true,'b'));
assert.equal(recordStock({...paid,payment:'1',due:today(3)},true,'b'),undefined);
assert.equal(stats().profit,oldProfit);assert.equal(available(),initial-10000);assert.equal(db.accounts[0].done,false);
assert.equal(db.products[0].stock,125);assert.equal(db.products[0].cost,280);
assert.equal(recordStock({item:'0',qty:'0',note:'Perda'},false,'c'),undefined);
assert.equal(db.products[0].stock,0);assert.equal(db.stockLog[0].before,125);
assert.equal(stats().profit,oldProfit);assert.equal(available(),initial-10000);
let before=JSON.stringify(db);
for(const bad of [{qty:'1.5'},{unit:'-1'},{unit:'0'},{qty:'0'},{item:'99'},{payment:'3'}])
  assert(recordStock({...paid,...bad},true,'d'));
assert.equal(JSON.stringify(db),before);
cart=[[0,1]];assert(recordStock(paid,true,'d'));cart=[];
sessionStorage.setItem=()=>{throw Error('full')};assert(recordStock(paid,true,'d'));
assert.equal(JSON.stringify(db),before);
sessionStorage.setItem=()=>{};db.role=3;
assert(!operationPanel().includes('Registrar compra'));assert(recordStock(paid,true,'d'));
assert.equal(recordStock({item:'0',qty:'5',note:'Conferência'},false,'d'),undefined);
db.role=1;assert.equal(operationPanel(),'');assert(recordStock({item:'0',qty:'5',note:'Teste'},false,'e'));
db=seed(1);assert.equal(operationPanel(),'');assert(recordStock(paid,true,'f'));
db=seed();db.plan=0;assert.equal(operationPanel(),'');
console.log('OK • compra paga e a prazo, custo médio, inventário, permissões, repetição e falta de espaço');
`,sandbox);
