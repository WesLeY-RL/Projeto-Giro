const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const sandbox={assert,structuredClone};
vm.runInNewContext(`
const pay=['Pix','Cartão','Dinheiro','Fiado'],cart=[],allowed=()=>true,uid=()=>'rnd',today=()=>'2026-12-28',money=String;
let db={plan:1,products:[{name:'Café',price:800,cost:300,stock:4}],sales:[],accounts:[],lists:{5:[],6:[]}};
`+fs.readFileSync(__dirname+'/../docs/importar.js','utf8')+`
const {csv,prepare}=GZImport;
const sales=csv('Produto;Data;Quantidade;Valor;Pagamento;ID\\nCafé;28/12/2026;2;16,00;Pix;001');
assert.equal(prepare('vendas',sales).next.products[0].stock,4);
const imported=prepare('vendas',sales,{stock:true});
assert.equal(imported.next.products[0].stock,2);assert.equal(db.products[0].stock,4);
assert.equal(imported.next.sales[0].value,1600);
assert.equal(prepare('vendas',sales.concat([sales[1]])).next,null);
db=imported.next;
assert.equal(prepare('vendas',sales).next,null);
const stock=csv('Nome;Preço;Custo;Estoque\\nCafé;9;2,25;10');
assert.equal(prepare('estoque',stock).next,null);
assert.equal(prepare('estoque',stock,{update:true}).next.products[0].cost,225);
assert.equal(prepare('estoque',stock.concat([['Outro','4','1','-4']]),{update:true}).next,null);
assert.equal(db.products[0].stock,2);
assert.equal(prepare('contas',csv('Descrição;Data;Tipo;Valor\\nTaxa;28/12/2026;Saída;2,50')).next.accounts[0].done,false);
assert.equal(prepare('clientes',csv('Nome,Contato\\n"Ana, Maria",123')).next.lists[5][0].name,'Ana, Maria');
assert.equal(prepare('fornecedores',csv('Nome\\nEmpresa ABC')).next.lists[6].length,1);
db.plan=0;assert.throws(()=>prepare('vendas',sales));
`,sandbox);
console.log('OK • CSV, estoque, vendas, contatos, contas, duplicidade, plano e atomicidade');
