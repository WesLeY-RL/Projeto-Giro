import test from 'node:test';
import assert from 'node:assert/strict';
import {identityGateway} from './identity.mjs';
const valid='Bearer abc.def.ghi',id='8c2a9310-1cb2-4080-86e3-c53d47b95e67';
const make=(user,status=200)=>identityGateway({url:'https://example.supabase.co',publishableKey:'public-test',fetcher:async(url,opts)=>{
  assert.equal(opts.headers.apikey,'public-test');assert.equal(opts.headers.authorization,valid);
  if(url.pathname==='/auth/v1/user')return Response.json(user,{status});
  assert.equal(url.pathname,'/rest/v1/rpc/gz_record_sale');return Response.json({id:'test'});
}});
test('nega token ausente ou malformado',async()=>{let a=make({id});await assert.rejects(a.check('email@exemplo.com'));await assert.rejects(a.check('Bearer token'))});
test('nega token revogado e e-mail sem verificação',async()=>{await assert.rejects(make({},401).check(valid));await assert.rejects(make({id}).check(valid));});
test('encaminha identidade verificada com token do usuário',async()=>{let a=make({id,email_confirmed_at:'2026-01-01'});assert.equal((await a.check(valid)).id,id);assert.deepEqual(await a.rpc(valid,'gz_record_sale',{}),{id:'test'});await assert.rejects(a.rpc(valid,'gz_unknown',{}))});
