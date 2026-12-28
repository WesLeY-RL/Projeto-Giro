// Artefato da demonstração; não é fonte de verdade de cobrança.
const fs=require('node:fs'),path=require('node:path');
const {INITIAL_CATALOG,INITIAL_MODE}=require('../backend/comercial/index.cjs');
const p=path.join(__dirname,'../docs/catalogo.js');
const data='// Gerado por scripts/build-catalog.cjs.\nconst DEMO_CATALOG = '+JSON.stringify(INITIAL_CATALOG)+';\nconst DEMO_MODE = '+JSON.stringify(INITIAL_MODE)+';\n';
if(process.argv.includes('--check')){if(fs.readFileSync(p,'utf8')!==data)throw Error('Catálogo desatualizado')}else fs.writeFileSync(p,data)
