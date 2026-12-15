-- Sample services and opening hours. Run after schema.sql.
-- Safe to run more than once.

insert into public.services (name, description, duration_min, price_cents, sort_order)
select * from (values
  ('Classic Cut', 'Scissor or clipper cut, styled and finished.', 30, 3000, 1),
  ('Skin Fade', 'Fade down to the skin, blended clean, lined up.', 45, 4000, 2),
  ('Cut + Beard', 'Any haircut plus a beard shape-up with hot towel.', 60, 5000, 3),
  ('Beard Trim', 'Beard shaped, lined and conditioned.', 20, 1500, 4),
  ('Kids Cut', 'For ages 12 and under.', 30, 2500, 5)
) as v(name, description, duration_min, price_cents, sort_order)
where not exists (select 1 from public.services);

-- Closed Sunday and Monday, Tue-Fri 10am-7pm, Saturday 9am-5pm.
insert into public.weekly_hours (weekday, is_open, open_time, close_time) values
  (0, false, '09:00', '17:00'),
  (1, false, '09:00', '17:00'),
  (2, true,  '10:00', '19:00'),
  (3, true,  '10:00', '19:00'),
  (4, true,  '10:00', '19:00'),
  (5, true,  '10:00', '19:00'),
  (6, true,  '09:00', '17:00')
on conflict (weekday) do nothing;
