-- Remise en pourcentage accordée par l'apiculteur sur une commande (client fidèle,
-- geste commercial). Le total de la commande ne change pas : le montant à
-- encaisser au retrait en est déduit.
alter table public.orders
    add column discount_percent smallint not null default 0
    check (discount_percent between 0 and 100);
