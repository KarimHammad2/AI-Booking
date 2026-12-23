-- Publish new widgets by default so a configured business can take guest bookings.
-- Existing unpublished rows stay unpublished until an owner saves the widget.

alter table public.widget_settings
  alter column published set default true;

create or replace function public.daymark_create_workspace(
  p_user_id uuid,
  p_name text,
  p_location text,
  p_slug text,
  p_service_name text,
  p_duration integer,
  p_meeting_type public.meeting_type,
  p_days_open boolean[],
  p_opening time,
  p_closing time
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_workspace uuid;
  v_resource uuid;
  v_day integer;
begin
  if p_user_id is null then
    raise exception 'not_authenticated';
  end if;
  if p_slug in ('willow-nursery', 'book', 'embed', 'api', 'mcp', 'dashboard') then
    raise exception 'slug_reserved';
  end if;

  insert into public.profiles (id, full_name)
  values (p_user_id, '')
  on conflict (id) do nothing;

  insert into public.workspaces (slug, name, location, city, contact_email, timezone)
  values (
    p_slug,
    p_name,
    p_location,
    coalesce(nullif(split_part(p_location, ',', 2), ''), p_location),
    '',
    'Europe/London'
  )
  returning id into v_workspace;

  insert into public.memberships (workspace_id, user_id, role)
  values (v_workspace, p_user_id, 'owner');

  insert into public.resources (workspace_id, name, is_default)
  values (v_workspace, 'Main calendar', true)
  returning id into v_resource;

  insert into public.services (
    workspace_id, resource_id, name, duration_minutes, location, meeting_type, description
  ) values (
    v_workspace, v_resource, p_service_name, p_duration, p_location, p_meeting_type,
    'A first appointment for this workspace.'
  );

  insert into public.schedule_settings (workspace_id) values (v_workspace);
  insert into public.widget_settings (workspace_id, published) values (v_workspace, true);

  for v_day in 0..6 loop
    if coalesce(p_days_open[v_day + 1], false) then
      insert into public.weekly_hours (workspace_id, weekday, start_local, end_local)
      values (v_workspace, v_day, p_opening, p_closing);
    end if;
  end loop;

  insert into public.weekly_breaks (workspace_id, weekday, start_local, end_local)
  values (v_workspace, null, time '12:00', time '13:00');

  return v_workspace;
end;
$$;

revoke all on function public.daymark_create_workspace(uuid, text, text, text, text, integer, public.meeting_type, boolean[], time, time) from public, anon, authenticated;
grant execute on function public.daymark_create_workspace(uuid, text, text, text, text, integer, public.meeting_type, boolean[], time, time) to service_role;
