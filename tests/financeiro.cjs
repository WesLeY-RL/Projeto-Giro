const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const sandbox={assert,console,structuredClone,document:{getElementById:()=>({})},matchMedia:()=>({matches:false}),sessionStorage:{getItem(){}},location:{protocol:'file:'}}
vm.runInNewContext(['catalogo','app','caixa','custos'].map(f=>fs.readFileSync(__dirname+'/../docs/'+f+'.js','utf8')).join('\n')+`
db.sales=[];db.accounts=[];db.opening=0
const agua={kind:'2',name:'Água',v:'100',fixed:'40',day:today(-2),cycle:'3',count:'3'}
assert.equal(createAccount(agua,false),undefined);assert.equal(db.accounts.length,3);assert(createAccount(agua,false))
assert.equal(dueDate('2024-01-31',3,1,0),'2024-02-29')
days=3;assert.equal(stats().fixed,4000);assert.equal(stats().variable,6000);assert.equal(available(),0)
let a=db.accounts[0];assert.equal(recordPayment(a,3000,today(-1)),undefined);assert.equal(available(),-3000);assert.equal(debt()[0].value,7000)
assert(recordPayment(a,7001,today()));assert.equal(recordPayment(a,7000,today()),undefined)
assert.equal(stats().profit,-10000);assert.equal(available(),-10000);assert.equal(stats(0,1,0).expense,7000);assert.equal(stats(0,1,1).expense,3000)
assert.equal(stats(0,1,2).operating,10000);assert.equal(a.day,today(-2))
for(const [kind,income,v] of [['1',true,'300'],['3',false,'50'],['5',false,'80']])createAccount({kind,name:kind+v,v,day:today(),done:'on'},income)
assert.equal(stats().profit,-10000);assert.equal(stats().gross,0);assert.equal(available(),15000)
assert(!plot([0]).includes('NaN'))
console.log('OK • competência, parciais, recorrência, aportes, retirada, transferência e período diário')
`,sandbox)
