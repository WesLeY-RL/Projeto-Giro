-- GiroZelo: núcleo transacional e isolamento por empresa.
-- Execute em um projeto Supabase de homologação com a identidade de migração.
-- Não há projeto/conexão real configurados aqui.
begin;
create schema gz_private;
revoke all on schema gz_private from public, anon, authenticated;
grant usage on schema gz_private to authenticated;

-- Identidade registrada pelo operador, após confirmação fora do app.
-- A conta mestre não é inferida de e-mail, nome, metadados ou parâmetro do cliente.
create table gz_private.master_owner (
    singleton boolean primary key default true check (singleton),
    user_id uuid not null unique references auth.users(id) on delete restrict,
    created_at timestamptz not null default now()
);
revoke all on gz_private.master_owner from public, anon, authenticated;

create table public.gz_companies (
    id uuid primary key default gen_random_uuid(),
    name text not null check (length(btrim(name)) between 1 and 120),
    segment text not null check (length(btrim(segment)) between 1 and 80),
    created_by uuid not null references auth.users(id),
    created_at timestamptz not null default now()
);
create table public.gz_memberships (
    company_id uuid not null references public.gz_companies(id),
    user_id uuid not null references auth.users(id) on delete restrict,
    role text not null check (role in ('owner','manager','sales','finance','stock','viewer')),
    created_at timestamptz not null default now(),
    primary key (company_id,user_id)
);
create unique index gz_single_company_owner on public.gz_memberships(company_id) where role='owner';
create index gz_memberships_user on public.gz_memberships(user_id,company_id);

create table public.gz_plan_versions (
    plan_id text not null check (plan_id in ('essencial','starter','gestao','business')),
    version_id text not null check (length(version_id) between 1 and 64),
    monthly_cents bigint not null check (monthly_cents between 0 and 100000000),
    annual_cents bigint not null check (annual_cents between 0 and 1200000000),
    included_users int not null check (included_users between 1 and 10000),
    storage_bytes bigint not null check (storage_bytes > 0),
    terminals int not null check (terminals between 1 and 10000),
    extra_store_cents bigint not null check (extra_store_cents between 0 and 100000000),
    created_at timestamptz not null default now(),
    primary key(plan_id,version_id)
);
create table public.gz_plan_current (
    plan_id text primary key,
    version_id text not null,
    foreign key(plan_id,version_id) references public.gz_plan_versions(plan_id,version_id)
);
insert into public.gz_plan_versions(plan_id,version_id,monthly_cents,annual_cents,included_users,storage_bytes,terminals,extra_store_cents) values
    ('essencial','v1',2490,23904,1,500000000,1,1490),
    ('starter','v1',4990,47904,3,2000000000,1,2990),
    ('gestao','v1',11990,115104,8,10000000000,3,6990),
    ('business','v1',24990,239904,20,50000000000,10,14990);
insert into public.gz_plan_current select plan_id,version_id from public.gz_plan_versions;
create table public.gz_subscriptions (
    company_id uuid primary key references public.gz_companies(id),
    plan_id text not null,
    version_id text not null,
    mode text not null default 'launch_free' check (mode in ('sandbox','launch_free','hybrid','paid')),
    status text not null default 'free' check (status in ('trialing','free','active','past_due','canceled')),
    -- A cota contratual nominal pode superar a cota real. O provisionamento
    -- de arquivos ainda está desligado até o monitor global poder garantir espaço.
    storage_granted_bytes bigint not null default 0 check(storage_granted_bytes>=0),
    active_from timestamptz not null default now(),
    expires_at timestamptz,
    foreign key(plan_id,version_id) references public.gz_plan_versions(plan_id,version_id),
    check(expires_at is null or expires_at>active_from)
);

