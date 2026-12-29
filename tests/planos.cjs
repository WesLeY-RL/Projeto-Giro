const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const els={},form={},el=id=>els[id]??=( {style:{setProperty(){}},showModal(){this.open=true},close(){this.open=false},querySelector(){return form}} )
const sandbox={assert,structuredClone,document:{getElementById:el,body:el('body')},matchMedia:()=>({matches:false}),sessionStorage:{setItem(){},getItem(){}},scrollTo(){},location:{protocol:'file:'},confirm:()=>true,setTimeout(){},clearTimeout(){},console,FormData:class{constructor(){return Object.entries(form.values)}}}
vm.runInNewContext(['catalogo','app','xlsx','importar','caixa','operacao','custos'].map(f=>fs.readFileSync(__dirname+'/../docs/'+f+'.js','utf8')).join('\n')+`
function submit(v){modal.querySelector().values=v;modal.querySelector().onsubmit({preventDefault(){}})}
for(let seg=0;seg<5;seg++){
 db=seed(seg)
 for(let l of [0,1,2,3]){
  db.plan=l
  for(let r=0;r<6;r++){
   db.role=r
   for(let i=0;i<=14;i++)if(allowed(i)){
    go(i);assert(root.innerHTML.length>500)
    for(let m of root.innerHTML.matchAll(/(?:onclick|onchange|oninput)="([^"]+)"/g))new Function(m[1])
   }
  }
 }
}
db=seed();go(20);go(0);assert(root.innerHTML.includes('Visão geral'))
go(1);openShift();submit({opening:"50"});let v=available(),n=db.products[0].stock,g=stats().gross
add(0,1);add(0,1);checkout();submit({p0:'10',client:'',due:today()})
assert.equal(db.products[0].stock,n-2);assert.equal(available(),v+1000);assert.equal(stats().gross,g+1000)
refund(0);assert.equal(available(),v);assert.equal(db.products[0].stock,n)
add(0,1);checkout();submit({p3:'5',client:'',due:today()});assert(modal.open)
submit({p3:'5',client:'Ana',due:today()});assert.equal(available(),v)
settle(0,true);assert.equal(available(),v+500)
account(0);submit({name:'Teste',v:'10.50',done:'on',day:today()});assert.equal(available(),v-550)
db.plan=1;terminal();submit({name:'teste',rate:'2'});terminal();submit({name:'teste2',rate:'2'});assert.equal(db.terminals.length,1)
db.role=1;assert(!allowed(2));db.role=5;assert(!allowed(0));db.role=0;go(0)
switchPlan(3);toggleMetric(1);toggleWidget(2);db.sizes[0]=1;editing=true
let history=JSON.stringify([db.accounts,db.products,db.sales,db.terminals])
for(let p of [0,1,2,3]){
 switchPlan(p)
 assert.equal(db.plan,p);assert(!editing)
 assert(!root.innerHTML.includes('aria-label="Design"'))
 assert.equal(root.innerHTML.split('class="card metric"').length-1,[2,3,4,3][p])
 assert.equal(root.innerHTML.includes('Personalizar painel'),p===3)
 assert.equal(root.innerHTML.includes('Últimas vendas'),p!==3)
 assert.equal(widthFor(0),[1,2,2,1][p])
 assert.equal(allowed(3),p>0);assert.equal(allowed(4),p>=2)
 assert.equal(history,JSON.stringify([db.accounts,db.products,db.sales,db.terminals]))
}
assert.deepEqual(db.hidden,[1]);assert(!db.widgets.includes(2))
db.terminals.push({name:'Outro'});switchPlan(0);assert.equal(db.plan,3)
db=seed();go(1);openShift();submit({opening:'50'});
let original=available(),stockBefore=db.products[5].stock;
assert(posSplit({p0:'26'},2500).error);assert(posSplit({p0:'24'},2500).error);
add(5,1);checkout();submit({p0:'7',p1:'5',p2:'10',p3:'5',client:'Ana',due:today()});
assert.deepEqual(db.sales[0].parts,[700,500,800,500]);assert.equal(db.sales[0].change,200);
assert.equal(db.products[5].stock,stockBefore-1);assert.equal(available(),original+2000);
assert.equal(saleDue(db.sales[0]),500);assert.equal(shiftTotals().expected,5800);
settle(0,true);assert.equal(available(),original+2500);
closeShift();submit({counted:'57'});assert.equal(db.shift,null);assert.equal(db.shifts[0].difference,-100);
refund(0);assert(!db.sales[0].cancel);assert.equal(db.products[5].stock,stockBefore-1);
let closed=JSON.stringify(db.shifts),prior=JSON.stringify(db.sales),qt=stats().count,rev=stats().gross;
quickSale();submit({day:today(-1),value:'45,90',method:'0',count:'3',cost:'10'});
assert.equal(stats().count,qt+3);assert.equal(stats().gross,rev+4590);
assert.equal(JSON.stringify(db.sales.slice(1)),prior);assert.equal(JSON.stringify(db.shifts),closed);
assert.equal(db.products[5].stock,stockBefore-1);assert(!db.shift);
assert(recordQuick({day:today(1),value:'10',method:'0'},'future'));
assert(recordQuick({day:today(),value:'10',method:'0'},db.sales[0].id));
console.log('OK • pagamentos mistos, troco, fechamento e proteção após turno fechado');
console.log('OK • layouts, navegação, venda, estorno, estoque, fiado, recebimento, despesa, limite e perfis')
`,sandbox)
