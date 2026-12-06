-- 0005_fix_year2_subjects.sql
-- Corrects Year 2 branch-specific subjects:
--   - ADLD: CSE, CSE-CY, CSE-DS
--   - FCPS (Fundamentals of Cyber Physical Systems): CSE-AIML
--   - Quantum Computing: CSE, CSE-AIML, CSE-DS
--   - Cryptography: CSE-CY

update public.subjects
set
  branches = array['CSE-AIML'],
  sort_order = 6
where id = '20000000-0000-0000-0000-000000000009';

update public.subjects
set
  name = 'Cryptography',
  branches = array['CSE-CY'],
  sort_order = 7
where id = '20000000-0000-0000-0000-000000000010';

insert into public.subjects (id, year, cycle, semester, branches, name, credits, parent_id, sort_order)
values
  ('20000000-0000-0000-0000-000000000011', 2, null, null, array['CSE', 'CSE-CY', 'CSE-DS'], 'ADLD', null, null, 6),
  ('20000000-0000-0000-0000-000000000012', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-DS'], 'Quantum Computing', null, null, 7)
on conflict (id) do update
set
  branches = excluded.branches,
  name = excluded.name,
  sort_order = excluded.sort_order;
