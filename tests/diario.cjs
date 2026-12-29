const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={assert,console,document:{getElementById:()=>({})},sessionStorage:{getItem(){},setItem(){}},confirm:()=>true,location:{protocol:'file:'},matchMedia:()=>({matches:false})};
vm.runInNewContext(['catalogo','app','caixa'].map(file=>fs.readFileSync(__dirname+'/../docs/'+file+'.js','utf8')).join('\n')+`
assert.equal(posNet(500,'1,25'),375);assert(Number.isNaN(posNet(500,'5')));
db.sales=[];db.accounts=[];
const day=today(-3),stock=db.products[0].stock;
assert.equal(recordQuick({day,cash:'150',pix:'320',debit:'180',credit:'250',fee:'2',expense:'10',count:'9'},'dia',true),undefined);
assert.equal(db.sales[0].value,90000);assert.equal(salePart(db.sales[0],1),43000);
assert.equal(sum(db.accounts,x=>x.value),1200);assert.equal(db.products[0].stock,stock);
assert(recordQuick({day,value:'900',mode:'1'},'dup',true));
assert.equal(recordQuick({day,value:'950',mode:'1',count:'10'},'total',true),undefined);
assert.equal(sum(sales(),x=>x.value),95000);assert.equal(db.sales[0].count,1);
assert.equal(saleLabel(db.sales[0]),'Não informado');
assert(recordQuick({day,value:'900',pix:'900'},'double',true));
assert(recordQuick({day,value:'10',receivedDay:today(-5)},'invalid'));
assert.equal(recordQuick({day,value:'80',pending:'20',due:today(3)},'corr',true,db.sales[1]),undefined);
assert.equal(db.sales[0].corrects,'dia');assert.equal(saleDue(db.sales[0]),2000);assert.equal(salePaid(db.sales[0]),6000);
assert(db.sales.find(s=>s.id==='dia').cancel);assert(db.accounts.every(x=>x.cancel));
assert(recordQuick({day,value:'10'},'corr'));
const previous=db;
sessionStorage.setItem=()=>{throw Error('quota')};
assert(recordQuick({day,value:'10'},'error'));assert.equal(db,previous);
console.log('OK • resumo por forma, complemento, consolidação, correção e falha de sessão');
`,ctx)
