-- Administration des commandes : suivi du retrait et annulation.

alter table public.orders
    add column status_changed_at timestamptz,
    add column cancelled_at timestamptz;

/*
 * Annule une commande en une seule transaction. Une commande confirmée rend
 * ses pots au stock (pour les miels dont le stock est suivi). Une commande
 * retirée ou non retirée ne s'annule pas : il faut d'abord la remettre « à retirer ».
 *
 * Résultat : cancelled, already (déjà annulée ou expirée), not_cancellable ou not_found.
 */
create function public.cancel_order(p_order_id uuid, p_now timestamptz)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_order public.orders%rowtype;
begin
    select * into v_order
    from public.orders
    where id = p_order_id
    for update;

    if not found then
        return 'not_found';
    end if;
    if v_order.status in ('annulee', 'expiree') then
        return 'already';
    end if;
    if v_order.status not in ('en_attente', 'confirmee') then
        return 'not_cancellable';
    end if;

    -- Seule une commande confirmée avait décompté le stock.
    if v_order.status = 'confirmee' then
        perform 1
        from public.stock s
        join public.order_items i on i.product_slug = s.product_slug
        where i.order_id = v_order.id
        order by s.product_slug
        for update of s;

        update public.stock s
        set quantity = s.quantity + i.quantity, updated_at = p_now
        from public.order_items i
        where i.order_id = v_order.id and i.product_slug = s.product_slug;
    end if;

    update public.orders
    set status = 'annulee', cancelled_at = p_now, status_changed_at = p_now
    where id = v_order.id;

    return 'cancelled';
end;
$$;

revoke execute on function public.cancel_order(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.cancel_order(uuid, timestamptz) to service_role;
