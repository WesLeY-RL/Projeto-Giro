const fs=require('node:fs'),path=require('node:path')
process.chdir(path.join(__dirname,'..'))
const read=p=>fs.readFileSync(p,'utf8')
const folder='drive/dist'
fs.mkdirSync(folder,{recursive:true})
let js=['catalogo','app','xlsx','importar','caixa','operacao','custos'].map(x=>read('docs/'+x+'.js')).join('\n;\n')
function swap(re,value){
 if(!js.match(re))throw Error('Revisar integração '+re)
 js=js.replace(re,()=>value)
}
swap(/^try\{db=JSON.parse\(sessionStorage.*$/m,'')
swap(/^if\(location.protocol.*serviceWorker.*$/m,'')
swap(/function render\(\)\{/,'function render(){if(!loaded)return;')
swap(/try\{sessionStorage.setItem\(key,JSON.stringify\(db\)\).*$/m,'changed();')
swap(/function who\(\).*$/m,"function who(){go(12)}")
swap(/function resetAll\(\).*$/m,'function resetAll(){}')
swap(/function emptyStore\(\)[\s\S]*?\n\}/,'function emptyStore(){}')
swap(/function demoPrivacy\(\)[\s\S]*?\n\}/,"function demoPrivacy(){show('Dados privados','Guarde o arquivo e as cópias em pasta restrita. As planilhas são processadas no navegador. Não compartilhe o arquivo JSON.')}") 
swap(/function manualRefresh\(\)[\s\S]*?\n\}/,'function manualRefresh(){readDrive()}')
swap(/if\(\+f.s!==db.seg\)\{.*?cart=\[\]\}/,'if(+f.s!==db.seg){db.seg=+f.s}')
swap(/\+line\('Empresa sem exemplos'.*?resetAll\(\)'\)\)/,'')
swap(/line\('Prévia comercial'.*?who\(\)'\)\)\+/,'')
swap(/<p class="sub">A escolha de um novo segmento.*?<\/p>/,'<p>Alterar o segmento preserva os lançamentos.</p>')
swap(/function go\(i\)\{/,'function go(i){if(i===20||i===14)return;')
swap(/<footer><div>.*?<\/footer>/,'<footer>GiroZelo · Uso individual</footer>')
js=js.replaceAll('sessionStorage','staging').replaceAll('Simular acesso','Minha empresa').replaceAll('Dados de demonstração','Uso individual').replaceAll('Ambiente de teste · Dados fictícios nesta aba · Sem sincronização com o Drive','Uso privado · Confira o estado da gravação antes de fechar.').replaceAll('Alterações aplicadas à prévia','Confira o estado da gravação').replaceAll('Estimativa salva nesta aba','Estimativa atualizada').replaceAll('Recibo de simulação','Recibo').replaceAll('dados fictícios','dados').replaceAll('Painel de demonstração','Painel').replaceAll('Plano para experimentar','Layout').replaceAll('Simular assinatura','Layout').replaceAll('Checklist da demonstração. Nenhuma conta real é criada.','Configuração da empresa.').replaceAll('icon.png','data:image/png;base64,'+fs.readFileSync('docs/icon.png').toString('base64'))
js+='\n;const staging={setItem(k,v){if(new Blob([v]).size>3999500)throw Error("Limite do arquivo")}};\n'+read('drive/client.js')
new Function(js)
const css=read('docs/style.css').replace(/^@font-face.*$/m,'')+read('docs/polish.css')
const html=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GiroZelo · Gestão privada</title>
<style>${css}
#driveBar{position:fixed;bottom:0;right:0;left:0;z-index:150;background:#092435;color:white;padding:7px 12px;display:flex;align-items:center;justify-content:center;gap:10px;font-size:13px}#driveBar button{font-size:12px;min-height:30px;padding:4px 9px;color:#092435;background:white}#driveBar [hidden],#connectDrive[hidden]{display:none}#connectDrive{margin:10vh auto;width:min(92%,540px);padding:30px}#connectDrive button{margin:6px 0;width:100%}.shell main{padding-bottom:160px}#root .bottom{bottom:68px}#toast{bottom:140px}@media print{#driveBar{display:none}}
</style><section id="connectDrive" class="card"><h1>GiroZelo</h1><h2>Gestão privada</h2><p>Escolha a pasta restrita do Google Drive para computador. O aplicativo grava um arquivo JSON. Aguarde o Drive sincronizar antes de trocar de computador.</p><button class="primary" onclick="pickDrive(false)">Abrir meu arquivo</button><button onclick="pickDrive(true)">Criar arquivo para minha empresa</button><small>Use Chrome ou Edge no computador. Evite abrir o mesmo arquivo em dois dispositivos ao mesmo tempo.</small></section>
<div id="root"></div><dialog id="modal"></dialog><div id="toast" role="status"></div><div id="driveBar"><span id="syncText" role="status"></span><button id="retryDrive" hidden>Tentar de novo</button><button id="copyDrive" hidden>Exportar cópia</button></div><script>${js.replace(/<\/script/gi,'<\\/script')}</script></html>`
fs.writeFileSync(folder+'/Index.html',html)
for(const file of ['Code.gs','appsscript.json'])fs.copyFileSync('drive/'+file,folder+'/'+file)
