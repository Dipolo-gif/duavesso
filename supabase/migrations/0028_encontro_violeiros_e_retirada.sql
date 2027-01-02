-- 0028 · Pedidos normais para o Encontro de Violeiros (duavesso.co/laialaia) e retirada na A Costa.
--
-- 1) Duas entregas novas, sem frete:
--      'retirada' → "Retirar no local · A Costa Store" (só peças da A Costa)
--      'evento'   → "Receber no Encontro de Violeiros de Fortaleza" (só a coleção do Encontro)
--    Nelas não há endereço: CEP, cidade e endereço ficam vazios e o WhatsApp é obrigatório.
-- 2) Coleção Laia Laia do Encontro: Marble Line (R$ 129,90, petróleo e fogo) e Marble Heavy (R$ 99,90, azul claro, preta e marrom).
--    Cada peça guarda a arte escolhida e o lugar; o pedido guarda o texto e até 4 imagens.
-- 3) As imagens sobem para o bucket privado "designs" (agora aceita PNG); o admin pode abrir.
-- Pode ser aplicada de novo: não mexe no preço das peças se elas já existirem.

begin;

-- 1) Pedido sem endereço nas entregas locais ---------------------------------------------------
alter table public.orders alter column cep drop not null;
alter table public.orders alter column city drop not null;
alter table public.orders alter column address drop not null;
alter table public.orders drop constraint if exists orders_address_required;
alter table public.orders add constraint orders_address_required
  check (shipping in ('retirada', 'evento') or (cep is not null and city is not null and address is not null));
alter table public.orders drop constraint if exists orders_shipping_check;
alter table public.orders add constraint orders_shipping_check
  check (shipping in ('standard', 'express', 'retirada', 'evento') or shipping ~ '^me:[0-9]{1,5}$');
alter table public.orders add column if not exists notes text check (notes is null or char_length(notes) <= 2000);
alter table public.orders add column if not exists attachments jsonb
  check (attachments is null or (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 4));

-- 2) Coleção do Encontro de Violeiros ------------------------------------------------------------
insert into public.products (id, name, category, color, base, price_cents, compare_at_cents, tag, graphic, graphic_class,
                             description, print, fabric, finish, fit, care, sort_order, active, brand_slug) values
  ('laialaia-line', 'Marble Line · Laia Laia', 'graphic', 'Petróleo', 'petroleo', 12990, null, 'ENCONTRO DE VIOLEIROS', '', '',
   'Coleção Laia Laia do Encontro de Violeiros em Fortaleza: o violão no peito e o quadrinho Laia Laia nas costas, ou a sua arte.',
   'DTF têxtil aplicado com prensa térmica', '100% algodão, malha fio 20.1 penteado, 220 g', 'Lavagem marmorizada Frost e pré-lavada: não encolhe',
   'Oversized, com caimento amplo', 'Lavar do avesso, em água fria. Secar à sombra.', 90, true, null),
  ('laialaia-heavy', 'Marble Heavy · Laia Laia', 'graphic', 'Azul claro', 'azul-claro', 9990, null, 'ENCONTRO DE VIOLEIROS', '', '',
   'Coleção Laia Laia do Encontro de Violeiros em Fortaleza: o violão no peito e o quadrinho Laia Laia nas costas, ou a sua arte.',
   'DTF têxtil aplicado com prensa térmica', '100% algodão, malha fio 20.1 penteado, 220 g', 'Lavagem marmorizada e pré-lavada: não encolhe',
   'Oversized, com caimento amplo', 'Lavar do avesso, em água fria. Secar à sombra.', 91, true, null)
on conflict (id) do update set
  name = excluded.name, category = excluded.category, color = excluded.color, base = excluded.base, tag = excluded.tag,
  description = excluded.description, print = excluded.print, fabric = excluded.fabric, finish = excluded.finish,
  fit = excluded.fit, care = excluded.care, active = true;

-- Cores, todas marmorizadas: Marble Line em petróleo e fogo; Marble Heavy em azul claro, preta e marrom
update public.product_variants set active = false
where (product_id = 'laialaia-line' and base not in ('petroleo', 'fogo'))
   or (product_id = 'laialaia-heavy' and base not in ('azul-claro', 'preto', 'marrom'));
insert into public.product_variants (product_id, base, color, active) values
  ('laialaia-line', 'petroleo', 'Petróleo', true), ('laialaia-line', 'fogo', 'Fogo', true),
  ('laialaia-heavy', 'azul-claro', 'Azul claro', true), ('laialaia-heavy', 'preto', 'Preta', true),
  ('laialaia-heavy', 'marrom', 'Marrom', true)
