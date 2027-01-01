-- 0027 · A Costa Store: a marca de camisetas da barbearia, na Edição Lifestyle, com site em /acosta.
-- 2 peças (Onda e Farol). Na ficha a pessoa escolhe a modelagem e a cor: cada combinação é uma variante com
-- base '<modelagem>-<cor>' (marmo, bulk, suedine, tshirt × black, white, gray). Por isso a base deixa de
-- ser uma lista fixa (white/black/brown) e passa a ser um código curto.
-- Também: admin_set_product_price, para mudar o preço de venda no admin (Peças e custos); o site lê o
-- preço do banco. Gerada por scripts/build-acosta-sql.mjs. Pode ser aplicada de novo: não mexe no preço
-- de peça que já existe (o admin pode ter mudado).

begin;

-- 1) Base da cor vira código curto (as bases antigas continuam valendo)
alter table public.products drop constraint if exists products_base_check;
alter table public.products add constraint products_base_check check (base ~ '^[a-z0-9-]{2,30}$');
alter table public.order_items drop constraint if exists order_items_base_check;
alter table public.order_items add constraint order_items_base_check check (base ~ '^[a-z0-9-]{2,30}$');
alter table public.product_variants drop constraint if exists product_variants_base_check;
alter table public.product_variants add constraint product_variants_base_check check (base ~ '^[a-z0-9-]{2,30}$');

-- 2) A marca
insert into public.brands (slug, name, tagline, bio, theme, cover_path, external_url, edition, status) values
  ('acosta', 'A Costa Store', 'barbearia · farol · beira-mar',
   'A marca de camisetas que nasceu dentro da barbearia: o capricho da cadeira, com alma de porto, farol e beira-mar.',
   '{"mode":"solid","c1":"#14304f","c2":"#14304f","angle":135,"accent":"#f5efe3"}', null, null, 'lifestyle', 'active')
on conflict (slug) do update set
  name = excluded.name, tagline = excluded.tagline, bio = excluded.bio, theme = excluded.theme, edition = excluded.edition, status = 'active';

-- 3) As peças (preço inicial R$ 150; depois muda no admin)
insert into public.products (id, name, category, color, base, price_cents, compare_at_cents, tag, graphic, graphic_class,
                             description, print, fabric, finish, fit, care, sort_order, active, brand_slug) values
  ('acosta-onda', 'Onda', 'graphic', 'Preta · Oversized Marmorizada', 'marmo-black', 15000, null, 'A COSTA STORE', '', '', 'Uma onda quebrando no pôr do sol, com ACOSTA STORE nas costas e o mesmo quadro em miniatura no peito. Escolha a modelagem: oversized marmorizada, bulk ou suedine (preta, off white ou cinza), ou t-shirt tradicional (preta ou off white).', 'DTF têxtil: cores vivas e traço fino, aplicado com prensa térmica', 'Malha de algodão com lavagem marmorizada', 'Lavagem marmorizada: cada peça sai com manchas únicas, com cara de usada e vivida', 'Oversized: ombro caído e corpo amplo. Para menos volume, escolha um tamanho abaixo.', 'Lavar do avesso, em água fria. Não usar alvejante. Secar à sombra.', 20, true, 'acosta'),
  ('acosta-farol', 'Farol', 'graphic', 'Preta · Oversized Marmorizada', 'marmo-black', 15000, null, 'A COSTA STORE', '', '', 'A placa da A Costa Store com o farol e o mar em azul nas costas, e o brasão pequeno no peito. Escolha a modelagem: oversized marmorizada, bulk ou suedine (preta, off white ou cinza), ou t-shirt tradicional (preta ou off white).', 'DTF têxtil: cores vivas e traço fino, aplicado com prensa térmica', 'Malha de algodão com lavagem marmorizada', 'Lavagem marmorizada: cada peça sai com manchas únicas, com cara de usada e vivida', 'Oversized: ombro caído e corpo amplo. Para menos volume, escolha um tamanho abaixo.', 'Lavar do avesso, em água fria. Não usar alvejante. Secar à sombra.', 21, true, 'acosta')
on conflict (id) do update set
  name = excluded.name, category = excluded.category, color = excluded.color, base = excluded.base, tag = excluded.tag,
  description = excluded.description, print = excluded.print, fabric = excluded.fabric, finish = excluded.finish,
  fit = excluded.fit, care = excluded.care, active = true, brand_slug = excluded.brand_slug;

insert into public.product_variants (product_id, base, color, active) values
  ('acosta-onda', 'marmo-black', 'Preta · Oversized Marmorizada', true),
  ('acosta-onda', 'marmo-white', 'Off white · Oversized Marmorizada', true),
  ('acosta-onda', 'marmo-gray', 'Cinza · Oversized Marmorizada', true),
  ('acosta-onda', 'bulk-black', 'Preta · Oversized Bulk', true),
  ('acosta-onda', 'bulk-white', 'Off white · Oversized Bulk', true),
  ('acosta-onda', 'bulk-gray', 'Cinza · Oversized Bulk', true),
  ('acosta-onda', 'suedine-black', 'Preta · Oversized Suedine', true),
  ('acosta-onda', 'suedine-white', 'Off white · Oversized Suedine', true),
  ('acosta-onda', 'suedine-gray', 'Cinza · Oversized Suedine', true),
  ('acosta-onda', 'tshirt-black', 'Preta · T-shirt', true),
  ('acosta-onda', 'tshirt-white', 'Off white · T-shirt', true),
  ('acosta-farol', 'marmo-black', 'Preta · Oversized Marmorizada', true),
  ('acosta-farol', 'marmo-white', 'Off white · Oversized Marmorizada', true),
  ('acosta-farol', 'marmo-gray', 'Cinza · Oversized Marmorizada', true),
  ('acosta-farol', 'bulk-black', 'Preta · Oversized Bulk', true),
  ('acosta-farol', 'bulk-white', 'Off white · Oversized Bulk', true),
  ('acosta-farol', 'bulk-gray', 'Cinza · Oversized Bulk', true),
  ('acosta-farol', 'suedine-black', 'Preta · Oversized Suedine', true),
  ('acosta-farol', 'suedine-white', 'Off white · Oversized Suedine', true),
  ('acosta-farol', 'suedine-gray', 'Cinza · Oversized Suedine', true),
  ('acosta-farol', 'tshirt-black', 'Preta · T-shirt', true),
  ('acosta-farol', 'tshirt-white', 'Off white · T-shirt', true)
on conflict (product_id, base) do update set color = excluded.color, active = true;

-- 4) Preço de venda editável no admin
create or replace function public.admin_set_product_price(p_product_id text, p_price_cents integer)
returns void language plpgsql security definer set search_path = '' as $$
declare v_base integer;
begin
  perform private.require_admin();
  if p_price_cents is null or p_price_cents not between 100 and 10000000 then
    raise exception 'Preço de venda inválido.' using errcode = '22023';
  end if;
  select f.brand_base_cents into v_base from private.product_finance f where f.product_id = p_product_id;
  if v_base is not null and v_base > p_price_cents then
    raise exception 'O preço de venda não pode ficar abaixo do preço base da marca.' using errcode = '22023';
  end if;
  update public.products set price_cents = p_price_cents,
    compare_at_cents = case when compare_at_cents > p_price_cents then compare_at_cents end
  where id = p_product_id;
  if not found then raise exception 'Peça não encontrada.' using errcode = '22023'; end if;
end;
$$;
revoke all on function public.admin_set_product_price(text, integer) from public, anon;
grant execute on function public.admin_set_product_price(text, integer) to authenticated;

commit;
