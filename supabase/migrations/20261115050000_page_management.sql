create table if not exists public.site_announcements (
  id uuid primary key default gen_random_uuid(),
  section_id text not null,
  section_name text not null,
  title text not null,
  message text not null,
  expected_launch_date date,
  created_at timestamptz not null default now()
);

alter table public.site_announcements enable row level security;
revoke all on public.site_announcements from anon, authenticated;

drop policy if exists "Public can read website release announcements" on public.site_announcements;
create policy "Public can read website release announcements"
on public.site_announcements
for select
to anon, authenticated
using (true);

create or replace function public.set_site_page_availability(
  p_section_id text,
  p_enabled boolean,
  p_announcement text default null,
  p_expected_launch_date text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_info jsonb;
  v_section jsonb;
  v_announcement text;
  v_expected_launch_date date;
  v_released boolean;
  v_section_name text;
begin
  if not public.is_njuasco_staff_admin() then
    raise exception 'Administrator access is required.';
  end if;

  v_section_name := case p_section_id
    when 'training' then 'Training Section'
    when 'ngosa' then 'NGOSA / NJOSA Section'
    when 'shop' then 'School Shop'
    when 'online-administration' then 'Online Administration Section'
    when 'portals' then 'Student, Staff & Parent Portals'
    when 'homepage' then 'Homepage'
    when 'about' then 'About NJUASCO'
    when 'news' then 'News & Events'
    when 'gallery' then 'Photo Gallery'
    when 'documents' then 'School Documents'
    when 'facilities' then 'School Facilities'
    when 'clubs' then 'Clubs & Societies'
    when 'donations' then 'Donations'
    when 'contact' then 'Contact Page'
    else null
  end;
  if v_section_name is null then
    raise exception 'Unknown website section.';
  end if;

  select coalesce(value, '{}'::jsonb)
  into v_info
  from public.site_settings
  where key = 'site_info'
  for update;
  if not found then
    v_info := '{}'::jsonb;
  end if;

  v_info := case
    when jsonb_typeof(v_info) = 'object' then v_info
    else '{}'::jsonb
  end;
  v_section := coalesce(v_info -> 'pageManagement' -> p_section_id, '{}'::jsonb);
  v_released := (
    coalesce((v_section ->> 'comingSoon')::boolean, false)
    or (p_section_id = 'portals' and coalesce((v_info ->> 'portalComingSoon')::boolean, false))
  ) and not p_enabled;
  v_announcement := coalesce(
    nullif(left(trim(coalesce(p_announcement, '')), 500), ''),
    v_section ->> 'announcement'
  );
  v_expected_launch_date := nullif(p_expected_launch_date, '')::date;

  v_section := jsonb_build_object(
    'comingSoon', p_enabled,
    'updatedAt', now(),
    'announcement', v_announcement,
    'expectedLaunchDate', v_expected_launch_date
  );
  v_info := jsonb_set(
    v_info,
    '{pageManagement}',
    jsonb_set(
      coalesce(v_info -> 'pageManagement', '{}'::jsonb),
      array[p_section_id],
      v_section,
      true
    ),
    true
  );
  if p_section_id = 'portals' then
    v_info := jsonb_set(v_info, '{portalComingSoon}', to_jsonb(p_enabled), true);
  end if;

  insert into public.site_settings (key, value)
  values ('site_info', v_info)
  on conflict (key) do update set value = excluded.value;

  if v_released then
    insert into public.site_announcements (
      section_id,
      section_name,
      title,
      message,
      expected_launch_date
    )
    values (
      p_section_id,
      v_section_name,
      'New Website Update! ' || v_section_name || ' is now available',
      coalesce(
        nullif(left(trim(coalesce(p_announcement, '')), 500), ''),
        'We''re excited to announce that ' || v_section_name ||
          ' is now available! Visit the website and explore the latest features.'
      ),
      v_expected_launch_date
    );
  end if;

  return v_info;
end;
$$;

revoke all on function public.set_site_page_availability(text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.set_site_page_availability(text, boolean, text, text) to authenticated;
grant select on public.site_announcements to anon, authenticated;

do $$
begin
  alter publication supabase_realtime add table public.site_announcements;
exception
  when duplicate_object then null;
end $$;
