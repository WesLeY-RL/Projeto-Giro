-- Aplicar após 001_core.sql. Os pedidos não executam exclusões ou exportações
-- automaticamente. A análise de identidade e do escopo cabe ao atendimento.
begin;
create table public.gz_consent_events (
    id bigint generated always as identity primary key,
    company_id uuid not null references public.gz_companies(id),
    user_id uuid not null references auth.users(id),
    purpose text not null check (purpose in ('analytics','marketing')),
    document_version text not null check (document_version ~ '^[a-zA-Z0-9._-]{1,40}$'),
    granted boolean not null,
    created_at timestamptz not null default clock_timestamp()
);
create index gz_consent_latest on public.gz_consent_events(company_id,user_id,purpose,id desc);
create table public.gz_requests (
    id uuid primary key default gen_random_uuid(),
    company_id uuid not null references public.gz_companies(id),
    user_id uuid not null references auth.users(id),
    kind text not null check (kind in ('access','correction','export','deletion','anonymization',
        'blocking','objection','portability','support')),
    message text not null check (length(btrim(message)) between 1 and 2000),
    status text not null default 'open' check (status in ('open','review','resolved','declined')),
    response text check (length(btrim(response)) between 1 and 2000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check(status in ('open','review') or response is not null)
);
create index gz_requests_personal on public.gz_requests(company_id,user_id,created_at desc);
create index gz_requests_queue on public.gz_requests(status,created_at);
alter table public.gz_consent_events enable row level security;
alter table public.gz_requests enable row level security;
create policy gz_own_consents on public.gz_consent_events for select to authenticated
    using(user_id=(select auth.uid()) and gz_private.role_in(company_id) is not null);
create policy gz_own_requests on public.gz_requests for select to authenticated
    using(user_id=(select auth.uid()) and gz_private.role_in(company_id) is not null);
revoke all on public.gz_consent_events,public.gz_requests from public,anon,authenticated;
revoke all on sequence public.gz_consent_events_id_seq from public,anon,authenticated;
grant select on public.gz_consent_events,public.gz_requests to authenticated;

-- Sem registro, não há opt-in. Revogações permanecem no histórico.
create function public.gz_set_consent(p_company uuid,p_purpose text,p_version text,p_granted boolean)
returns bigint language plpgsql security definer set search_path='' as $$
declare v_id bigint; v_user uuid:=auth.uid();
begin
    if gz_private.role_in(p_company) is null then
        raise exception 'Sem vínculo' using errcode='42501';
    end if;
    if p_version is distinct from 'v1' then raise exception 'Versão de consentimento inválida'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_company::text||v_user::text||p_purpose,0));
    select e.id into v_id from public.gz_consent_events e where e.company_id=p_company
        and e.user_id=v_user and e.purpose=p_purpose order by e.id desc limit 1;
    if exists(select 1 from public.gz_consent_events e where e.id=v_id
        and e.document_version=p_version and e.granted=p_granted) then return v_id; end if;
    insert into public.gz_consent_events(company_id,user_id,purpose,document_version,granted)
        values(p_company,v_user,p_purpose,p_version,p_granted) returning id into v_id;
    insert into public.gz_audit(actor_id,action,metadata)
        values(v_user,'consent.recorded',jsonb_build_object('event_id',v_id));
    return v_id;
end $$;

create function public.gz_open_request(p_company uuid,p_kind text,p_message text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
    if gz_private.role_in(p_company) is null then
        raise exception 'Sem vínculo' using errcode='42501';
    end if;
    insert into public.gz_requests(company_id,user_id,kind,message)
        values(p_company,auth.uid(),p_kind,btrim(p_message)) returning id into v_id;
    insert into public.gz_audit(actor_id,action,metadata)
        values(auth.uid(),'request.opened',jsonb_build_object('request_id',v_id));
    return v_id;
end $$;

-- A fila não expõe o conteúdo dos pedidos. O acesso ao texto exige nova
-- autorização por chamada, finalidade e trilha de auditoria separada.
create function public.gz_request_queue(p_status text default 'open',p_offset int default 0)
returns table(request_id uuid,kind text,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
    if not gz_private.is_master() then raise exception 'Acesso negado' using errcode='42501'; end if;
    insert into public.gz_audit(actor_id,action) values(auth.uid(),'request.queue');
    return query select r.id,r.kind,r.created_at from public.gz_requests r
        where r.status=p_status order by r.created_at,r.id limit 50 offset greatest(0,p_offset);
end $$;

create function public.gz_review_request(p_id uuid,p_reason text,p_status text default null,p_response text default null)
returns public.gz_requests language plpgsql security definer set search_path='' as $$
declare r public.gz_requests;
begin
    if not gz_private.is_master() then raise exception 'Acesso negado' using errcode='42501'; end if;
    if p_reason is null or length(btrim(p_reason)) not between 8 and 160 then
        raise exception 'Justifique o atendimento sem incluir dados pessoais';
    end if;
    select * into strict r from public.gz_requests where id=p_id for update;
    if p_status is not null then
        if r.status in ('resolved','declined') or p_status not in ('review','resolved','declined') then
            raise exception 'Transição inválida';
        end if;
        update public.gz_requests set status=p_status,response=btrim(p_response),updated_at=clock_timestamp()
            where id=p_id returning * into r;
    end if;
    insert into public.gz_audit(actor_id,action,metadata)
        values(auth.uid(),case when p_status is null then 'request.read' else 'request.updated' end,
            jsonb_build_object('request_id',p_id,'status',r.status,'reason',btrim(p_reason)));
    return r;
end $$;
revoke all on function public.gz_set_consent(uuid,text,text,boolean),public.gz_open_request(uuid,text,text),
    public.gz_request_queue(text,int),public.gz_review_request(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.gz_set_consent(uuid,text,text,boolean),public.gz_open_request(uuid,text,text),
    public.gz_request_queue(text,int),public.gz_review_request(uuid,text,text,text) to authenticated;
commit;
