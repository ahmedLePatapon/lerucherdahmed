-- Rétractations déclarées en ligne (page /retractation).

create table public.withdrawals (
    id uuid primary key default gen_random_uuid(),
    customer_name text not null,
    customer_email text not null,
    customer_email_key text generated always as (lower(customer_email)) stored,
    -- Référence telle que le client l'a saisie : la déclaration est gardée même si elle est inconnue.
    order_reference text not null,
    order_id uuid references public.orders (id) on delete set null,
    -- Adresse IP brouillée, effacée au bout de 24 heures.
    request_ip_hash text,
    created_at timestamptz not null default now(),
    -- Accusé de réception envoyé au client.
    acknowledged_at timestamptz,
    refunded_at timestamptz
);

create index withdrawals_created_idx on public.withdrawals (created_at);
create index withdrawals_email_idx on public.withdrawals (customer_email_key, created_at);
create index withdrawals_order_idx on public.withdrawals (order_id);

-- Aucun accès public : seul le serveur du site lit et écrit cette table.
alter table public.withdrawals enable row level security;
revoke all on table public.withdrawals from anon, authenticated;
grant select, insert, update, delete on table public.withdrawals to service_role;

/*
 * Purge quotidienne (politique de confidentialité). S'y ajoutent les
 * rétractations : supprimées au bout de 3 ans, adresse IP brouillée effacée
 * au bout de 24 heures.
 */
create or replace function public.purge_personal_data(p_now timestamptz)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_deleted integer;
    v_ip_cleared integer;
    v_withdrawal_ip_cleared integer;
    v_anonymized integer;
    v_withdrawals integer;
begin
    delete from public.orders
    where status in ('en_attente', 'expiree')
      and created_at < p_now - interval '48 hours';
    get diagnostics v_deleted = row_count;

    update public.orders
    set request_ip_hash = null
    where request_ip_hash is not null
      and created_at < p_now - interval '24 hours';
    get diagnostics v_ip_cleared = row_count;

    update public.orders
    set customer_name = 'Client anonymisé',
        customer_email = '',
        customer_phone = '',
        customer_note = '',
        confirmation_token_hash = null,
        cancel_token_hash = null,
        anonymized_at = p_now
    where anonymized_at is null
      and pickup_date < ((p_now at time zone 'Europe/Paris')::date - interval '3 years');
    get diagnostics v_anonymized = row_count;

    delete from public.withdrawals
    where (created_at at time zone 'Europe/Paris')::date
        < ((p_now at time zone 'Europe/Paris')::date - interval '3 years');
    get diagnostics v_withdrawals = row_count;

    update public.withdrawals
    set request_ip_hash = null
    where request_ip_hash is not null
      and created_at < p_now - interval '24 hours';
    get diagnostics v_withdrawal_ip_cleared = row_count;

    return jsonb_build_object(
        'deleted', v_deleted,
        'ipCleared', v_ip_cleared + v_withdrawal_ip_cleared,
        'anonymized', v_anonymized,
        'withdrawals', v_withdrawals
    );
end;
$$;
