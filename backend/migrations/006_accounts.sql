begin;
create table public.gz_accounts(
 company_id uuid references public.gz_companies(id), id uuid default gen_random_uuid(),
 request_id uuid not null, created_by uuid not null references auth.users(id),
 label text not null check(length(trim(label)) between 1 and 100),
 kind text not null check(kind in ('fixed','variable','mixed','income','capital','withdraw','transfer')),
 amount bigint not null check(amount between 1 and 999999999999),
 fixed bigint not null check(fixed between 0 and amount),
 due date not null check(isfinite(due)), competence date not null check(isfinite(competence)),
 created_at timestamptz not null default now(), primary key(company_id,id), unique(company_id,request_id)
);
create table public.gz_settlements(
 company_id uuid,account_id uuid,request_id uuid,created_by uuid not null references auth.users(id),
 amount bigint not null check(amount>0), paid_on date not null check(isfinite(paid_on)),
 created_at timestamptz not null default now(),primary key(company_id,request_id),
 foreign key(company_id,account_id) references public.gz_accounts(company_id,id)
);
create index gz_due on public.gz_accounts(company_id,due);
create index gz_by_account on public.gz_settlements(company_id,account_id);
alter table public.gz_accounts enable row level security;
alter table public.gz_settlements enable row level security;
revoke all on public.gz_accounts,public.gz_settlements from public,anon,authenticated;
grant select on public.gz_accounts,public.gz_settlements to authenticated;
create policy accounts_read on public.gz_accounts for select to authenticated using(gz_private.role_in(company_id) in ('owner','manager','finance'));
create policy settlements_read on public.gz_settlements for select to authenticated using(gz_private.role_in(company_id) in ('owner','manager','finance'));
create function public.gz_add_account(p_company uuid,p_request uuid,p_label text,p_kind text,p_amount bigint,p_fixed bigint,p_due date,p_competence date)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.gz_accounts; f bigint;
begin
 if coalesce(gz_private.role_in(p_company),'') not in ('owner','manager','finance') then raise insufficient_privilege; end if;
 f:=case p_kind when 'fixed' then p_amount when 'mixed' then p_fixed else 0 end;
 if p_kind='mixed' and (f is null or f<=0 or f>=p_amount) then raise exception 'Parcela fixa inválida';end if;
 insert into public.gz_accounts(company_id,request_id,created_by,label,kind,amount,fixed,due,competence)
 values(p_company,p_request,auth.uid(),trim(p_label),p_kind,p_amount,f,p_due,p_competence)
 on conflict(company_id,request_id) do nothing returning * into a;
 if not found then
  select * into strict a from public.gz_accounts where company_id=p_company and request_id=p_request;
  if (a.created_by,a.label,a.kind,a.amount,a.fixed,a.due,a.competence) is distinct from (auth.uid(),trim(p_label),p_kind,p_amount,f,p_due,p_competence) then raise exception 'Chave já usada';end if;
 else
  insert into public.gz_audit(company_id,actor_id,action,metadata) values(p_company,auth.uid(),'account.created',jsonb_build_object('id',a.id));
 end if;
 return a.id;
end $$;
create function public.gz_settle_account(p_company uuid,p_account uuid,p_request uuid,p_amount bigint,p_day date,p_expected bigint)
returns bigint language plpgsql security definer set search_path='' as $$
declare total bigint; paid bigint; prior public.gz_settlements;
begin
 if coalesce(gz_private.role_in(p_company),'') not in ('owner','manager','finance') then raise insufficient_privilege; end if;
 select amount into strict total from public.gz_accounts where company_id=p_company and id=p_account for update;
 select coalesce(sum(amount),0) into paid from public.gz_settlements where company_id=p_company and account_id=p_account;
 select * into prior from public.gz_settlements where company_id=p_company and request_id=p_request;
 if found then
  if (prior.created_by,prior.account_id,prior.amount,prior.paid_on) is distinct from (auth.uid(),p_account,p_amount,p_day) then raise exception 'Chave já usada';end if;
  return total-paid;
 end if;
 if paid is distinct from p_expected or p_amount>total-paid or p_day>(now() at time zone 'America/Sao_Paulo')::date then raise exception 'Revise saldo e data';end if;
 insert into public.gz_settlements(company_id,account_id,request_id,created_by,amount,paid_on) values(p_company,p_account,p_request,auth.uid(),p_amount,p_day);
 insert into public.gz_audit(company_id,actor_id,action,metadata) values(p_company,auth.uid(),'account.settled',jsonb_build_object('id',p_account));
 return total-paid-p_amount;
end $$;
revoke all on function public.gz_add_account(uuid,uuid,text,text,bigint,bigint,date,date),public.gz_settle_account(uuid,uuid,uuid,bigint,date,bigint) from public,anon,authenticated;
grant execute on function public.gz_add_account(uuid,uuid,text,text,bigint,bigint,date,date),public.gz_settle_account(uuid,uuid,uuid,bigint,date,bigint) to authenticated;
commit;
