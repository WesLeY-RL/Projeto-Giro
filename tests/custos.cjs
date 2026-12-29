const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const sandbox={assert,console,structuredClone,document:{getElementById:()=>({})},matchMedia:()=>({matches:false}),sessionStorage:{getItem(){}},location:{protocol:'file:'}}
vm.runInNewContext(['catalogo','app','caixa','custos'].map(f=>fs.readFileSync(__dirname+'/../docs/'+f+'.js','utf8')).join('\n')+`
const base={gross:1000000,variable:400000,fixed:300000},d={days:20,target:1200,ticket:50};
const g=GZCosts.goal(base,d);assert.equal(g.rate,.6);assert.equal(g.minimum,500000);assert.equal(g.needed,700000);assert.equal(g.units,140);
assert.equal(GZCosts.goal(base,{...d,rate:'0'}).minimum,null);
assert.equal(GZCosts.goal({...base,gross:0},d).minimum,null);
const crew=GZCosts.team(base,{people:2,total:6000,days:20,hours:150});assert.equal(crew.hour,2000);assert.equal(crew.year,3600000);
assert.equal(GZCosts.team(base,{mode:1,people:2,v0:1500,v1:100,days:20,hours:160,included:'on'}).extra,0);
const recipe={part0:'Farinha',buyUnit0:1,useUnit0:2,bought0:1,price0:10,used0:500,amount:10,time:60,wage:20,people:1,allocation:0,margin:20,fees:5,tax:5,current:5};
const p=GZCosts.price(base,recipe);assert.equal(p.ingredients,500);assert.equal(p.labor,2000);assert.equal(p.unit,250);assert.equal(p.minimum,278);assert.equal(p.suggested,358);assert.equal(p.profit,200);assert.equal(p.margin,.4);
assert.throws(()=>GZCosts.price(base,{...recipe,fees:80}));assert.throws(()=>GZCosts.price(base,{...recipe,buyUnit0:3}));
assert.equal(GZCosts.price(base,{...recipe,allocation:3,productive:100}).allocated,3000);
assert.equal(GZCosts.price(base,{...recipe,allocation:1,volume:100}).allocated,30000);
const before=JSON.stringify(db);for(const [k,data] of [[0,{...d,open:8,productive:120}],[1,{people:2,total:6000,days:20,hours:160}],[2,recipe],[3,{price:-10}]]){
 assert(GZCosts.result(k,base,data).includes('R$'))
}
assert.equal(JSON.stringify(db),before);
`,sandbox)
console.log('OK • mão de obra, operação, fichas, rateio, metas, margem e simulações')
