begin;
create table gz_private.campaigns(
 id uuid primary key default gen_random_uuid(),
 code text unique not null check(code ~ '^[A-Z0-9_-]{6,48}$'),
 name text not null check(length(btrim(name)) between 2 and 100),
 kind text not null check(kind in ('percent','fixed','credit','gift')),
 amount integer not null check(amount between 1 and 100000000 and (kind<>'percent' or amount<=10000)),
 plan text references public.gz_plan_current(plan_id),
 cap integer not null check(cap between 1 and 100000),
 expires timestamptz not null, active boolean not null default true
);
revoke all on gz_private.campaigns from public,anon,authenticated;
create table public.gz_benefits(
 company_id uuid not null references public.gz_companies(id),
 campaign uuid not null references gz_private.campaigns(id),
 name text not null,kind text not null, amount integer not null,
 expires timestamptz not null, created_at timestamptz not null default now(),
 primary key(company_id,campaign)
);
alter table public.gz_benefits enable row level security;
revoke all on public.gz_benefits from public,anon,authenticated;
grant select on public.gz_benefits to authenticated;
create policy benefit_owner on public.gz_benefits for select to authenticated using(gz_private.role_in(company_id)='owner');
create function public.gz_campaign(p_code text,p_name text,p_kind text,p_amount integer,p_plan text,p_cap integer,p_expires timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
 if not gz_private.is_master() then raise insufficient_privilege; end if;
 if p_expires<=now() or not isfinite(p_expires) then raise exception 'Validade inválida'; end if;
 insert into gz_private.campaigns(code,name,kind,amount,plan,cap,expires)
 values(upper(btrim(p_code)),btrim(p_name),p_kind,p_amount,p_plan,p_cap,p_expires) returning id into cid;
 insert into public.gz_audit(actor_id,action,metadata) values(auth.uid(),'campaign.created',jsonb_build_object('id',cid));
 return cid;
end $$;
create function public.gz_campaigns() returns table(id uuid,code text,name text,active boolean,expires timestamptz,used bigint,cap integer)
language plpgsql security definer set search_path='' as $$
begin
 if not gz_private.is_master() then raise insufficient_privilege; end if;
 return query select c.id,c.code,c.name,c.active,c.expires,count(b.company_id),c.cap from gz_private.campaigns c
 left join public.gz_benefits b on b.campaign=c.id group by c.id order by c.expires desc limit 100;
end $$;
create function public.gz_pause_campaign(p_id uuid,p_active boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not gz_private.is_master() then raise insufficient_privilege; end if;
 update gz_private.campaigns set active=p_active where id=p_id;
 if not found then raise exception 'Campanha inválida'; end if;
 insert into public.gz_audit(actor_id,action,metadata) values(auth.uid(),'campaign.status',jsonb_build_object('id',p_id,'active',p_active));
end $$;
create function public.gz_redeem(p_company uuid,p_code text) returns uuid language plpgsql security definer set search_path='' as $$
declare c gz_private.campaigns; current_plan text;
begin
 if gz_private.role_in(p_company) is distinct from 'owner' then raise insufficient_privilege; end if;
 select s.plan_id into current_plan from public.gz_subscriptions s where s.company_id=p_company and s.status in ('free','active','trialing') and (s.expires_at is null or s.expires_at>now()) for update;
 select * into c from gz_private.campaigns where code=upper(btrim(p_code)) for update;
 if c.id is null or current_plan is null then raise exception 'Benefício indisponível'; end if;
 if exists(select 1 from public.gz_benefits where company_id=p_company and campaign=c.id) then return c.id; end if;
 if not c.active or c.expires<=clock_timestamp() or (c.plan is not null and c.plan<>current_plan)
 or (select count(*) from public.gz_benefits where campaign=c.id)>=c.cap then raise exception 'Benefício indisponível'; end if;
 insert into public.gz_benefits(company_id,campaign,name,kind,amount,expires) values(p_company,c.id,c.name,c.kind,c.amount,c.expires);
 insert into public.gz_audit(company_id,actor_id,action,metadata) values(p_company,auth.uid(),'campaign.redeemed',jsonb_build_object('id',c.id));
 return c.id;
end $$;
create index gz_campaign_usage on public.gz_benefits(campaign);
revoke all on function public.gz_campaign(text,text,text,integer,text,integer,timestamptz),public.gz_campaigns(),public.gz_pause_campaign(uuid,boolean),public.gz_redeem(uuid,text) from public,anon,authenticated;
grant execute on function public.gz_campaign(text,text,text,integer,text,integer,timestamptz),public.gz_campaigns(),public.gz_pause_campaign(uuid,boolean),public.gz_redeem(uuid,text) to authenticated;
commit;
