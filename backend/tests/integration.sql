-- Rode APENAS em Supabase local/isolado após 001_core.sql.
-- Tudo dentro de uma transação revertida. Não há send de emails nem chamadas externas.
-- Fixture de usuários sintéticos controlados pelo banco, não contas operacionais reais.
begin;
insert into auth.users (id,aud,role,email,email_confirmed_at)
values
    ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','authenticated','authenticated','fixture-a@example.invalid',now()),
    ('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','authenticated','authenticated','fixture-b@example.invalid',now()),
    ('cccccccc-cccc-4ccc-accc-cccccccccccc','authenticated','authenticated','fixture-master@example.invalid',now());
insert into gz_private.master_owner(user_id) values('cccccccc-cccc-4ccc-accc-cccccccccccc');
set local role authenticated;

-- Empresa A: venda, idempotência, estoque e financeiro.
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$
declare
    company uuid; product uuid; sale uuid;
    items jsonb; payments jsonb; q uuid:='dddddddd-dddd-4ddd-addd-dddddddddddd';
    r record;
begin
    company:=public.gz_create_company('A - teste','lanchonete','essencial');
    perform set_config('gz.test.company_a',company::text,true);
    product:=public.gz_create_product(company,'p1','Café',500,200,'product',10);
    perform set_config('gz.test.product_a',product::text,true);
    items:=jsonb_build_array(jsonb_build_object('product_id',product,'quantity',2));
    payments:='[{"method":"cash","amount_cents":500},{"method":"card","amount_cents":500}]';
    select * into strict r from public.gz_record_sale(company,q,items,payments);
    sale:=r.sale_id;
    if r.replayed or r.total_cents<>1000 then raise exception 'Venda inicial inválida'; end if;
    select * into strict r from public.gz_record_sale(company,q,items,payments);
    if not r.replayed or r.sale_id<>sale then raise exception 'Replay não idempotente'; end if;
    if (select stock from public.gz_products where id=product and company_id=company)<>8 then
        raise exception 'Baixa de estoque incorreta';
    end if;
    if (select count(*) from public.gz_sales where company_id=company)<>1 or
       (select count(*) from public.gz_ledger where company_id=company)<>2 or
       (select sum(amount_cents) from public.gz_ledger where company_id=company)<>1000 or
       (select sum(quantity_delta) from public.gz_stock_movements where company_id=company)<>8 then
        raise exception 'Efeitos duplicados ou incompletos';
    end if;
    begin
        perform public.gz_record_sale(company,q,jsonb_build_array(jsonb_build_object('product_id',product,'quantity',3)),payments);
        raise exception 'Erro de teste: aceitou payload divergente';
    exception when raise_exception then
        if sqlerrm not like 'Chave já utilizada%' then raise; end if;
    end;
    begin
        perform public.gz_record_sale(company,gen_random_uuid(),items,'[{"method":"cash","amount_cents":999}]');
        raise exception 'Erro de teste: aceitou valor divergente';
    exception when raise_exception then
        if sqlerrm not like 'Os pagamentos%' then raise; end if;
    end;
    begin
        perform public.gz_record_sale(company,gen_random_uuid(),jsonb_build_array(jsonb_build_object('product_id',product,'quantity',9)),
            '[{"method":"cash","amount_cents":4500}]');
        raise exception 'Erro de teste: aceitou estoque negativo';
    exception when raise_exception then
        if sqlerrm not like 'Estoque insuficiente%' then raise; end if;
    end;
    if (select stock from public.gz_products where id=product and company_id=company)<>8 or
       (select count(*) from public.gz_sales where company_id=company)<>1 then
        raise exception 'Rollback de venda rejeitada inconsistente';
    end if;
    begin
        update public.gz_products set stock=999 where company_id=company;
        raise exception 'Erro de teste: escrita direta não bloqueada';
    exception when insufficient_privilege then null;
    end;
    begin
        perform public.gz_manage_member(company,auth.uid(),null);
        raise exception 'Erro de teste: remoção do dono';
    exception when insufficient_privilege then null;
    end;
    begin
        perform public.gz_publish_plan('essencial','unauthorized',0,0,1,500000000,1,0);
        raise exception 'Erro de teste: publicou preço sem ser mestre';
    exception when insufficient_privilege then null;
    end;
end $$;

