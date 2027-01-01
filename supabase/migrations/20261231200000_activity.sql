-- Live activity: whether a person is focusing or paused right now, for their
-- accepted friends only. One row per person, refreshed every minute while a
-- session runs. Safe to run more than once.

create table if not exists public.activity (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  state text not null default 'off' check (state in ('off', 'focus', 'pause')),
  since timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  -- Turned off by the owner: nobody else can read the row at all.
  shared boolean not null default true
);

alter table public.activity enable row level security;

revoke all on public.activity from anon;
grant select, insert, update, delete on public.activity to authenticated;

drop policy if exists "Users manage their own activity" on public.activity;
create policy "Users manage their own activity"
  on public.activity for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Friends can view shared activity" on public.activity;
create policy "Friends can view shared activity"
  on public.activity for select
  to authenticated
  using (
    shared
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = auth.uid() and f.addressee_id = activity.user_id)
          or (f.addressee_id = auth.uid() and f.requester_id = activity.user_id)
        )
    )
  );
