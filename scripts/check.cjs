const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
function run(cmd,args){const r=spawnSync(cmd,args,{stdio:'inherit'});if(r.error||r.status!==0){throw r.error||Error(cmd+' falhou')}}
run(process.execPath,['scripts/build-catalog.cjs','--check']);
for(const file of fs.readdirSync('tests').filter(f=>f.endsWith('.cjs')))run(process.execPath,[path.join('tests',file)]);
const suites=[];
for(const dir of ['auth','comercial','payments','storage'])for(const f of fs.readdirSync('backend/'+dir))if(/\.test\.(mjs|cjs)$/.test(f))suites.push('backend/'+dir+'/'+f);
run(process.execPath,['--test',...suites]);
run('python3',['backend/tests/test_static.py']);
