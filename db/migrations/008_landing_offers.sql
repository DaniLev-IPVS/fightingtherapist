-- Landing pages follow the three-offer plan (Dec 17): Back to Action, Fighter Performance, Strength & Transformation.
-- The eyebrow (callout) and the price line are shared with the sales pages.
update products set updated_at = now(), price_note = 'Individual coaching program',
  sales_page = sales_page || jsonb_build_object('callout', 'For people getting back to their sport or training after an injury'),
  landing_page = landing_page || jsonb_build_object(
    'subheadline', 'Feeling better is only part of coming back. Your plan rebuilds the strength your sport needs. Tell Zack what happened and you''ll hear back within 24 hours.')
  where slug = 'rehab';
update products set updated_at = now(),
  summary = 'Strength, conditioning, nutrition and camp preparation for amateur and pro fighters.',
  sales_page = sales_page || jsonb_build_object('callout', 'For amateur and pro fighters, in camp or between fights'),
  landing_page = landing_page || jsonb_build_object(
    'headline', 'Walk into fight night strong, fit and on weight',
    'subheadline', 'Strength, conditioning, nutrition and camp preparation in one plan, from a coach who has fought. Tell Zack about your training and you''ll hear back within 24 hours.',
    'formTitle', 'Tell Zack about your training',
    'cta', 'Build my plan')
  where slug = 'fight-camp';
update products set updated_at = now(), price_note = 'Individual coaching program', image = '/images/offers/training/hero.jpg',
  sales_page = sales_page || jsonb_build_object('callout', 'For adults who want to get stronger, fitter and leaner, and keep the result'),
  landing_page = landing_page || jsonb_build_object(
    'headline', 'Get stronger and leaner on a plan that fits your week',
    'subheadline', 'Training and nutrition built around your schedule and how you already eat, adjusted as you progress. Tell Zack your goal and you''ll hear back within 24 hours.')
  where slug = 'nutrition';
