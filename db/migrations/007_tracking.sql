-- Tracking: the places Zack's traffic comes from, the tagged links made for each, and how often they're opened.
-- source, medium and slug become utm_source, utm_medium and utm_campaign. They never change once made, so links already shared keep counting.
create table if not exists traffic_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  source text not null,
  medium text not null,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

-- content is utm_content: the page, plus the optional note. With the category's slug it identifies one link.
create table if not exists utm_links (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references traffic_categories(id) on delete restrict,
  path text not null,
  note text,
  content text not null,
  created_by uuid references admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (category_id, content)
);

-- Visits per link and day (Toronto time). Only a count: nothing about the visitor is stored.
create table if not exists utm_link_visits (
  link_id uuid not null references utm_links(id) on delete cascade,
  day date not null,
  visits integer not null default 0,
  primary key (link_id, day)
);
create index if not exists leads_utm_idx on leads(utm_campaign, utm_content);

insert into traffic_categories (name, slug, source, medium) values
  ('Instagram bio', 'instagram-bio', 'instagram', 'bio'),
  ('Instagram DMs', 'instagram-dms', 'instagram', 'dm'),
  ('Instagram and Facebook ads', 'meta-ads', 'facebook', 'paid'),
  ('TikTok bio', 'tiktok-bio', 'tiktok', 'bio'),
  ('YouTube descriptions', 'youtube-descriptions', 'youtube', 'post')
on conflict (slug) do nothing;
