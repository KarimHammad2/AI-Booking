-- New businesses need a tracking installation as soon as widget settings exist.

create or replace function private.seed_tracking_installation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.tracking_installations (workspace_id, public_id, allowed_origins)
  values (new.workspace_id, new.public_installation_id, coalesce(new.allowed_origins, '{}'))
  on conflict (workspace_id) do update
    set public_id = excluded.public_id,
        allowed_origins = excluded.allowed_origins;
  insert into public.analytics_settings (workspace_id)
  values (new.workspace_id)
  on conflict (workspace_id) do nothing;
  return new;
end;
$$;

drop trigger if exists widget_settings_tracking on public.widget_settings;
create trigger widget_settings_tracking
after insert or update of public_installation_id, allowed_origins
on public.widget_settings
for each row execute function private.seed_tracking_installation();

insert into public.tracking_installations (workspace_id, public_id, allowed_origins)
select workspace_id, public_installation_id, allowed_origins
from public.widget_settings
on conflict (workspace_id) do nothing;

insert into public.analytics_settings (workspace_id)
select id from public.workspaces
on conflict (workspace_id) do nothing;