create table public.gz_products (
    company_id uuid not null references public.gz_companies(id),
    id uuid not null default gen_random_uuid(),
    code text not null check(length(btrim(code)) between 1 and 80),
    name text not null check(length(btrim(name)) between 1 and 150),
    price_cents bigint not null check(price_cents between 1 and 1000000000),
    cost_cents bigint not null check(cost_cents between 0 and 1000000000),
    kind text not null check(kind in ('product','service')),
    stock bigint not null default 0 check(stock>=0),
    active boolean not null default true,
    created_at timestamptz not null default now(),
    primary key(company_id,id),
    unique(company_id,code),
    check(kind='product' or stock=0)
);
create table public.gz_sales (
    company_id uuid not null references public.gz_companies(id),
    id uuid not null default gen_random_uuid(),
    request_id uuid not null,
    request_fingerprint bytea not null check(octet_length(request_fingerprint)=32),
    created_by uuid not null references auth.users(id),
    created_at timestamptz not null default now(),
    total_cents bigint not null check (total_cents>0),
    cost_cents bigint not null check (cost_cents>=0),
    buyer_label text check (length(buyer_label)<=150),
    primary key(company_id,id),
    unique(company_id,request_id)
);
create index gz_sales_recent on public.gz_sales(company_id,created_at desc);
create table public.gz_sale_items (
    company_id uuid not null,
    sale_id uuid not null,
    product_id uuid not null,
    product_name text not null,
    quantity int not null check (quantity between 1 and 9999),
    unit_price_cents bigint not null check(unit_price_cents>0),
    unit_cost_cents bigint not null check(unit_cost_cents>=0),
    primary key(company_id,sale_id,product_id),
    foreign key(company_id,sale_id) references public.gz_sales(company_id,id),
    foreign key(company_id,product_id) references public.gz_products(company_id,id)
);
create table public.gz_stock_movements (
    company_id uuid not null,
    id uuid not null default gen_random_uuid(),
    sale_id uuid,
    product_id uuid not null,
    movement text not null check(movement in ('adjustment','sale')),
    quantity_delta bigint not null check(quantity_delta<>0),
    created_by uuid not null references auth.users(id),
    created_at timestamptz not null default now(),
    primary key(company_id,id),
    unique(company_id,sale_id,product_id),
    foreign key(company_id,sale_id) references public.gz_sales(company_id,id),
    foreign key(company_id,product_id) references public.gz_products(company_id,id),
    check ((movement='sale' and sale_id is not null and quantity_delta<0) or
           (movement='adjustment' and sale_id is null))
);
create index gz_stock_recent on public.gz_stock_movements(company_id,created_at desc);
-- Uma linha por forma de pagamento, sem coletar dados de cartão.
-- Dinheiro/Pix registrados localmente são liquidados; cartão e fiado
-- permanecem a receber até a conciliação (fase posterior).
create table public.gz_ledger (
    company_id uuid not null,
    id uuid not null default gen_random_uuid(),
    sale_id uuid not null,
    method text not null check(method in ('pix','card','cash','credit')),
    amount_cents bigint not null check(amount_cents>0),
    status text not null check(status in ('received','receivable')),
    due_on date,
    created_at timestamptz not null default now(),
    primary key(company_id,id),
    unique(company_id,sale_id,method),
    foreign key(company_id,sale_id) references public.gz_sales(company_id,id),
    check(method<>'credit' or (status='receivable' and due_on is not null))
);
create index gz_ledger_recent on public.gz_ledger(company_id,status,created_at desc);
create table public.gz_audit (
    id bigint generated always as identity primary key,
    company_id uuid references public.gz_companies(id),
    actor_id uuid not null references auth.users(id),
    action text not null,
    -- Guarda metadados mínimos, e não o conteúdo original de formulários.
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);
create index gz_audit_company_recent on public.gz_audit(company_id,created_at desc);

