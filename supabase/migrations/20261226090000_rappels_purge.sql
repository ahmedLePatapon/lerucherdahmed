-- Lien d'annulation pour le client, rappel de la veille et purge des données personnelles.

alter table public.orders
    -- Empreinte SHA-256 du lien « Annuler ma commande » envoyé au client.
    add column cancel_token_hash text unique,
    -- Rappel de la veille envoyé (une seule fois).
    add column reminder_sent_at timestamptz,
    -- Coordonnées du client effacées.
    add column anonymized_at timestamptz;

create index orders_created_idx on public.orders (created_at);

/*
 * Purge quotidienne (politique de confidentialité) :
 * - les commandes jamais confirmées sont supprimées au bout de 48 heures ;
 * - l'adresse IP brouillée est effacée au bout de 24 heures ;
 * - les coordonnées du client sont effacées 3 ans après la date de retrait ;
 *   le contenu et le montant de la commande restent, pour la comptabilité.
 */
create function public.purge_personal_data(p_now timestamptz)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_deleted integer;
    v_ip_cleared integer;
    v_anonymized integer;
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

    return jsonb_build_object('deleted', v_deleted, 'ipCleared', v_ip_cleared, 'anonymized', v_anonymized);
end;
$$;

revoke execute on function public.purge_personal_data(timestamptz) from public, anon, authenticated;
grant execute on function public.purge_personal_data(timestamptz) to service_role;
