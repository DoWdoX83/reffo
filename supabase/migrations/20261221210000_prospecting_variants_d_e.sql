-- Variants D (direct closing question) and E (profitability argument), both priced with the trial.
alter table public.prospecting_emails drop constraint prospecting_emails_variant_check;
alter table public.prospecting_emails
  add constraint prospecting_emails_variant_check check (variant in ('A', 'B', 'C', 'D', 'E'));

alter table public.prospecting_attributions drop constraint prospecting_attributions_variant_check;
alter table public.prospecting_attributions
  add constraint prospecting_attributions_variant_check check (variant in ('A', 'B', 'C', 'D', 'E'));