on conflict (product_id, base) do update set color = excluded.color, active = true;

-- 3) Imagens do pedido no bucket "designs" -------------------------------------------------------
update storage.buckets set allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'] where id = 'designs';

drop policy if exists "anon uploads designs into uuid folders" on storage.objects;
create policy "anon uploads designs into uuid folders" on storage.objects
  for insert to anon
  with check (
    bucket_id = 'designs'
    and array_length(storage.foldername(name), 1) = 1
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and storage.filename(name) in ('preview.jpg', 'art.webp', 'ref.webp', 'ref.jpg', 'ref.png')
    and private.designs_upload_allowed()
  );
drop policy if exists "users upload designs into uuid folders" on storage.objects;
create policy "users upload designs into uuid folders" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'designs'
    and array_length(storage.foldername(name), 1) = 1
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and storage.filename(name) in ('preview.jpg', 'art.webp', 'ref.webp', 'ref.jpg', 'ref.png')
    and private.designs_upload_allowed()
  );
drop policy if exists "admin reads designs" on storage.objects;
create policy "admin reads designs" on storage.objects for select to authenticated
  using (bucket_id = 'designs' and public.is_admin());

-- 4) place_order com as entregas locais ---------------------------------------------------------
create or replace function public.place_order(
  p_customer jsonb,
  p_shipping text,
  p_payment text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings jsonb;
  v_item jsonb;
  v_product public.products%rowtype;
  v_kind text;
  v_qty integer;
  v_price integer;
  v_base text;
  v_color text;
  v_subtotal integer := 0;
  v_count integer := 0;
  v_delivery integer;
  v_discount integer := 0;
  v_promo integer := 0;
  v_coupon text;
  v_coupon_message text;
  v_installments integer := 1;
  v_order_id bigint;
  v_code text;
  v_email text;
  v_design jsonb;
  v_user uuid := (select auth.uid());
  v_uf text := nullif(upper(trim(coalesce(p_customer->>'uf', ''))), '');
  v_cpf text := nullif(regexp_replace(coalesce(p_customer->>'cpf', ''), '[^0-9]', '', 'g'), '');
  v_phone text := nullif(regexp_replace(coalesce(p_customer->>'phone', ''), '[^0-9]', '', 'g'), '');
  v_district text := nullif(trim(coalesce(p_customer->>'district', '')), '');
  v_me boolean := p_shipping ~ '^me:[0-9]{1,5}$';
  v_quote private.shipping_quotes%rowtype;
  v_option jsonb;
  v_cheapest integer;
  v_pickup boolean := p_shipping = 'retirada';
  v_event boolean := p_shipping = 'evento';
  v_local boolean := p_shipping in ('retirada', 'evento');
  v_notes text := nullif(trim(coalesce(p_customer->>'notes', '')), '');
  v_att jsonb := coalesce(p_customer->'attachments', '[]'::jsonb);
  v_event_items integer := 0;
  v_item_design jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'Sacola vazia ou inválida.' using errcode = '22023';
  end if;
  if p_shipping is null or (p_shipping not in ('standard', 'express', 'retirada', 'evento') and not v_me) then
    raise exception 'Entrega inválida.' using errcode = '22023';
  end if;
  if p_payment is null or p_payment not in ('Pix', 'Cartão', 'Boleto') then
    raise exception 'Pagamento inválido.' using errcode = '22023';
  end if;
  if v_uf is not null and v_uf !~ '^[A-Z]{2}$' then
    raise exception 'UF inválida.' using errcode = '22023';
  end if;
  if v_cpf is not null and not public.cpf_valido(v_cpf) then
    raise exception 'CPF inválido. Confira os números.' using errcode = '22023';
  end if;
  if v_phone is not null and v_phone !~ '^[0-9]{10,11}$' then
    raise exception 'Telefone inválido. Use DDD + número.' using errcode = '22023';
  end if;
  if v_district is not null and char_length(v_district) not between 2 and 60 then
    raise exception 'Bairro inválido.' using errcode = '22023';
  end if;
  if v_me and (v_cpf is null or v_district is null) then
    raise exception 'Informe CPF e bairro: a transportadora pede esses dados na etiqueta.' using errcode = '22023';
  end if;
  -- Retirada na A Costa e entrega no Encontro: sem endereço, mas com WhatsApp para combinar
  if v_local and v_phone is null then
    raise exception 'Informe o WhatsApp com DDD para combinarmos a entrega.' using errcode = '22023';
  end if;
  -- Texto e imagens da personalização: só nos pedidos do Encontro de Violeiros
  if v_notes is not null and (not v_event or char_length(v_notes) > 2000) then
    raise exception 'Texto do pedido inválido.' using errcode = '22023';
  end if;
  if jsonb_typeof(v_att) is distinct from 'array' or jsonb_array_length(v_att) > 4
     or (jsonb_array_length(v_att) > 0 and not v_event)
     or exists (select 1 from jsonb_array_elements(v_att) x
                where jsonb_typeof(x) <> 'string' or (x #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/ref\.(webp|jpg|png)$') then
    raise exception 'Imagens do pedido inválidas.' using errcode = '22023';
  end if;

  select jsonb_object_agg(key, value) into v_settings from public.store_settings;

  if p_payment = 'Cartão' and coalesce(p_customer->>'installments', '') <> '' then
    if (p_customer->>'installments') !~ '^[0-9]{1,2}$'
       or (p_customer->>'installments')::integer not between 1 and coalesce((v_settings->>'max_installments')::integer, 3) then
      raise exception 'Parcelamento inválido.' using errcode = '22023';
    end if;
    v_installments := (p_customer->>'installments')::integer;
  end if;

  v_email := lower(trim(p_customer->>'email'));
  if v_user is not null then
    select lower(email) into v_email from auth.users where id = v_user;
  end if;
  if (select count(*) from public.orders
      where customer_email = v_email and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Muitos pedidos em pouco tempo. Tente novamente mais tarde.' using errcode = '53400';
  end if;

  v_code := 'AV-' || upper(to_hex((extract(epoch from clock_timestamp()) * 1000)::bigint)) || '-'
            || upper(substr(md5(gen_random_uuid()::text), 1, 8));

  insert into public.orders (code, payment, shipping, subtotal_cents, delivery_cents, total_cents,
                             customer_name, customer_email, cep, city, address, uf, user_id, installments,
                             cpf, phone, district, notes, attachments)
  values (v_code, p_payment, p_shipping, 0, 0, 0,
          trim(p_customer->>'name'), v_email,
          case when v_local then null else trim(p_customer->>'cep') end,
          case when v_local then null else trim(p_customer->>'city') end,
          case when v_local then null else trim(p_customer->>'address') end,
          case when v_local then null else v_uf end, v_user, v_installments,
          v_cpf, v_phone, case when v_local then null else v_district end,
          v_notes, case when jsonb_array_length(v_att) > 0 then v_att end)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_kind := v_item->>'kind';
    v_qty := case when (v_item->>'qty') ~ '^[0-9]{1,3}$' then (v_item->>'qty')::integer end;
    if v_qty is null or v_qty < 1 or v_qty > 10 then
      raise exception 'Quantidade inválida.' using errcode = '22023';
    end if;

    if v_kind = 'catalog' then
      select * into v_product from public.products where id = v_item->>'product_id' and active;
      if not found then
        raise exception 'Produto indisponível: %', v_item->>'product_id' using errcode = '22023';
      end if;
      v_price := v_product.price_cents;
      v_base := coalesce(nullif(v_item->>'base', ''), v_product.base);
      select color into v_color from public.product_variants
      where product_id = v_product.id and base = v_base and active;
      if not found then
        if v_base <> v_product.base then
          raise exception 'Cor indisponível para este produto.' using errcode = '22023';
        end if;
        v_color := v_product.color;
      end if;
      v_item_design := null;
      if v_product.id like 'laialaia-%' then
        -- Coleção do Encontro: qual arte vai e onde
        v_event_items := v_event_items + 1;
        if coalesce(v_item->'design'->>'arte', '') not in ('evento', 'minha', 'ambas')
           or coalesce(v_item->'design'->>'lugar', '') not in ('frente', 'costas', 'ambos') then
          raise exception 'Escolha a estampa e o lugar de cada peça.' using errcode = '22023';
        end if;
        v_item_design := jsonb_build_object('arte', v_item->'design'->>'arte', 'lugar', v_item->'design'->>'lugar');
      elsif v_event then
        raise exception 'Receber no Encontro vale só para a coleção do Encontro de Violeiros.' using errcode = '22023';
      end if;
      if v_pickup and v_product.brand_slug is distinct from 'acosta' then
        raise exception 'Retirar no local vale só para as peças da A Costa Store.' using errcode = '22023';
      end if;
      insert into public.order_items (order_id, product_id, kind, name, base, color, size, qty, unit_price_cents, design)
      values (v_order_id, v_product.id, 'catalog', v_product.name, v_base, v_color, v_item->>'size', v_qty, v_price, v_item_design);
    elsif v_kind in ('custom', 'brief') then
      if v_local then
        raise exception 'Peças do estúdio não entram na retirada nem na entrega no Encontro.' using errcode = '22023';
      end if;
      v_price := case v_kind when 'brief' then (v_settings->>'custom_brief_cents')::integer
                                          else (v_settings->>'custom_create_cents')::integer end;
      v_design := coalesce(v_item->'design', '{}'::jsonb);
      if v_kind = 'brief' and char_length(coalesce(v_design->>'brief', '')) < 10 then
        raise exception 'Descreva a estampa com pelo menos 10 caracteres.' using errcode = '22023';
      end if;
      if jsonb_typeof(v_design) <> 'object' or pg_column_size(v_design) > 4096 then
        raise exception 'Personalização inválida.' using errcode = '22023';
      end if;
      insert into public.order_items (order_id, kind, name, base, size, qty, unit_price_cents, design, preview_path, image_path)
      values (v_order_id, v_kind,
              case v_kind when 'brief' then 'Sua camiseta · Estampa sob medida' else 'Sua camiseta · Studio' end,
              v_item->>'base', v_item->>'size', v_qty, v_price, v_design,
              v_item->>'preview_path', v_item->>'image_path');
    else
      raise exception 'Item inválido.' using errcode = '22023';
    end if;

    v_subtotal := v_subtotal + v_price * v_qty;
    v_count := v_count + v_qty;
  end loop;

  if v_event_items > 0 and not v_event then
    raise exception 'As peças do Encontro de Violeiros são entregues no evento. Finalize elas num pedido separado.' using errcode = '22023';
  end if;

  if v_subtotal >= coalesce(private.promo_min('cheapest_free'), 2147483647) then
    select min(unit_price_cents) into v_promo from public.order_items where order_id = v_order_id;
  end if;

  if nullif(trim(coalesce(p_customer->>'coupon', '')), '') is not null then
    perform 1 from public.coupons where code = upper(trim(p_customer->>'coupon')) for update;
    select d.discount, d.code, d.message into v_discount, v_coupon, v_coupon_message
    from private.coupon_discount(p_customer->>'coupon', v_subtotal - v_promo) d;
    if v_coupon is null then
      raise exception '%', v_coupon_message using errcode = '22023';
    end if;
    update public.coupons set uses = uses + 1 where code = v_coupon;
  end if;

  -- Frete
  if v_local then
    v_delivery := 0;
    update public.orders
    set shipping_label = case when v_pickup then 'Retirar no local · A Costa Store'
                              else 'Receber no Encontro de Violeiros de Fortaleza' end
    where id = v_order_id;
  elsif v_me then
    -- Cotação do servidor: mesmo CEP e mesma quantidade de peças, feita há menos de 6 horas
    if coalesce(p_customer->>'quote_id', '') !~ '^[0-9a-f-]{36}$' then
      raise exception 'Frete desatualizado. Calcule o frete de novo.' using errcode = '22023';
    end if;
    select * into v_quote from private.shipping_quotes
    where id = (p_customer->>'quote_id')::uuid and created_at > now() - interval '6 hours';
    if not found or v_quote.cep <> regexp_replace(coalesce(p_customer->>'cep', ''), '[^0-9]', '', 'g')
       or v_quote.pieces <> v_count then
      raise exception 'Frete desatualizado. Calcule o frete de novo.' using errcode = '22023';
    end if;
    select o into v_option from jsonb_array_elements(v_quote.options) o where o->>'id' = substr(p_shipping, 4);
    if v_option is null then
      raise exception 'Opção de entrega indisponível. Calcule o frete de novo.' using errcode = '22023';
    end if;
    select min((o->>'price_cents')::integer) into v_cheapest from jsonb_array_elements(v_quote.options) o;
    v_delivery := case
      when (v_option->>'price_cents')::integer = v_cheapest
           and v_subtotal - v_promo - v_discount >= coalesce(private.promo_min('free_shipping'), 2147483647) then 0
      else (v_option->>'price_cents')::integer end;
    update public.orders
    set shipping_label = v_option->>'label',
        shipping_days = case when (v_option->>'days') ~ '^[0-9]{1,2}$' then (v_option->>'days')::smallint end,
        shipping_package = jsonb_build_object('volumes', v_option->'package',
                                              'price_cents', (v_option->>'price_cents')::integer)
    where id = v_order_id;
  else
    v_delivery := case
      when p_shipping = 'express' then (v_settings->>'shipping_express_cents')::integer
      when v_subtotal - v_promo - v_discount >= coalesce(private.promo_min('free_shipping'), 2147483647) then 0
      else (v_settings->>'shipping_standard_cents')::integer end;
  end if;

  update public.orders
  set subtotal_cents = v_subtotal, promo_discount_cents = v_promo, discount_cents = v_promo + v_discount,
      coupon_code = v_coupon, delivery_cents = v_delivery, total_cents = v_subtotal - v_promo - v_discount + v_delivery
  where id = v_order_id;

  if v_user is not null and v_local then
    update public.profiles
    set name = coalesce(nullif(trim(p_customer->>'name'), ''), name), phone = coalesce(v_phone, phone)
    where id = v_user;
  elsif v_user is not null then
    update public.profiles
    set name = coalesce(nullif(trim(p_customer->>'name'), ''), name),
        cep = trim(p_customer->>'cep'), city = trim(p_customer->>'city'), address = trim(p_customer->>'address'),
        state = coalesce(v_uf, state), phone = coalesce(v_phone, phone)
    where id = v_user;
  end if;

  return jsonb_build_object(
    'code', v_code, 'status', 'aguardando_pagamento', 'count', v_count,
    'subtotal_cents', v_subtotal, 'promo_discount_cents', v_promo, 'coupon_discount_cents', v_discount,
    'discount_cents', v_promo + v_discount, 'delivery_cents', v_delivery,
    'total_cents', v_subtotal - v_promo - v_discount + v_delivery, 'installments', v_installments
  );
end;
$$;

-- 5) O admin vê o texto, as imagens e a arte de cada peça --------------------------------------
create or replace function public.admin_list_orders(p_status text default null, p_search text default null,
                                                   p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_search text := nullif(lower(trim(coalesce(p_search, ''))), '');
begin
  perform private.require_admin();
  return jsonb_build_object(
    'counts', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from public.orders group by status) c), '{}'::jsonb),
    'orders', coalesce((
      select jsonb_agg(o.j order by o.created_at desc) from (
        select ord.created_at, jsonb_build_object(
          'code', ord.code, 'status', ord.status, 'created_at', ord.created_at, 'paid_at', ord.paid_at,
          'payment', ord.payment, 'installments', ord.installments, 'shipping', ord.shipping,
          'subtotal_cents', ord.subtotal_cents, 'delivery_cents', ord.delivery_cents,
          'discount_cents', ord.discount_cents + ord.promo_discount_cents, 'total_cents', ord.total_cents,
          'coupon_code', ord.coupon_code, 'customer_name', ord.customer_name, 'customer_email', ord.customer_email,
          'cep', ord.cep, 'city', ord.city, 'uf', ord.uf, 'address', ord.address,
          'district', ord.district, 'phone', ord.phone, 'cpf', ord.cpf,
          'shipping_label', ord.shipping_label, 'shipping_days', ord.shipping_days,
          'quoted_cents', (ord.shipping_package->>'price_cents')::integer,
          'me_order_id', ord.me_order_id, 'tracking_code', ord.tracking_code, 'label_url', ord.label_url,
          'shipped_at', ord.shipped_at, 'notes', ord.notes, 'attachments', ord.attachments,
          'pay', private.order_payment_info(ord.id),
          'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'kind', i.kind, 'base', i.base,
                    'color', i.color, 'size', i.size, 'qty', i.qty, 'unit_price_cents', i.unit_price_cents, 'product_id', i.product_id,
                    'design', case when i.kind = 'catalog' then i.design end) order by i.id)
                    from public.order_items i where i.order_id = ord.id), '[]'::jsonb),
          'events', coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'type', e.type, 'from', e.status_from,
                    'to', e.status_to, 'source', e.source) order by e.at)
                    from public.order_events e where e.order_id = ord.id), '[]'::jsonb)) as j
        from public.orders ord
        where (p_status is null or ord.status = p_status)
          and (v_search is null or lower(ord.code) like '%' || v_search || '%'
               or lower(ord.customer_name) like '%' || v_search || '%'
               or lower(ord.customer_email) like '%' || v_search || '%')
        order by ord.created_at desc
        limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0)
      ) o), '[]'::jsonb));
end;
$$;

commit;
