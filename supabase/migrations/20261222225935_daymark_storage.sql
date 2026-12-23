-- Tenant-scoped business logos. SVG is rejected.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-logos',
  'business-logos',
  true,
  1048576,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy business_logos_public_read
on storage.objects
for select
to public
using (bucket_id = 'business-logos');

create policy business_logos_owner_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'business-logos'
  and private.is_owner(((storage.foldername(name))[1])::uuid)
);

create policy business_logos_owner_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'business-logos'
  and private.is_owner(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'business-logos'
  and private.is_owner(((storage.foldername(name))[1])::uuid)
);

create policy business_logos_owner_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'business-logos'
  and private.is_owner(((storage.foldername(name))[1])::uuid)
);
