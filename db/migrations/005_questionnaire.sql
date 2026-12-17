-- Landing page questionnaire. An ordered list of {id, question, answer}: the question text is kept
-- with each answer, so old submissions still read correctly after the questions change.
alter table leads add column if not exists answers jsonb not null default '[]'::jsonb;
