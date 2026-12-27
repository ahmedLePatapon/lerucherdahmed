-- Textes du catalogue de départ : retire l'allégation sur l'index glycémique et
-- l'ancien terme « DLUO ». Un texte déjà modifié dans l'administration n'est pas touché.
update public.products
set short_description = replace(short_description, ' et son index glycémique modéré', ''),
    description = replace(description, ' et son index glycémique modéré', ''),
    updated_at = now()
where slug = 'miel-acacia'
  and (short_description like '%index glycémique modéré%' or description like '%index glycémique modéré%');

update public.products
set specs = (
        select jsonb_agg(
            case when item ->> 'label' = 'DLUO' then jsonb_set(item, '{label}', '"Durabilité minimale"') else item end
            order by position
        )
        from jsonb_array_elements(specs) with ordinality as items(item, position)
    ),
    updated_at = now()
where specs @> '[{"label": "DLUO"}]';
