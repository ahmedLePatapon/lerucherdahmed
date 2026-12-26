-- Catalogue des miels, modifiable depuis l'administration, et photos des produits.
-- Comme pour les commandes : RLS activée, aucun accès public à la table.

create table public.products (
    -- Adresse de la fiche (/nos-miels/<slug>) : elle ne change plus après la création.
    slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
    name text not null check (char_length(name) between 2 and 80),
    price numeric(8, 2) not null check (price > 0 and price <= 1000),
    weight text not null check (char_length(weight) between 1 and 20),
    short_description text not null check (char_length(short_description) <= 200),
    description text not null check (char_length(description) <= 2000),
    -- Chemin d'une image du site (/images/…) ou adresse d'une photo envoyée.
    image text not null check (char_length(image) <= 500),
    badge text check (badge in ('best-seller', 'nouveau', 'douceur', 'intense')),
    harvest text check (char_length(harvest) <= 60),
    usage text check (char_length(usage) <= 60),
    season text check (season in ('printemps', 'été', 'automne', 'toutes')),
    taste text check (taste in ('doux', 'moyen', 'intense')),
    -- Listes ordonnées de { "label": …, "value": … }.
    specs jsonb not null default '[]' check (jsonb_typeof(specs) = 'array'),
    nutrition jsonb not null default '[]' check (jsonb_typeof(nutrition) = 'array'),
    beekeeper_note text check (char_length(beekeeper_note) <= 1000),
    -- Mis en avant sur l'accueil.
    featured boolean not null default false,
    -- Un miel masqué disparaît du site sans être supprimé (les commandes le citent).
    visible boolean not null default true,
    position integer not null default 0 check (position between 0 and 999),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.products enable row level security;
revoke all on table public.products from anon, authenticated;

-- Le catalogue tel qu'il était dans le code du site.
insert into public.products
    (slug, name, price, weight, short_description, description, image, badge, harvest, usage, season, taste, specs, nutrition, beekeeper_note, featured, position)
values
    ('miel-acacia', 'Miel d''Acacia', 14.00, '500g',
     'Limpide et liquide, apprécié pour sa grande douceur et son index glycémique modéré.',
     'Limpide et liquide, ce miel est apprécié pour sa grande douceur et son index glycémique modéré. Parfait pour sucrer les thés et infusions sans en altérer les saveurs.',
     '/images/products/miel-acacia.jpg', 'douceur', 'Mai', 'Pour sucrer les thés', 'printemps', 'doux',
     '[]', '[]', null, true, 10),
    ('miel-chataignier', 'Miel de Châtaignier', 11.00, '500g',
     'Un miel de caractère, corsé et boisé, parfait pour les amateurs de saveurs puissantes.',
     'Un miel de caractère, corsé et boisé, parfait pour les amateurs de saveurs puissantes. Sa couleur ambrée foncée et son goût persistant en font un allié idéal des fromages et plats rustiques.',
     '/images/products/miel-chataignier.jpg', 'intense', 'Septembre', 'Accompagne les fromages', 'automne', 'intense',
     '[]', '[]', null, true, 20),
    ('miel-printemps', 'Miel de Printemps', 12.50, '500g',
     'Un miel onctueux récolté en début de saison. Notes florales délicates.',
     'Un miel onctueux récolté en début de saison, aux notes florales délicates rappelant les vergers en fleurs. Sa texture crémeuse et son goût subtil en font un favori du petit-déjeuner.',
     '/images/products/miel-printemps.jpg', 'nouveau', 'Avril', 'Idéal sur tartines', 'printemps', 'doux',
     '[{"label": "Origine", "value": "Rucher de Charente"}, {"label": "Poids net", "value": "500g"}, {"label": "Récolte", "value": "Avril"}, {"label": "DLUO", "value": "24 mois"}]',
     '[{"label": "Énergie", "value": "320 kcal / 100g"}, {"label": "Glucides", "value": "80 g"}, {"label": "Protéines", "value": "0.3 g"}, {"label": "Lipides", "value": "0 g"}]',
     'Ce miel de printemps est issu des premières floraisons du verger. Il révèle des arômes fruités et une douceur légère, parfait sur des tartines ou dans un yaourt.',
     true, 30),
    ('miel-colza', 'Miel de Colza', 11.00, '500g',
     'Un miel blanc à la texture fine, récolté sur les vastes champs dorés.',
     'Un miel blanc à la texture fine et crémeuse, récolté sur les vastes champs dorés de colza. Son goût délicat et sa consistance en font un excellent ingrédient pour la cuisine et la pâtisserie.',
     '/images/products/miel-colza.jpg', null, 'Mai', 'Cuisine et pâtisserie', 'printemps', 'doux',
     '[]', '[]', null, false, 40),
    ('miel-toutes-fleurs', 'Miel Toutes Fleurs', 13.50, '500g',
     'Le reflet de la biodiversité locale. Un mélange naturel des nectars de saison.',
     'Le reflet de la biodiversité locale. Un mélange naturel des nectars de saison, offrant un bouquet de saveurs unique qui varie d''une récolte à l''autre.',
     '/images/products/miel-fleurs.jpg', null, 'Juin', 'Usage quotidien', 'été', 'moyen',
     '[]', '[]', null, false, 50);

/*
 * Supprime un miel jamais commandé, avec son stock. Un miel présent dans une
 * commande ne se supprime pas (on le masque) : la vérification et la
 * suppression se font dans la même transaction.
 */
create or replace function public.delete_product(p_slug text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
begin
    perform 1 from public.products where slug = p_slug for update;
    if not found then
        return 'not_found';
    end if;
    if exists (select 1 from public.order_items where product_slug = p_slug) then
        return 'ordered';
    end if;
    delete from public.stock where product_slug = p_slug;
    delete from public.products where slug = p_slug;
    return 'deleted';
end;
$$;

revoke execute on function public.delete_product(text) from public, anon, authenticated;
grant execute on function public.delete_product(text) to service_role;

-- Photos des produits : lisibles par tous (elles sont sur le site), envoyées
-- uniquement par le serveur avec la clé secrète (aucune règle d'écriture publique).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produits', 'produits', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
