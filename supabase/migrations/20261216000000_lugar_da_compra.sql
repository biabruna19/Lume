-- Lugar da compra, separado do que foi comprado.
alter table public.transactions add column if not exists place text check (char_length(place) <= 120);
