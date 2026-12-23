-- Commandes passées sur le site, retirées sur les marchés.
--
-- Sécurité : la sécurité au niveau des lignes (RLS) est activée sans aucune
-- règle d'accès, et les droits des rôles publics sont retirés. Seul le serveur
-- du site, avec la clé secrète (rôle service_role), lit et écrit ces tables.

create type public.order_status as enum (
    'en_attente',   -- lien de confirmation envoyé, pas encore cliqué
    'confirmee',    -- confirmée par le client, à préparer
    'retiree',      -- remise au client au marché
    'non_retiree',  -- le client n'est pas venu
    'annulee',      -- annulée par le client ou par le Rucher
    'expiree'       -- lien de confirmation jamais cliqué
);

create table public.orders (
    id uuid primary key default gen_random_uuid(),
    reference text not null unique check (reference ~ '^RA-[0-9]{6}-[A-Z0-9]{4}$'),
    status public.order_status not null default 'en_attente',

    -- Retrait : le nom et l'adresse du marché sont copiés au moment de la commande.
    pickup_point_id text not null,
    pickup_point_name text not null,
    pickup_address text not null,
    pickup_date date not null,
    pickup_slot text not null check (pickup_slot ~ '^[0-9]{2}:[0-9]{2}-[0-9]{2}:[0-9]{2}$'),

    customer_name text not null check (char_length(customer_name) between 2 and 100),
    customer_email text not null check (char_length(customer_email) <= 200),
    customer_email_key text generated always as (lower(customer_email)) stored,
    customer_phone text not null check (char_length(customer_phone) <= 30),
    customer_note text not null default '' check (char_length(customer_note) <= 1000),

    total numeric(10, 2) not null check (total >= 0),

    -- Empreinte SHA-256 du lien de confirmation : le lien lui-même n'est jamais stocké.
    confirmation_token_hash text unique,
    token_expires_at timestamptz,
    -- Adresse IP brouillée (HMAC), pour limiter les demandes ; effacée après 24 h.
    request_ip_hash text,

    created_at timestamptz not null default now(),
    confirmed_at timestamptz
);

create index orders_email_created_idx on public.orders (customer_email_key, created_at);
create index orders_ip_created_idx on public.orders (request_ip_hash, created_at);
create index orders_pickup_idx on public.orders (pickup_date, status);

create table public.order_items (
    order_id uuid not null references public.orders (id) on delete cascade,
    product_slug text not null,
    -- Nom, poids et prix copiés au moment de la commande.
    product_name text not null,
    weight text not null,
    unit_price numeric(10, 2) not null check (unit_price >= 0),
    quantity integer not null check (quantity between 1 and 100),
    line_total numeric(10, 2) not null check (line_total >= 0),
    -- Ordre d'affichage des lignes, celui du formulaire.
    position integer not null default 0,
    primary key (order_id, product_slug)
);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke all on table public.orders, public.order_items from anon, authenticated;

-- Enregistre une commande en attente et ses lignes en une seule transaction.
create function public.create_pending_order(p_order jsonb, p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_id uuid;
begin
    insert into public.orders (
        reference, pickup_point_id, pickup_point_name, pickup_address, pickup_date, pickup_slot,
        customer_name, customer_email, customer_phone, customer_note, total,
        confirmation_token_hash, token_expires_at, request_ip_hash, created_at
    )
    values (
        p_order ->> 'reference',
        p_order ->> 'pickup_point_id',
        p_order ->> 'pickup_point_name',
        p_order ->> 'pickup_address',
        (p_order ->> 'pickup_date')::date,
        p_order ->> 'pickup_slot',
        p_order ->> 'customer_name',
        p_order ->> 'customer_email',
        p_order ->> 'customer_phone',
        coalesce(p_order ->> 'customer_note', ''),
        (p_order ->> 'total')::numeric,
        p_order ->> 'confirmation_token_hash',
        (p_order ->> 'token_expires_at')::timestamptz,
        p_order ->> 'request_ip_hash',
        coalesce((p_order ->> 'created_at')::timestamptz, now())
    )
    returning id into v_id;

    insert into public.order_items (order_id, product_slug, product_name, weight, unit_price, quantity, line_total, position)
    select
        v_id,
        item ->> 'product_slug',
        item ->> 'product_name',
        item ->> 'weight',
        (item ->> 'unit_price')::numeric,
        (item ->> 'quantity')::integer,
        (item ->> 'line_total')::numeric,
        item_position
    from jsonb_array_elements(p_items) with ordinality as items(item, item_position);

    return v_id;
end;
$$;

revoke execute on function public.create_pending_order(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.create_pending_order(jsonb, jsonb) to service_role;
