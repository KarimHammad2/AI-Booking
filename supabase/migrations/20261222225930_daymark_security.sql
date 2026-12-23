-- Least-privilege grants and membership RLS.

create or replace function private.is_member(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.memberships m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
      and m.revoked_at is null
  );
$$;

create or replace function private.is_owner(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.memberships m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
      and m.revoked_at is null
  );
$$;

revoke all on function private.is_member(uuid) from public, anon;
revoke all on function private.is_owner(uuid) from public, anon;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.is_owner(uuid) to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','workspaces','memberships','invitations','resources','services',
    'schedule_settings','weekly_hours','weekly_breaks','date_overrides','time_blocks',
    'widget_settings','leads','lead_events','booking_intents','bookings','occupancy',
    'booking_events','idempotency_keys','connections','oauth_states','provider_mappings',
    'outbox_jobs','webhook_receipts','activity_log','audit_log','rate_limit_buckets','agent_clients'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end;
$$;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema private to authenticated, service_role;
grant select, insert, update, delete on all tables in schema private to service_role;

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select on public.workspaces to authenticated;
grant select on public.memberships to authenticated;
grant select on public.invitations to authenticated;
grant select on public.resources to authenticated;
grant select on public.services to authenticated;
grant select on public.schedule_settings to authenticated;
grant select on public.weekly_hours to authenticated;
grant select on public.weekly_breaks to authenticated;
grant select on public.date_overrides to authenticated;
grant select on public.time_blocks to authenticated;
grant select on public.widget_settings to authenticated;
grant select on public.leads to authenticated;
grant select on public.lead_events to authenticated;
grant select on public.bookings to authenticated;
grant select on public.booking_events to authenticated;
grant select on public.connections to authenticated;
grant select on public.activity_log to authenticated;
grant select on public.agent_clients to authenticated;

create policy profiles_self_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_self_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy workspaces_member_select on public.workspaces
  for select to authenticated
  using (private.is_member(id));

create policy memberships_member_select on public.memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member(workspace_id));

create policy invitations_owner_select on public.invitations
  for select to authenticated
  using (private.is_owner(workspace_id));

create policy resources_member_select on public.resources
  for select to authenticated using (private.is_member(workspace_id));
create policy services_member_select on public.services
  for select to authenticated using (private.is_member(workspace_id));
create policy schedule_member_select on public.schedule_settings
  for select to authenticated using (private.is_member(workspace_id));
create policy weekly_hours_member_select on public.weekly_hours
  for select to authenticated using (private.is_member(workspace_id));
create policy weekly_breaks_member_select on public.weekly_breaks
  for select to authenticated using (private.is_member(workspace_id));
create policy date_overrides_member_select on public.date_overrides
  for select to authenticated using (private.is_member(workspace_id));
create policy time_blocks_member_select on public.time_blocks
  for select to authenticated using (private.is_member(workspace_id));
create policy widget_member_select on public.widget_settings
  for select to authenticated using (private.is_member(workspace_id));
create policy leads_member_select on public.leads
  for select to authenticated using (private.is_member(workspace_id));
create policy lead_events_member_select on public.lead_events
  for select to authenticated using (private.is_member(workspace_id));
create policy bookings_member_select on public.bookings
  for select to authenticated using (private.is_member(workspace_id));
create policy booking_events_member_select on public.booking_events
  for select to authenticated using (private.is_member(workspace_id));
create policy connections_owner_select on public.connections
  for select to authenticated using (private.is_owner(workspace_id));
create policy activity_member_select on public.activity_log
  for select to authenticated using (private.is_member(workspace_id));
create policy agent_clients_owner_select on public.agent_clients
  for select to authenticated using (private.is_owner(workspace_id));

-- Direct booking and occupancy writes stay blocked for signed-in users.
-- Settings writes go through server routes that re-check membership.