-- Helpers de RLS sem recursão nas tabelas de associação.
-- Apenas o proprietário do objeto (role de migração) pode definir a lógica de acesso.
create function gz_private.role_in(p_company uuid) returns text
language sql stable security definer set search_path = ''
as $$ select m.role from public.gz_memberships m where m.company_id=p_company and m.user_id=(select auth.uid()) $$;
create function gz_private.is_master() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select auth.jwt()->>'aal')='aal2',false) and exists
    (select 1 from gz_private.master_owner m where m.user_id=(select auth.uid())) $$;
revoke all on function gz_private.role_in(uuid),gz_private.is_master() from public, anon, authenticated;
grant execute on function gz_private.role_in(uuid),gz_private.is_master() to authenticated;

alter table public.gz_companies enable row level security;
alter table public.gz_memberships enable row level security;
alter table public.gz_plan_versions enable row level security;
alter table public.gz_plan_current enable row level security;
alter table public.gz_subscriptions enable row level security;
alter table public.gz_products enable row level security;
alter table public.gz_sales enable row level security;
alter table public.gz_sale_items enable row level security;
alter table public.gz_stock_movements enable row level security;
alter table public.gz_ledger enable row level security;
alter table public.gz_audit enable row level security;

create policy gz_company_read on public.gz_companies for select to authenticated
    using (gz_private.role_in(id) is not null);
create policy gz_membership_read on public.gz_memberships for select to authenticated
    using (user_id=(select auth.uid()) or gz_private.role_in(company_id) in ('owner','manager'));
-- Histórico de preços não contém dados de cliente, e contratos têm FK imutável.
create policy gz_plan_public on public.gz_plan_versions for select to anon,authenticated using (true);
create policy gz_plan_current_public on public.gz_plan_current for select to anon,authenticated using (true);
create policy gz_subscription_read on public.gz_subscriptions for select to authenticated
    using (gz_private.role_in(company_id) in ('owner','manager'));
create policy gz_product_read on public.gz_products for select to authenticated
    using (gz_private.role_in(company_id) in ('owner','manager','stock','sales','finance','viewer'));
create policy gz_sale_read on public.gz_sales for select to authenticated
    using (gz_private.role_in(company_id) in ('owner','manager','finance','sales'));
create policy gz_sale_item_read on public.gz_sale_items for select to authenticated
    using (gz_private.role_in(company_id) in ('owner','manager','finance','sales'));
create policy gz_stock_read on public.gz_stock_movements for select to authenticated
    using (gz_private.role_in(company_id) in ('owner','manager','stock'));
create policy gz_ledger_read on public.gz_ledger for select to authenticated
    using (gz_private.role_in(company_id) in ('owner','manager','finance'));
create policy gz_audit_read on public.gz_audit for select to authenticated
    using ((company_id is null and (select gz_private.is_master())) or
        (company_id is not null and gz_private.role_in(company_id)='owner'));

-- Revogar grants automáticos do PostgREST/Supabase. Escrita exclusivamente por RPC.
revoke all on public.gz_companies,public.gz_memberships,public.gz_plan_versions,public.gz_plan_current,
    public.gz_subscriptions,public.gz_products,public.gz_sales,public.gz_sale_items,
    public.gz_stock_movements,public.gz_ledger,public.gz_audit from public,anon,authenticated;
grant select on public.gz_plan_versions,public.gz_plan_current to anon,authenticated;
grant select on public.gz_companies,public.gz_memberships,public.gz_subscriptions,public.gz_products,
    public.gz_sales,public.gz_sale_items,public.gz_stock_movements,public.gz_ledger,public.gz_audit to authenticated;
revoke all on sequence public.gz_audit_id_seq from public,anon,authenticated;

