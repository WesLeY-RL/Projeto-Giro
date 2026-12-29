process.chdir(__dirname+'/..')
const crypto=require('node:crypto'),html=require('fs').readFileSync('docs/caixa.html','utf8'),js=html.split('<script>')[1].split('</script>')[0]
require('assert')(!/google\.script|fetch\(|getOAuthToken/.test(js))
new Function(require('fs').readFileSync('privado/Index.html','utf8').split('<script>')[1].split('</script>')[0])
const assert=require('assert'),els={},location={hostname:''},confirm=()=>true
class E{constructor(){this.value='';this.validity={valid:true}}append(e){if(e.id)els[e.id]=e}setAttribute(){}}
const document={getElementById:id=>els[id],createElement:()=>new E()}
for(let [,k] of require('fs').readFileSync('docs/caixa.html','utf8').matchAll(/id="([a-zA-Z]+)"/g))els[k]=new E()
eval(js+`
$('base').value=50;$('open').onclick();add('Combo',2500);add('Combo',2500);$('pix').value=20;$('dinheiro').value=10;$('cartao').value=20;calc();assert(!$('sell').disabled);$('sell').onclick();assert.equal(db.turno.esperado,6000);assert.equal(db.turno.pedidos.length,1);$('count').value=59;$('close').onclick();assert(!db.turno);console.log($('last').textContent)
`)
const files=require('fs').readdirSync('docs').sort()
assert.deepStrictEqual(files,['192.png','400Regular.ttf','512.png','700Bold.ttf','OFL.txt','catalogo.js','app.js','caixa.js','operacao.js','custos.js','importar.js','xlsx.js','polish.css','caixa.html','icon.png','index.html','manifest.webmanifest','style.css','sw.js'].sort())
for(const file of files.filter(x=>/\.(html|js)$/.test(x)))assert(!/script\.google\.com|google\.script|Caixa\.json|getOAuthToken/.test(require('fs').readFileSync('docs/'+file,'utf8')))
assert(!/script\.google\.com|google\.script|linkPrivado|Caixa\.json/.test(html))
assert.equal(require('../privado/appsscript.json').webapp.access,'MYSELF')