-- Empresa B: nenhuma leitura ou mutação da empresa A.
select set_config('request.jwt.claims','{"sub":"bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$
declare ca uuid:=current_setting('gz.test.company_a')::uuid;
        pa uuid:=current_setting('gz.test.product_a')::uuid;
        cb uuid;
begin
    cb:=public.gz_create_company('B - teste','serviços','essencial');
    if exists(select 1 from public.gz_companies where id=ca) or
       exists(select 1 from public.gz_sales where company_id=ca) or
       exists(select 1 from public.gz_products where company_id=ca) or
       exists(select 1 from public.gz_ledger where company_id=ca) then
        raise exception 'RLS revelou dados de outra empresa';
    end if;
    begin
        perform public.gz_record_sale(ca,gen_random_uuid(),jsonb_build_array(jsonb_build_object('product_id',pa,'quantity',1)),
            '[{"method":"cash","amount_cents":500}]');
        raise exception 'Erro de teste: mutação de outra empresa';
    exception when insufficient_privilege then null;
    end;
    begin
        perform public.gz_record_sale(cb,gen_random_uuid(),jsonb_build_array(jsonb_build_object('product_id',pa,'quantity',1)),
            '[{"method":"cash","amount_cents":500}]');
        raise exception 'Erro de teste: referência a produto de outra empresa';
    exception when raise_exception then
        if sqlerrm not like 'Produto indisponível%' then raise; end if;
    end;
end $$;

-- Mestre: exige MFA e não recebe acesso implícito a dados privados da empresa A.
select set_config('request.jwt.claims','{"sub":"cccccccc-cccc-4ccc-accc-cccccccccccc","role":"authenticated","aal":"aal1"}',true);
select set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-accc-cccccccccccc',true);
do $$
begin
    begin
        perform public.gz_publish_plan('essencial','v2',3000,28800,1,500000000,1,1490);
        raise exception 'Erro de teste: mestre publicou sem MFA';
    exception when insufficient_privilege then null;
    end;
end $$;
select set_config('request.jwt.claims','{"sub":"cccccccc-cccc-4ccc-accc-cccccccccccc","role":"authenticated","aal":"aal2"}',true);
select public.gz_publish_plan('essencial','v2',3000,28800,1,500000000,1,1490);
do $$
begin
    if exists(select 1 from public.gz_sales where company_id=current_setting('gz.test.company_a')::uuid) then
        raise exception 'Acesso de mestre revela dados privados sem permissão';
    end if;
    if (select version_id from public.gz_plan_current where plan_id='essencial')<>'v2' then
        raise exception 'Versão comercial não publicada';
    end if;
end $$;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$
begin
    if (select version_id from public.gz_subscriptions where company_id=current_setting('gz.test.company_a')::uuid)<>'v1' then
        raise exception 'Contrato existente alterado sem consentimento';
    end if;
end $$;
do $$
declare c uuid:=current_setting('gz.test.company_a')::uuid; req uuid:=gen_random_uuid(); sid uuid; d date:=(now() at time zone 'America/Sao_Paulo')::date-1;
begin
 sid:=public.gz_quick_sale(c,req,d,4000,'pix',2);
 if sid<>public.gz_quick_sale(c,req,d,4000,'pix',2) or (select count(*) from public.gz_ledger where sale_id=sid)<>1
 or not exists(select from public.gz_sales where id=sid and sold_on=d and sale_count=2 and cost_missing)
 or exists(select from public.gz_stock_movements where sale_id=sid) then raise exception 'Avulsa inconsistente'; end if;
 begin
  perform public.gz_quick_sale(c,gen_random_uuid(),d+2,4000,'pix');
  raise exception 'Aceitou data futura';
 exception when raise_exception then if sqlerrm<>'Confira os dados da venda' then raise; end if;end;
end $$;
do $$
declare c uuid:=current_setting('gz.test.company_a')::uuid; req uuid:=gen_random_uuid(); a uuid; d date:=current_date-2;
begin
 a:=public.gz_add_account(c,req,'Água','mixed',10000,4000,d,d);
 if a<>public.gz_add_account(c,req,'Água','mixed',10000,4000,d,d) then raise exception 'Duplicação';end if;
 if public.gz_settle_account(c,a,req,3000,d,0)<>7000 then raise exception 'Saldo incorreto';end if;
 perform public.gz_settle_account(c,a,req,3000,d,0);
 begin
 perform public.gz_settle_account(c,a,gen_random_uuid(),2000,d,0);
 raise exception 'Sobrescrita concorrente';
 exception when raise_exception then if sqlerrm<>'Revise saldo e data' then raise;end if;end;
 if public.gz_settle_account(c,a,gen_random_uuid(),7000,d,3000)<>0 then raise exception 'Saldo final incorreto';end if;
end $$;
select set_config('request.jwt.claims','{"sub":"bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ begin
 if exists(select from public.gz_accounts) or exists(select from public.gz_settlements) then raise exception 'Dados expostos';end if;
end $$;
reset role;
rollback;
