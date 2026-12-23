-- Stock, dates fermées et capacité des créneaux de retrait.
-- Comme pour les commandes : RLS activée, aucun accès public.

-- Nombre de pots disponibles par miel. Un miel absent de cette table n'est
-- pas suivi : seul son indicateur « en stock » du catalogue compte.
create table public.stock (
    product_slug text primary key,
    quantity integer not null check (quantity >= 0),
    updated_at timestamptz not null default now()
);

-- Dates sans retrait sur un marché (congés, marché annulé, météo…).
create table public.closures (
    point_id text not null,
    date date not null,
    reason text not null default '' check (char_length(reason) <= 200),
    created_at timestamptz not null default now(),
    primary key (point_id, date)
);

-- Nombre maximum de commandes par créneau, par marché. Sans ligne pour un
-- marché, la valeur par défaut du site s'applique.
create table public.pickup_capacity (
    point_id text primary key,
    max_orders_per_slot integer not null check (max_orders_per_slot between 0 and 100)
);

alter table public.stock enable row level security;
alter table public.closures enable row level security;
alter table public.pickup_capacity enable row level security;
revoke all on table public.stock, public.closures, public.pickup_capacity from anon, authenticated;

-- Index pour compter les commandes d'un créneau.
create index orders_slot_idx on public.orders (pickup_point_id, pickup_date, pickup_slot) where status in ('confirmee', 'retiree', 'non_retiree');

/*
 * Confirme une commande en une seule transaction : vérifie le lien, la date,
 * la place restante dans le créneau et le stock, puis décompte le stock.
 * Deux confirmations simultanées ne peuvent pas prendre le même dernier pot
 * ni la même dernière place.
 *
 * Résultat : confirmed, already, expired, invalid, closed, full ou sold_out.
 */
create function public.confirm_order(p_token_hash text, p_now timestamptz, p_default_capacity integer)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_order public.orders%rowtype;
    v_capacity integer;
    v_booked integer;
    v_short integer;
begin
    -- Verrouille la commande : un second clic attend, puis la voit confirmée.
    select * into v_order
    from public.orders
    where confirmation_token_hash = p_token_hash
    for update;

    if not found or v_order.status = 'annulee' then
        return 'invalid';
    end if;
    if v_order.status in ('confirmee', 'retiree', 'non_retiree') then
        return 'already';
    end if;
    if v_order.status = 'expiree' or v_order.token_expires_at is null or v_order.token_expires_at <= p_now then
        return 'expired';
    end if;

    if exists (
        select 1 from public.closures c
        where c.point_id = v_order.pickup_point_id and c.date = v_order.pickup_date
    ) then
        return 'closed';
    end if;

    -- Une seule confirmation à la fois par créneau : le comptage reste exact.
    perform pg_advisory_xact_lock(
        hashtextextended(v_order.pickup_point_id || '|' || v_order.pickup_date::text || '|' || v_order.pickup_slot, 0)
    );
    select coalesce(
        (select pc.max_orders_per_slot from public.pickup_capacity pc where pc.point_id = v_order.pickup_point_id),
        p_default_capacity
    ) into v_capacity;
    select count(*) into v_booked
    from public.orders o
    where o.pickup_point_id = v_order.pickup_point_id
      and o.pickup_date = v_order.pickup_date
      and o.pickup_slot = v_order.pickup_slot
      and o.status in ('confirmee', 'retiree', 'non_retiree');
    if v_booked >= v_capacity then
        return 'full';
    end if;

    -- Stock : verrouille les miels suivis de la commande (toujours dans le même ordre).
    perform 1
    from public.stock s
    join public.order_items i on i.product_slug = s.product_slug
    where i.order_id = v_order.id
    order by s.product_slug
    for update of s;

    select count(*) into v_short
    from public.order_items i
    join public.stock s on s.product_slug = i.product_slug
    where i.order_id = v_order.id and s.quantity < i.quantity;
    if v_short > 0 then
        return 'sold_out';
    end if;

    update public.stock s
    set quantity = s.quantity - i.quantity, updated_at = p_now
    from public.order_items i
    where i.order_id = v_order.id and i.product_slug = s.product_slug;

    update public.orders
    set status = 'confirmee', confirmed_at = p_now
    where id = v_order.id;

    return 'confirmed';
end;
$$;

revoke execute on function public.confirm_order(text, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.confirm_order(text, timestamptz, integer) to service_role;
