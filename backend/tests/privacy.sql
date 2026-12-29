-- Somente em banco isolado de teste após 001 e 002.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','authenticated','authenticated','privacy-a@example.invalid',now()),
('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','authenticated','authenticated','privacy-b@example.invalid',now()),
('cccccccc-cccc-4ccc-accc-cccccccccccc','authenticated','authenticated','privacy-c@example.invalid',now());
insert into gz_private.master_owner(user_id) values('cccccccc-cccc-4ccc-accc-cccccccccccc');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$
declare c uuid; t uuid; n bigint;
begin
    c:=public.gz_create_company('Teste','loja','starter');
    perform set_config('gz.test.c',c::text,true);
    n:=public.gz_set_consent(c,'analytics','v1',true);
    if public.gz_set_consent(c,'analytics','v1',true)<>n then raise exception 'Opt-in duplicado'; end if;
    perform public.gz_set_consent(c,'analytics','v1',false);
    if (select count(*) from public.gz_consent_events)<>2 or
       (select granted from public.gz_consent_events order by id desc limit 1) then raise exception 'Revogação inválida'; end if;
    t:=public.gz_open_request(c,'export','mensagem privada de teste');
    perform set_config('gz.test.t',t::text,true);
    perform public.gz_open_request(c,'support','Pedido de suporte');
    if (select count(*) from public.gz_requests)<>2 then raise exception 'Pedido ausente'; end if;
    begin
        update public.gz_requests set status='review';
        raise exception 'Alteração direta aceita';
    exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$
declare c uuid:=current_setting('gz.test.c')::uuid;
begin
    if exists(select from public.gz_requests) or exists(select from public.gz_consent_events) then
        raise exception 'Vazamento entre usuários'; end if;
    begin
        perform public.gz_set_consent(c,'analytics','v1',true);
        raise exception 'Consentimento entre empresas';
    exception when insufficient_privilege then null; end;
    begin
        perform public.gz_open_request(c,'access','Teste');
        raise exception 'Pedido entre empresas';
    exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"cccccccc-cccc-4ccc-accc-cccccccccccc","role":"authenticated","aal":"aal1"}',true);
select set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-accc-cccccccccccc',true);
do $$
begin
    begin
        perform public.gz_review_request(current_setting('gz.test.t')::uuid,'Triagem do pedido');
        raise exception 'Mestre sem MFA';
    exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"cccccccc-cccc-4ccc-accc-cccccccccccc","role":"authenticated","aal":"aal2"}',true);
do $$
declare t uuid:=current_setting('gz.test.t')::uuid;
begin
    if exists(select from public.gz_requests) then raise exception 'Leitura direta pelo mestre'; end if;
    if (select count(*) from public.gz_request_queue())<>2 then raise exception 'Fila incorreta'; end if;
    if not public.gz_can_manage() then raise exception 'Mestre MFA recusado'; end if;
    perform public.gz_campaign('BEMVINDO','Fundadores','credit',2000,'starter',1,now()+interval '1 day');
    if (select count(*) from public.gz_campaigns())<>1 then raise exception 'Campanha ausente'; end if;
    perform public.gz_review_request(t,'Triagem do pedido');
    perform public.gz_review_request(t,'Análise concluída','resolved','Resposta fictícia');
    if not exists(select from public.gz_audit where action='request.read' and metadata->>'request_id'=t::text)
       or exists(select from public.gz_audit where metadata::text like '%mensagem privada%') then
       raise exception 'Auditoria ausente ou com conteúdo privado'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$
begin
    if public.gz_can_manage() then raise exception 'Cliente com acesso administrativo'; end if;
    perform public.gz_redeem(current_setting('gz.test.c')::uuid,'bemvindo');
    perform public.gz_redeem(current_setting('gz.test.c')::uuid,'BEMVINDO');
    if (select sum(amount) from public.gz_benefits) is distinct from 2000::bigint then raise exception 'Crédito incorreto'; end if;
    begin
        perform public.gz_campaigns();
        raise exception 'Fila promocional indevida';
    exception when insufficient_privilege then null; end;
    if not exists(select from public.gz_requests where id=current_setting('gz.test.t')::uuid
        and status='resolved' and response='Resposta fictícia') then raise exception 'Resposta ausente'; end if;
end $$;
reset role;
rollback;
