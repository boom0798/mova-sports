-- Self-rated skill level per sport, set by each player on their own profile.
-- Stored as a small JSON object like {"pickleball": "intermediate"}.

create or replace function public.valid_skill_levels(levels jsonb)
returns boolean
language sql
immutable
as $$
  select jsonb_typeof(levels) = 'object'
    and not exists (
      select 1
      from jsonb_each(levels) as entry (sport, level)
      where entry.sport not in ('pickleball', 'running', 'hiking', 'basketball', 'zumba', 'step_dance')
        or jsonb_typeof(entry.level) <> 'string'
        or entry.level #>> '{}' not in ('beginner', 'intermediate', 'competitive')
    );
$$;

alter table public.profiles
  add column if not exists skill_levels jsonb not null default '{}'::jsonb;

alter table public.profiles
  drop constraint if exists profiles_skill_levels_valid;
alter table public.profiles
  add constraint profiles_skill_levels_valid check (public.valid_skill_levels(skill_levels));

-- Players can change their own levels; the existing profiles_update_own policy limits it to their row.
grant update (skill_levels) on public.profiles to authenticated;
