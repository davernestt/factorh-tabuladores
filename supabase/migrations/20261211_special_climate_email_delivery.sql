create table if not exists public.special_climate_email_schedules (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null unique references public.special_climate_campaigns(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','scheduled','cancelled','completed')),
  scheduled_at timestamptz,
  timezone text not null default 'America/Mexico_City',
  expected_recipients integer not null default 0 check (expected_recipients between 0 and 1000),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz
);

create table if not exists public.special_climate_email_jobs (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid references public.special_climate_email_schedules(id) on delete set null,
  campaign_id uuid not null references public.special_climate_campaigns(id) on delete cascade,
  invite_id uuid not null references public.special_climate_invites(id) on delete cascade,
  kind text not null check (kind in ('test','invitation','reminder')),
  status text not null default 'queued' check (status in ('queued','sending','scheduled','accepted','delivered','bounced','failed','cancelled')),
  recipient_override_email text,
  provider_message_id text,
  idempotency_key text not null unique,
  scheduled_at timestamptz,
  accepted_at timestamptz,
  delivered_at timestamptz,
  bounced_at timestamptz,
  last_event text,
  attempts integer not null default 0 check (attempts >= 0),
  last_error text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint special_climate_email_test_recipient_check check (
    (kind = 'test' and recipient_override_email = 'david@factorh.com.mx')
    or (kind <> 'test' and recipient_override_email is null)
  )
);

create unique index if not exists special_climate_one_invitation_job_per_invite
  on public.special_climate_email_jobs(invite_id) where kind = 'invitation';
create unique index if not exists special_climate_provider_message_unique
  on public.special_climate_email_jobs(provider_message_id) where provider_message_id is not null;
create index if not exists special_climate_email_jobs_due_idx
  on public.special_climate_email_jobs(campaign_id, status, scheduled_at);

create table if not exists public.special_climate_email_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique,
  job_id uuid references public.special_climate_email_jobs(id) on delete set null,
  provider_message_id text,
  event_type text not null,
  occurred_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.special_climate_email_schedules enable row level security;
alter table public.special_climate_email_jobs enable row level security;
alter table public.special_climate_email_events enable row level security;
revoke all on public.special_climate_email_schedules, public.special_climate_email_jobs, public.special_climate_email_events from anon, authenticated;

create or replace function public.special_climate_schedule_email_campaign(
  p_campaign_id uuid,
  p_scheduled_at timestamptz,
  p_created_by uuid
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_schedule_id uuid;
  v_campaign_status text;
  v_real_count integer;
  v_addressed_count integer;
  v_distinct_emails integer;
  v_excluded_count integer;
begin
  if p_scheduled_at is null or p_scheduled_at <= now() or p_scheduled_at > now() + interval '30 days' then
    raise exception 'La fecha debe estar en el futuro y dentro de los próximos 30 días';
  end if;

  select status into v_campaign_status
  from public.special_climate_campaigns where id = p_campaign_id for update;
  if v_campaign_status is distinct from 'open' then
    raise exception 'La campaña debe estar abierta';
  end if;

  select count(*), count(*) filter (where r.invite_id is not null and r.email is not null),
         count(distinct lower(r.email)),
         count(*) filter (where lower(btrim(r.full_name)) in ('alberto martínez rubio','brenda judith montes cabrera'))
    into v_real_count, v_addressed_count, v_distinct_emails, v_excluded_count
  from public.special_climate_invites i
  left join public.special_climate_recipients r on r.invite_id = i.id
  where i.campaign_id = p_campaign_id and i.is_test = false and i.status <> 'revoked';

  if v_real_count <> 64 or v_addressed_count <> 64 or v_distinct_emails <> 64 or v_excluded_count <> 0 then
    raise exception 'La verificación de destinatarios autorizados no coincide con 64';
  end if;

  insert into public.special_climate_email_schedules(campaign_id,status,scheduled_at,expected_recipients,created_by,updated_at,cancelled_at)
  values (p_campaign_id,'scheduled',p_scheduled_at,64,p_created_by,now(),null)
  on conflict (campaign_id) do update set
    status = 'scheduled', scheduled_at = excluded.scheduled_at,
    expected_recipients = 64, updated_at = now(), cancelled_at = null
  where public.special_climate_email_schedules.status in ('draft','scheduled','cancelled')
  returning id into v_schedule_id;

  if v_schedule_id is null then
    raise exception 'La programación ya fue completada y no puede reabrirse';
  end if;

  insert into public.special_climate_email_jobs(schedule_id,campaign_id,invite_id,kind,status,idempotency_key,scheduled_at,created_by)
  select v_schedule_id, p_campaign_id, i.id, 'invitation', 'queued',
         'arrendamas-invitation-' || i.id::text, p_scheduled_at, p_created_by
  from public.special_climate_invites i
  join public.special_climate_recipients r on r.invite_id = i.id
  where i.campaign_id = p_campaign_id and i.is_test = false and i.status = 'pending'
  on conflict (invite_id) where kind = 'invitation' do update set
    schedule_id = excluded.schedule_id,
    scheduled_at = excluded.scheduled_at,
    updated_at = now()
  where public.special_climate_email_jobs.status in ('queued','failed','scheduled')
    and public.special_climate_email_jobs.provider_message_id is null;

  return v_schedule_id;
end;
$$;

revoke all on function public.special_climate_schedule_email_campaign(uuid,timestamptz,uuid) from public, anon, authenticated;
grant execute on function public.special_climate_schedule_email_campaign(uuid,timestamptz,uuid) to service_role;
