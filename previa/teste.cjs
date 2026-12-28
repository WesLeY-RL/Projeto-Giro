const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const els={},form={},el=id=>els[id]??=( {style:{setProperty(){}},showModal(){this.open=true},close(){this.open=false},querySelector(){return form}} )
const sandbox={assert,structuredClone,document:{getElementById:el,body:el('body')},matchMedia:()=>({matches:false}),sessionStorage:{setItem(){},getItem(){}},scrollTo(){},location:{protocol:'file:'},confirm:()=>true,setTimeout(){},clearTimeout(){},console,FormData:class{constructor(){return Object.entries(form.values)}}}
vm.runInNewContext(fs.readFileSync(__dirname+'/app.js','utf8')+`
function submit(v){modal.querySelector().values=v;modal.querySelector().onsubmit({preventDefault(){}})}
for(let seg=0;seg<5;seg++){
 db=seed(seg)
 for(let l of ['A','B','C']){
  db.layout=l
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
go(1);let v=available(),n=db.products[0].stock,g=stats().gross
add(0,2);checkout();submit({method:'0',client:'',due:today()})
assert.equal(db.products[0].stock,n-2);assert.equal(available(),v+1000);assert.equal(stats().gross,g+1000)
refund(0);assert.equal(available(),v);assert.equal(db.products[0].stock,n)
add(0,1);checkout();submit({method:'3',client:'',due:today()});assert(modal.open)
submit({method:'3',client:'Ana',due:today()});assert.equal(available(),v)
settle(0,true);assert.equal(available(),v+500)
account(0);submit({name:'Teste',v:'10.50',done:'on',day:today()});assert.equal(available(),v-550)
db.plan=1;terminal();submit({name:'teste',rate:'2'});terminal();submit({name:'teste2',rate:'2'});assert.equal(db.terminals.length,1)
db.role=1;assert(!allowed(2));db.role=5;assert(!allowed(0));db.role=0;go(0)
console.log('OK • layouts, navegação, venda, estorno, estoque, fiado, recebimento, despesa, limite e perfis')
`,sandbox)
