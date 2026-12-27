-- Avis des clients, déposés depuis un lien personnel envoyé après le retrait.

alter table public.orders
    -- Empreinte SHA-256 du lien « Donner mon avis » : le lien lui-même n'est jamais stocké.
    add column review_token_hash text unique,
    -- Demande d'avis envoyée (une seule fois par commande).
    add column review_requested_at timestamptz;

create type public.review_status as enum (
    'en_attente',  -- reçu, pas encore relu par l'apiculteur
    'publiee',     -- affiché sur la fiche du miel
    'refusee'      -- non affiché, avec un motif communiqué au client
);

create table public.reviews (
    id uuid primary key default gen_random_uuid(),
    order_id uuid not null references public.orders (id) on delete cascade,
    product_slug text not null,
    -- Nom du miel et date de retrait copiés de la commande : la loi demande
    -- d'afficher la date de l'achat à côté de l'avis.
    product_name text not null,
    pickup_date date not null,
    author text not null check (char_length(author) between 2 and 50),
    rating smallint not null check (rating between 1 and 5),
    comment text not null default '' check (char_length(comment) <= 1000),
    status public.review_status not null default 'en_attente',
    refusal_reason text,
    created_at timestamptz not null default now(),
    published_at timestamptz,
    -- Un seul avis par miel et par commande.
    unique (order_id, product_slug),
    check ((status = 'publiee') = (published_at is not null)),
    check ((status = 'refusee') = (refusal_reason is not null))
);

create index reviews_product_idx on public.reviews (product_slug, status, published_at desc);
create index reviews_pickup_idx on public.reviews (pickup_date);

alter table public.reviews enable row level security;
revoke all on table public.reviews from anon, authenticated;
grant select, insert, update, delete on table public.reviews to service_role;
