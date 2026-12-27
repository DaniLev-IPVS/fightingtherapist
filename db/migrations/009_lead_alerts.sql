-- New-lead alerts: the phones and computers that asked for a notification, one row per device.
create table if not exists push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references admin_users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- The emails and phone numbers told about each new lead, edited at /admin/alerts. Phones are stored as +15145550100.
create table if not exists alert_contacts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('email', 'sms')),
  address text not null,
  created_at timestamptz not null default now(),
  unique (kind, address)
);
-- Zack's own email and number were added straight to the live list, to keep them out of the code.

-- A place to tag links shared in comments, next to the bio, DM and ad ones.
insert into traffic_categories (name, slug, source, medium) values
  ('Instagram comments', 'instagram-comments', 'instagram', 'comment')
on conflict (slug) do nothing;
