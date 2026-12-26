create or replace function public.is_njuasco_full_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and (
      public.njuasco_auth_email() = 'info@njuasco.edu.gh'
      or not exists (
        select 1
        from public.site_content sc
        cross join lateral jsonb_array_elements(sc.value) profile
        where sc.key = 'subadmins'
          and coalesce((profile ->> 'active')::boolean, true) = true
          and lower(coalesce(profile ->> 'email', profile ->> 'username', '')) =
            public.njuasco_auth_email()
      )
    );
$$;

create or replace function public.is_njuasco_staff_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null;
$$;
