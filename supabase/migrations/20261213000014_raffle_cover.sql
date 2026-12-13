-- Prize photo (raffles.cover_image).
--
-- Images live in the public Storage bucket "raffle-covers", one folder per
-- organizer: <owner_id>/<raffle_id>/<file>. Organizers can only write their own
-- folder; anyone can read (the public raffle page shows the photo). The raffle
-- row only accepts a public URL of that bucket inside the owner's folder, so a
-- raffle can never point the public page at an arbitrary site.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('raffle-covers', 'raffle-covers', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "raffle covers: owner reads own folder"
on storage.objects for select to authenticated
using (bucket_id = 'raffle-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "raffle covers: owner uploads to own folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'raffle-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "raffle covers: owner updates own folder"
on storage.objects for update to authenticated
using (bucket_id = 'raffle-covers' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'raffle-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "raffle covers: owner deletes own folder"
on storage.objects for delete to authenticated
using (bucket_id = 'raffle-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Sets or clears (null / '') the prize photo. Allowed in any status: the
-- organizer often adds the photo after publishing.
create function public.set_raffle_cover(p_raffle_id uuid, p_cover_image text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, v_uid, true);
  v_url text := nullif(btrim(coalesce(p_cover_image, '')), '');
begin
  if v_url is not null and (
    char_length(v_url) > 500
    or v_url !~ ('^https?://[A-Za-z0-9.:-]+/storage/v1/object/public/raffle-covers/'
                 || v_uid::text || '/[A-Za-z0-9/_.-]+$')
  ) then
    perform private.fail(422, 'The prize photo must be uploaded to Drawly.');
  end if;

  update public.raffles r set cover_image = v_url
  where r.id = v_raffle.id
  returning * into v_raffle;
  return private.raffle_json(v_raffle);
end;
$$;

revoke all on function public.set_raffle_cover(uuid, text) from public, anon;
grant execute on function public.set_raffle_cover(uuid, text) to authenticated;
