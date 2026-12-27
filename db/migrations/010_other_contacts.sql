-- Emails and phones a lead used before. The newest form's are in `email` and `phone`.
alter table leads add column if not exists other_emails text[] not null default '{}';
alter table leads add column if not exists other_phones text[] not null default '{}';
