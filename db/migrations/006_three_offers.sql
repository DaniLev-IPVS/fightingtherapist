-- The three offers Zack sells now: Back to Action, Fighter Performance, Strength & Transformation.
-- 1:1 coaching and the group program are kept but switched off. Links (slugs) stay the same.
update products set title = 'Back to Action', status = 'published', sort_order = 1, updated_at = now() where slug = 'rehab';
update products set title = 'Fighter Performance', status = 'published', sort_order = 2, updated_at = now() where slug = 'fight-camp';
update products set title = 'Strength & Transformation', status = 'published', sort_order = 3, updated_at = now(),
  summary = 'A training and nutrition plan built around your body, your schedule and how you already eat.',
  price_note = 'Monthly coaching',
  sales_page = sales_page || jsonb_build_object(
    'callout', 'For people who want to lose weight, get stronger and keep the result this time',
    'included', E'Personalized workout program\nNutrition plan built around how you already eat\nRecipes and meal structure\nCoaching by text and email\nBi-weekly meetings for training and recipes',
    'steps', E'Tell Zack your goal: Share where you are now, how you train and eat, and what''s worked or failed before. He replies within 24 hours.\nGet your plan: Zack builds your workouts, nutrition plan and meal structure around your life.\nCheck in and adjust: Regular check-ins keep the plan working as your body changes.',
    'outcomes', E'Like what you see in the mirror: Watch your body change and keep the result this time.\nFeel strong outside the gym too: Carrying, climbing stairs, playing sports: everyday things get easier.\nFeel in control around food: Holidays, work dinners and birthdays stop being a threat to your progress.\nNever start over again: This is the last time you have to lose this weight.',
    'closeTitle', 'Start your transformation')
  where slug = 'nutrition';
update products set status = 'draft', sort_order = 4, updated_at = now() where slug = 'training';
update products set status = 'draft', sort_order = 5, updated_at = now() where slug = 'group';
