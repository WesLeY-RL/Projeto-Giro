const assert=require('node:assert/strict'),fs=require('node:fs'),{INITIAL_CATALOG}=require('../backend/comercial/index.cjs');
const sql=fs.readFileSync(__dirname+'/../backend/migrations/001_core.sql','utf8');
for(const [id,p] of Object.entries(INITIAL_CATALOG.plans))assert(sql.includes("('"+id+"','v1',"+[p.monthly,p.annual,p.users,p.bytes,p.terminals,p.extraStore].join(',')+")"));
console.log('OK • seed SQL consistente com catálogo inicial');
