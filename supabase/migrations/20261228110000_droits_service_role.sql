-- Droits du serveur du site (clé secrète, rôle service_role) sur les tables.
--
-- Depuis le 30 mai 2026, les nouveaux projets Supabase ne les donnent plus
-- d'office : sans cette migration, chaque lecture ou commande y échouerait avec
-- « permission denied ». Les rôles publics (anon, authenticated) n'ont toujours aucun accès.
grant usage on schema public to service_role;
grant select, insert, update, delete on table
    public.orders,
    public.order_items,
    public.stock,
    public.closures,
    public.pickup_capacity,
    public.products,
    public.pickup_points
to service_role;
