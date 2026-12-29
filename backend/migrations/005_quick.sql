begin;
-- Linhas antigas permanecem intactas. Na ausência de data manual, usar created_at.
alter table public.gz_sales add column sold_on date, add column sale_count integer not null default 1 check(sale_count between 1 and 1000000),
 add column cost_missing boolean not null default false;
create function public.gz_quick_sale(p_company uuid,p_request uuid,p_day date,p_amount bigint,p_method text,p_count integer default 1,p_cost bigint default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_hash bytea; previous public.gz_sales; sid uuid;
begin
 if coalesce(gz_private.role_in(p_company),'') not in ('owner','manager','sales') then raise insufficient_privilege; end if;
 if p_request is null or p_day is null or not isfinite(p_day) or p_day<date '1900-01-01' or p_day>(now() at time zone 'America/Sao_Paulo')::date
 or p_amount is null or p_amount not between 1 and 999999999999 or p_cost not between 0 and 999999999999
 or p_count is null or p_count not between 1 and 1000000 or p_method is null or p_method not in ('cash','pix','card') then raise exception 'Confira os dados da venda'; end if;
 perform 1 from public.gz_companies where id=p_company for update;
 if coalesce(gz_private.role_in(p_company),'') not in ('owner','manager','sales') then raise insufficient_privilege; end if;
 v_hash:=sha256(convert_to(jsonb_build_array('quick',auth.uid(),p_day,p_amount,p_method,p_count,p_cost)::text,'UTF8'));
 select * into previous from public.gz_sales where company_id=p_company and request_id=p_request;
 if found then
  if previous.request_fingerprint<>v_hash then raise exception 'Chave já utilizada';end if;
  return previous.id;
 end if;
 if not exists(select from public.gz_subscriptions where company_id=p_company and status in ('active','trialing','free') and (expires_at is null or expires_at>now())) then raise exception 'Assinatura inativa';end if;
 insert into public.gz_sales(company_id,request_id,request_fingerprint,created_by,total_cents,cost_cents,sold_on,sale_count,cost_missing)
 values(p_company,p_request,v_hash,auth.uid(),p_amount,coalesce(p_cost,0),p_day,p_count,p_cost is null) returning id into sid;
 insert into public.gz_ledger(company_id,sale_id,method,amount_cents,status)
 values(p_company,sid,p_method,p_amount,case when p_method='card' then 'receivable' else 'received' end);
 insert into public.gz_audit(company_id,actor_id,action,metadata) values(p_company,auth.uid(),'sale.quick',jsonb_build_object('sale_id',sid));
 return sid;
end $$;
revoke all on function public.gz_quick_sale(uuid,uuid,date,bigint,text,integer,bigint) from public,anon,authenticated;
grant execute on function public.gz_quick_sale(uuid,uuid,date,bigint,text,integer,bigint) to authenticated;
commit;
