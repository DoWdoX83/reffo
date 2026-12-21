-- The variant split only counts e-mails drafted since the variant list last changed,
-- so a newly added variant gets its share instead of catching up on the history.
alter table public.prospecting_campaigns
  add column variants_changed_at timestamptz not null default now();

create function private.prospecting_track_variants()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.variants is distinct from old.variants then
    new.variants_changed_at := now();
  end if;
  return new;
end;
$$;

create trigger prospecting_campaigns_variants_changed
  before update of variants on public.prospecting_campaigns
  for each row execute function private.prospecting_track_variants();