create function public.gz_create_company(p_name text,p_segment text,p_plan text default 'essencial') returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid:=auth.uid(); v_id uuid; v_version text;
begin
    if v_uid is null then raise exception 'Autenticação obrigatória' using errcode='42501'; end if;
    -- Serialize cadastros da mesma conta (retentativa não multiplica a empresa).
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text,0));
    if exists(select 1 from public.gz_companies where created_by=v_uid) then
        raise exception 'Empresa própria já cadastrada';
    end if;
    select version_id into strict v_version from public.gz_plan_current where plan_id=p_plan;
    insert into public.gz_companies(name,segment,created_by)
        values(btrim(p_name),btrim(p_segment),v_uid) returning id into v_id;
    insert into public.gz_memberships(company_id,user_id,role) values(v_id,v_uid,'owner');
    insert into public.gz_subscriptions(company_id,plan_id,version_id) values(v_id,p_plan,v_version);
    insert into public.gz_audit(company_id,actor_id,action) values(v_id,v_uid,'company.created');
    return v_id;
end $$;

-- Este RPC só modifica membros já existentes. Novos convidados exigem
-- uma futura aceitação vinculada à identidade verificada e à cota.
-- Apenas o dono com MFA altera ou revoga papéis.
-- O papel owner não pode ser transferido por este caminho.
create function public.gz_manage_member(p_company uuid,p_user uuid,p_role text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_role text;
begin
    if gz_private.role_in(p_company) is distinct from 'owner' or auth.jwt()->>'aal' is distinct from 'aal2' then
        raise exception 'Acesso negado' using errcode='42501';
    end if;
    perform 1 from public.gz_companies where id=p_company for update;
    if gz_private.role_in(p_company) is distinct from 'owner' then raise exception 'Acesso negado' using errcode='42501'; end if;
    select role into v_role from public.gz_memberships where company_id=p_company and user_id=p_user;
    if v_role='owner' or p_role='owner' then raise exception 'Titular protegido' using errcode='42501'; end if;
    if p_role is null then
        delete from public.gz_memberships where company_id=p_company and user_id=p_user;
    else
        if v_role is null then raise exception 'Use o fluxo de convite verificado (ainda não habilitado)'; end if;
        update public.gz_memberships set role=p_role where company_id=p_company and user_id=p_user;
    end if;
    insert into public.gz_audit(company_id,actor_id,action,metadata)
        values(p_company,auth.uid(),'membership.changed',jsonb_build_object('user_id',p_user,'role',p_role));
end $$;

create function public.gz_publish_plan(
    p_plan text,p_version text,p_monthly bigint,p_annual bigint,p_users int,
    p_storage bigint,p_terminals int,p_store bigint
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
    if not gz_private.is_master() then raise exception 'Acesso negado' using errcode='42501'; end if;
    -- Nova versão para novas contratações. Não atualiza contratos existentes.
    insert into public.gz_plan_versions(plan_id,version_id,monthly_cents,annual_cents,included_users,storage_bytes,terminals,extra_store_cents)
        values(p_plan,p_version,p_monthly,p_annual,p_users,p_storage,p_terminals,p_store);
    update public.gz_plan_current set version_id=p_version where plan_id=p_plan;
    insert into public.gz_audit(actor_id,action,metadata)
        values(auth.uid(),'plan.published',jsonb_build_object('plan',p_plan,'version',p_version));
end $$;

-- Somente perfil autorizado, com estoque e custo decididos no servidor.
create function public.gz_create_product(p_company uuid,p_code text,p_name text,p_price bigint,p_cost bigint,p_kind text,p_stock bigint default 0)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
    if coalesce(gz_private.role_in(p_company),'') not in ('owner','manager','stock') then
        raise exception 'Acesso negado' using errcode='42501';
    end if;
    perform 1 from public.gz_companies where id=p_company for update;
    if coalesce(gz_private.role_in(p_company),'') not in ('owner','manager','stock') then
        raise exception 'Acesso negado' using errcode='42501';
    end if;
    insert into public.gz_products(company_id,code,name,price_cents,cost_cents,kind,stock)
        values(p_company,upper(btrim(p_code)),btrim(p_name),p_price,p_cost,p_kind,p_stock) returning id into v_id;
    if p_stock>0 then
        insert into public.gz_stock_movements(company_id,product_id,movement,quantity_delta,created_by)
            values(p_company,v_id,'adjustment',p_stock,auth.uid());
    end if;
    insert into public.gz_audit(company_id,actor_id,action,metadata)
        values(p_company,auth.uid(),'product.created',jsonb_build_object('product_id',v_id));
    return v_id;
end $$;

-- RPC única: validação + redução de estoque + venda + lançamentos + auditoria,
-- integralmente na mesma transação. Chave de retentativa obrigatória.
-- p_items: [{"product_id":"uuid","quantity":2}]
-- p_payments: [{"method":"cash","amount_cents":1000}]
create function public.gz_record_sale(
    p_company uuid,p_request uuid,p_items jsonb,p_payments jsonb,
    p_buyer text default null,p_due date default null
) returns table(sale_id uuid,total_cents bigint,replayed boolean)
language plpgsql security definer set search_path = ''
as $$
declare
    v_uid uuid:=auth.uid(); v_id uuid; v_old_id uuid; v_old_total bigint; v_old_fingerprint bytea;
    v_request bytea; v_product public.gz_products%rowtype; v_pid uuid; v_q int;
    v_total bigint:=0; v_cost bigint:=0; v_paid bigint:=0; v_payment bigint; v_method text;
    v_has_credit boolean:=false; v_item jsonb; v_line jsonb;
    v_products uuid[]:='{}'; v_methods text[]:='{}'; v_role text;
begin
    v_role:=gz_private.role_in(p_company);
    if coalesce(v_role,'') not in ('owner','manager','sales') then
        raise exception 'Acesso negado' using errcode='42501';
    end if;
    if p_request is null or p_items is null or p_payments is null or
       jsonb_typeof(p_items)<>'array' or jsonb_typeof(p_payments)<>'array' or
       jsonb_array_length(p_items) not between 1 and 100 or jsonb_array_length(p_payments) not between 1 and 4 or
       length(p_items::text)>30000 or length(p_payments::text)>5000 or length(p_buyer)>150 then
        raise exception 'Formato da venda inválido';
    end if;
    -- Mesmo lock de todas as mutações de estoque. Sem duplicação de efeitos
    -- quando duas conexões enviam simultaneamente a mesma chave de operação.
    perform 1 from public.gz_companies where id=p_company for update;
    if coalesce(gz_private.role_in(p_company),'') not in ('owner','manager','sales') then
        raise exception 'Acesso negado' using errcode='42501';
    end if;
    v_request:=sha256(convert_to(jsonb_build_object('items',p_items,'payments',p_payments,'buyer',p_buyer,'due',p_due)::text,'UTF8'));
    select s.id,s.total_cents,s.request_fingerprint into v_old_id,v_old_total,v_old_fingerprint
        from public.gz_sales s where s.company_id=p_company and s.request_id=p_request;
    if found then
        if v_old_fingerprint<>v_request then raise exception 'Chave já utilizada para outra venda'; end if;
        return query select v_old_id,v_old_total,true;
        return;
    end if;
    if not exists (select 1 from public.gz_subscriptions s where s.company_id=p_company
                    and s.status in ('active','free','trialing') and (s.expires_at is null or s.expires_at>now())) then
        raise exception 'Assinatura inativa';
    end if;

    for v_item in select value from jsonb_array_elements(p_items) loop
        if jsonb_typeof(v_item)<>'object' or v_item->>'product_id' is null or
           jsonb_typeof(v_item->'quantity') is distinct from 'number' or
           (v_item->>'quantity') !~ '^[1-9][0-9]{0,3}$' then raise exception 'Item inválido'; end if;
        v_pid:=(v_item->>'product_id')::uuid; v_q:=(v_item->>'quantity')::int;
        if v_pid=any(v_products) then raise exception 'Produto repetido'; end if;
        v_products:=array_append(v_products,v_pid);
        select p.* into v_product from public.gz_products p where p.company_id=p_company and p.id=v_pid and p.active for update;
        if not found then raise exception 'Produto indisponível'; end if;
        if v_product.kind='product' and v_product.stock<v_q then raise exception 'Estoque insuficiente'; end if;
        v_total:=v_total+v_q*v_product.price_cents;
        v_cost:=v_cost+v_q*v_product.cost_cents;
    end loop;
    for v_line in select value from jsonb_array_elements(p_payments) loop
        if jsonb_typeof(v_line)<>'object' or jsonb_typeof(v_line->'amount_cents') is distinct from 'number' or
           (v_line->>'amount_cents') !~ '^[1-9][0-9]{0,15}$' then raise exception 'Pagamento inválido'; end if;
        v_method:=v_line->>'method'; v_payment:=(v_line->>'amount_cents')::bigint;
        if v_method is null or v_method not in ('pix','card','cash','credit') or v_method=any(v_methods) then
            raise exception 'Forma inválida ou repetida';
        end if;
        v_methods:=array_append(v_methods,v_method);
        v_paid:=v_paid+v_payment;
        if v_method='credit' then v_has_credit:=true; end if;
    end loop;
    if v_total<>v_paid then raise exception 'Os pagamentos não correspondem ao valor da venda'; end if;
    if v_has_credit and (coalesce(length(btrim(p_buyer)),0)=0 or p_due is null or p_due<current_date) then
        raise exception 'Venda a prazo exige identificação e vencimento';
    end if;
    insert into public.gz_sales(company_id,request_id,request_fingerprint,created_by,total_cents,cost_cents,buyer_label)
        values(p_company,p_request,v_request,v_uid,v_total,v_cost,p_buyer) returning id into v_id;
    for v_item in select value from jsonb_array_elements(p_items) loop
        v_pid:=(v_item->>'product_id')::uuid; v_q:=(v_item->>'quantity')::int;
        select p.* into strict v_product from public.gz_products p where p.company_id=p_company and p.id=v_pid;
        insert into public.gz_sale_items(company_id,sale_id,product_id,product_name,quantity,unit_price_cents,unit_cost_cents)
            values(p_company,v_id,v_pid,v_product.name,v_q,v_product.price_cents,v_product.cost_cents);
        if v_product.kind='product' then
            update public.gz_products set stock=stock-v_q where company_id=p_company and id=v_pid;
            insert into public.gz_stock_movements(company_id,sale_id,product_id,movement,quantity_delta,created_by)
                values(p_company,v_id,v_pid,'sale',-v_q,v_uid);
        end if;
    end loop;
    for v_line in select value from jsonb_array_elements(p_payments) loop
        v_method:=v_line->>'method'; v_payment:=(v_line->>'amount_cents')::bigint;
        insert into public.gz_ledger(company_id,sale_id,method,amount_cents,status,due_on)
            values(p_company,v_id,v_method,v_payment,case when v_method in ('cash','pix') then 'received' else 'receivable' end,
                   case when v_method='credit' then p_due else null end);
    end loop;
    insert into public.gz_audit(company_id,actor_id,action,metadata)
        values(p_company,v_uid,'sale.created',jsonb_build_object('sale_id',v_id));
    return query select v_id,v_total,false;
end $$;

revoke all on function public.gz_create_company(text,text,text),
    public.gz_manage_member(uuid,uuid,text),
    public.gz_publish_plan(text,text,bigint,bigint,int,bigint,int,bigint),
    public.gz_create_product(uuid,text,text,bigint,bigint,text,bigint),
    public.gz_record_sale(uuid,uuid,jsonb,jsonb,text,date) from public,anon,authenticated;
grant execute on function public.gz_create_company(text,text,text),
    public.gz_manage_member(uuid,uuid,text),
    public.gz_publish_plan(text,text,bigint,bigint,int,bigint,int,bigint),
    public.gz_create_product(uuid,text,text,bigint,bigint,text,bigint),
    public.gz_record_sale(uuid,uuid,jsonb,jsonb,text,date) to authenticated;
commit;
