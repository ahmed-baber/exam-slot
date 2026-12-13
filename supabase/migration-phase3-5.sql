-- Phases 3–5: assignments, slots, date sheet, requests. Additive; safe to re-run.

-- Max 6 courses per student, enforced in the database too (PDF 4.4 / §7).
create or replace function public.enforce_max_courses() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.course_assignments where student_id = new.student_id) >= 6 then
    raise exception 'A student can have at most 6 courses' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists course_assignments_max6 on public.course_assignments;
create trigger course_assignments_max6 before insert on public.course_assignments
  for each row execute function public.enforce_max_courses();

-- Atomic, save-once date sheet (PDF 5.3/5.4/5.5). Returns 'OK' or 'LOCKED'.
-- First save inserts; a later save is only allowed while edit_unlocked = true and
-- consumes the approved date-sheet-change request (one-time unlock).
create or replace function public.save_date_sheet(p_student uuid, p_slots uuid[]) returns text
language plpgsql security definer set search_path = public as $$
declare v_sheet public.date_sheets%rowtype;
begin
  select * into v_sheet from public.date_sheets where student_id = p_student for update;
  if found then
    if not v_sheet.edit_unlocked then return 'LOCKED'; end if;
    delete from public.date_sheet_selections where date_sheet_id = v_sheet.id;
    update public.date_sheets set saved_at = now(), edit_unlocked = false where id = v_sheet.id;
    update public.change_requests set consumed_at = now()
      where student_id = p_student and request_type = 'date_sheet_change' and status = 'approved' and consumed_at is null;
  else
    insert into public.date_sheets (student_id) values (p_student) returning * into v_sheet;
  end if;
  insert into public.date_sheet_selections (date_sheet_id, student_id, course_id, exam_slot_id)
    select v_sheet.id, p_student, es.course_id, es.id from public.exam_slots es where es.id = any (p_slots);
  return 'OK';
exception when unique_violation then
  return 'LOCKED';
end $$;
revoke all on function public.save_date_sheet(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.save_date_sheet(uuid, uuid[]) to service_role;

-- Slot listing with course info + how many students chose it (search/pagination, PDF 4.5/4.7).
drop view if exists public.slot_directory;
create view public.slot_directory with (security_invoker = true) as
select es.id, es.course_id, c.course_code, c.title as course_title, es.exam_date, es.start_time, es.end_time, es.created_at,
  (select count(*) from public.date_sheet_selections dss where dss.exam_slot_id = es.id)::int as selected_count
from public.exam_slots es join public.courses c on c.id = es.course_id;
revoke all on public.slot_directory from anon, authenticated;
grant select on public.slot_directory to service_role;

-- Request listing with student info (PDF 4.6).
drop view if exists public.request_directory;
create view public.request_directory with (security_invoker = true) as
select r.id, r.student_id, p.full_name, s.registration_no, r.request_type, r.reason, r.status, r.admin_remark,
  r.created_at, r.decided_at, r.consumed_at
from public.change_requests r join public.profiles p on p.id = r.student_id join public.students s on s.id = r.student_id;
revoke all on public.request_directory from anon, authenticated;
grant select on public.request_directory to service_role;
