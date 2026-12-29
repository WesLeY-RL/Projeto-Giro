import {writeFileSync} from 'node:fs'
const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key}=process.env
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url||'')||!/^sb_publishable_[\w-]+$/.test(key||''))throw Error('Use um projeto de homologação e a chave publicável sb_publishable_.')
writeFileSync('dist/config.js','window.GZ='+JSON.stringify({url,key}))
