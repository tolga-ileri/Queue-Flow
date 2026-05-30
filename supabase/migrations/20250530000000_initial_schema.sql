-- QueueFlow initial schema
-- Multi-tenant SaaS with organization-scoped RLS

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.organization_role as enum ('owner', 'admin', 'operator', 'viewer');
create type public.queue_status as enum ('draft', 'active', 'paused', 'closed');
create type public.queue_entry_status as enum ('waiting', 'called', 'serving', 'completed', 'no_show', 'cancelled');
create type public.subscription_tier as enum ('free', 'pro', 'enterprise');

-- ---------------------------------------------------------------------------
-- Organizations (tenants)
-- ---------------------------------------------------------------------------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  subscription_tier public.subscription_tier not null default 'free',
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index organizations_slug_idx on public.organizations (slug);

-- ---------------------------------------------------------------------------
-- Organization members
-- ---------------------------------------------------------------------------

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.organization_role not null default 'operator',
  invited_by uuid references auth.users (id) on delete set null,
  joined_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index organization_members_user_id_idx on public.organization_members (user_id);
create index organization_members_org_id_idx on public.organization_members (organization_id);

-- ---------------------------------------------------------------------------
-- Queues
-- ---------------------------------------------------------------------------

create table public.queues (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  status public.queue_status not null default 'draft',
  max_capacity integer,
  avg_service_minutes integer not null default 5,
  settings jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, slug)
);

create index queues_organization_id_idx on public.queues (organization_id);
create index queues_status_idx on public.queues (status);

-- ---------------------------------------------------------------------------
-- Queue entries (customers in line)
-- ---------------------------------------------------------------------------

create table public.queue_entries (
  id uuid primary key default gen_random_uuid(),
  queue_id uuid not null references public.queues (id) on delete cascade,
  position integer not null,
  status public.queue_entry_status not null default 'waiting',
  display_name text not null,
  guest_token uuid not null default gen_random_uuid(),
  estimated_wait_minutes integer,
  metadata jsonb not null default '{}'::jsonb,
  joined_at timestamptz not null default now(),
  called_at timestamptz,
  completed_at timestamptz,
  unique (queue_id, position),
  unique (queue_id, guest_token)
);

create index queue_entries_queue_id_idx on public.queue_entries (queue_id);
create index queue_entries_status_idx on public.queue_entries (queue_id, status);
create index queue_entries_guest_token_idx on public.queue_entries (guest_token);

-- ---------------------------------------------------------------------------
-- Queue events (audit / analytics)
-- ---------------------------------------------------------------------------

create table public.queue_events (
  id uuid primary key default gen_random_uuid(),
  queue_id uuid not null references public.queues (id) on delete cascade,
  entry_id uuid references public.queue_entries (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index queue_events_queue_id_idx on public.queue_events (queue_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------

create or replace function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = org_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.get_org_role(org_id uuid)
returns public.organization_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.organization_members
  where organization_id = org_id
    and user_id = auth.uid()
  limit 1;
$$;

create or replace function public.can_manage_queue(queue_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.queues q
    join public.organization_members om on om.organization_id = q.organization_id
    where q.id = queue_uuid
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin', 'operator')
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

create trigger queues_updated_at
  before update on public.queues
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.queues enable row level security;
alter table public.queue_entries enable row level security;
alter table public.queue_events enable row level security;

-- Organizations: members can read; owners/admins can update
create policy "org_select_member"
  on public.organizations for select
  using (public.is_org_member(id));

create policy "org_update_admin"
  on public.organizations for update
  using (public.get_org_role(id) in ('owner', 'admin'));

-- Organization members
create policy "org_members_select"
  on public.organization_members for select
  using (public.is_org_member(organization_id));

create policy "org_members_manage_admin"
  on public.organization_members for all
  using (public.get_org_role(organization_id) in ('owner', 'admin'));

-- Queues: org members read; operators+ manage
create policy "queues_select_member"
  on public.queues for select
  using (public.is_org_member(organization_id));

create policy "queues_manage_operator"
  on public.queues for all
  using (
    public.get_org_role(organization_id) in ('owner', 'admin', 'operator')
  );

-- Queue entries: public read for active queues (guest join); staff manage
create policy "entries_select_public_active"
  on public.queue_entries for select
  using (
    exists (
      select 1 from public.queues q
      where q.id = queue_id and q.status = 'active'
    )
  );

create policy "entries_manage_staff"
  on public.queue_entries for all
  using (public.can_manage_queue(queue_id));

-- Queue events: org members read; staff insert
create policy "events_select_member"
  on public.queue_events for select
  using (
    exists (
      select 1 from public.queues q
      where q.id = queue_id and public.is_org_member(q.organization_id)
    )
  );

create policy "events_insert_staff"
  on public.queue_events for insert
  with check (public.can_manage_queue(queue_id));

-- ---------------------------------------------------------------------------
-- Realtime publication
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.queue_entries;
alter publication supabase_realtime add table public.queues;
