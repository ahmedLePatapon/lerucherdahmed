-- Marchés (points de retrait), modifiables depuis l'administration.
-- Comme pour les commandes : RLS activée, aucun accès public.

create table public.pickup_points (
    -- Identifiant stable : les commandes, les dates fermées et les capacités y font référence.
    id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(id) <= 60),
    name text not null check (char_length(name) between 2 and 80),
    address text not null check (char_length(address) between 5 and 200),
    -- 0 = dimanche … 6 = samedi.
    weekday smallint not null check (weekday between 0 and 6),
    opens text not null check (opens ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
    closes text not null check (closes ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and closes > opens),
    slot_minutes smallint not null check (slot_minutes in (10, 15, 20, 30, 45, 60)),
    details text check (char_length(details) <= 200),
    -- Un marché masqué n'est plus proposé aux clients ; ses commandes restent.
    visible boolean not null default true,
    position integer not null default 0 check (position between 0 and 999),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.pickup_points enable row level security;
revoke all on table public.pickup_points from anon, authenticated;

-- Les marchés tels qu'ils étaient dans le code du site.
insert into public.pickup_points (id, name, address, weekday, opens, closes, slot_minutes, position)
values
    ('marche-1', 'Marché de Saint-Amant-de-Boixe', 'Place de la Mairie, 16330 Saint-Amant-de-Boixe', 6, '08:00', '12:30', 30, 10),
    ('marche-2', 'Marché Sainte-Sévère', 'Rue de la Mairie, 16200 Sainte-Sévère', 0, '08:30', '12:30', 30, 20);

/*
 * Supprime un marché qui n'a jamais eu de commande, avec ses dates fermées
 * et sa capacité. Un marché avec des commandes ne se supprime pas (on le
 * masque) : la vérification et la suppression se font dans la même transaction.
 */
create or replace function public.delete_pickup_point(p_id text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
begin
    perform 1 from public.pickup_points where id = p_id for update;
    if not found then
        return 'not_found';
    end if;
    if exists (select 1 from public.orders where pickup_point_id = p_id) then
        return 'ordered';
    end if;
    delete from public.closures where point_id = p_id;
    delete from public.pickup_capacity where point_id = p_id;
    delete from public.pickup_points where id = p_id;
    return 'deleted';
end;
$$;

revoke execute on function public.delete_pickup_point(text) from public, anon, authenticated;
grant execute on function public.delete_pickup_point(text) to service_role;
