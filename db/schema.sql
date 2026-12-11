-- Sloosh Creators (prototype) schema. Safe to re-run.
create extension if not exists pgcrypto;

create table if not exists creators (
  id serial primary key,
  email text unique,
  password_hash text,
  name text,
  handle text unique,
  avatar_url text,
  niche text,
  referral_code text not null unique,
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists guests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  referred_by int references creators(id),
  free_credits numeric(10,2) not null default 20,
  bought_credits numeric(10,2) not null default 0,
  flagged boolean not null default false,
  linked_creator_id int references creators(id)
);

create table if not exists images (
  id uuid primary key default gen_random_uuid(),
  mime text not null,
  b64 text not null,
  created_at timestamptz not null default now()
);

create table if not exists spaces (
  id serial primary key,
  slug text not null unique,
  creator_id int not null references creators(id),
  parent_space_id int references spaces(id),
  name text not null,
  category text not null,
  description text not null default '',
  cover_image_id uuid references images(id),
  kind text not null default 'image', -- image | video
  inputs_json jsonb not null,
  prompt_template text not null,
  shot_list jsonb not null default '[]',
  output_count int not null,
  aspect text not null default 'square', -- square | wide
  model_id text not null,
  base_credits numeric(10,2) not null,
  fee_pct numeric(5,4) not null,
  similarity_score numeric(5,4) not null default 0,
  similarity_band text not null default 'original',
  original_space_id int references spaces(id),
  monetised boolean not null default true,
  published_at timestamptz not null default now()
);

create table if not exists runs (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  space_id int not null references spaces(id),
  guest_id uuid not null references guests(id),
  is_creator_run boolean not null,
  credits_base numeric(10,2) not null,
  credits_fee numeric(10,2) not null,
  credit_type text not null, -- free | bought
  model_cost_usd numeric(12,6) not null,
  revenue_usd numeric(12,6) not null,
  sloosh_margin_usd numeric(12,6) not null,
  creator_earning_usd numeric(12,6) not null,
  lineage_earning_usd numeric(12,6) not null default 0,
  lineage_creator_id int references creators(id),
  waived_fee_cut_usd numeric(12,6) not null default 0,
  qualified boolean not null,
  not_qualified_reason text,
  referred_bonus boolean not null default false,
  status text not null default 'succeeded',
  output_image_id uuid references images(id),
  frame_index int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists runs_space_idx on runs(space_id, created_at);
create index if not exists runs_guest_idx on runs(guest_id, created_at);
create index if not exists runs_created_idx on runs(created_at desc);

create table if not exists topups (
  id serial primary key,
  guest_id uuid not null references guests(id),
  credits numeric(10,2) not null,
  created_at timestamptz not null default now()
);

create table if not exists ratings (
  id serial primary key,
  space_id int not null references spaces(id),
  guest_id uuid not null references guests(id),
  batch_id uuid not null,
  up boolean not null,
  created_at timestamptz not null default now(),
  unique (guest_id, batch_id)
);

create table if not exists payouts (
  id serial primary key,
  creator_id int not null references creators(id),
  amount_usd numeric(12,6) not null,
  created_at timestamptz not null default now()
);

create table if not exists appeals (
  id serial primary key,
  space_id int not null references spaces(id),
  creator_id int not null references creators(id),
  reason text not null,
  status text not null default 'under_review',
  created_at timestamptz not null default now()
);

create table if not exists attempts (
  id serial primary key,
  guest_id uuid not null references guests(id),
  created_at timestamptz not null default now()
);
create index if not exists attempts_guest_idx on attempts(guest_id, created_at);

-- A run's prepared prompts. The browser then asks for one image at a time.
create table if not exists batches (
  id uuid primary key default gen_random_uuid(),
  space_id int not null references spaces(id) on delete cascade,
  guest_id uuid not null references guests(id) on delete cascade,
  prompts jsonb not null,
  seed int not null,
  created_at timestamptz not null default now()
);
create unique index if not exists runs_batch_frame on runs(batch_id, frame_index);

-- No-password creator (11 Dec 2026): older databases made these required.
alter table creators alter column email drop not null;
alter table creators alter column password_hash drop not null;
