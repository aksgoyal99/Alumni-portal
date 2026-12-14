-- 0004: the fourth school is DPS Chhindwara (Madhya Pradesh); "Chandwada" was a misspelling.
-- Applied on 2026-12-14 as a data fix; alumni stay attached through school_id.
update public.schools
set slug = 'dps-chhindwara', name = 'Delhi Public School, Chhindwara', city = 'Chhindwara', state = 'Madhya Pradesh'
where slug = 'dps-chandwada';

-- Official names of the two Riverdale schools.
update public.schools set name = replace(name, 'Riverdale School,', 'Riverdale World School,') where name like 'Riverdale School,%';
