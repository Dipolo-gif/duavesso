-- 0025 · Frete real pelo Melhor Envio + etiqueta no painel
--
-- 1) O pedido guarda o que a etiqueta precisa: CPF, telefone, bairro, serviço escolhido, caixa,
--    id do envio no Melhor Envio, rastreio e link da etiqueta.
-- 2) private.shipping_quotes: cotações feitas pelo servidor (/api/frete, com a senha do servidor).
--    O navegador só recebe o id; place_order usa o preço gravado aqui, nunca o que o navegador manda.
-- 3) place_order aceita entrega 'me:<id do serviço>' + quote_id. Frete grátis da promoção vale para a
--    opção mais barata da cotação. 'standard'/'express' continuam valendo (reserva, se o Melhor Envio cair).
-- 4) Remetente das etiquetas (admin), dados do pedido para etiqueta e gravação da etiqueta (admin).
-- 5) admin_list_orders e get_order mostram serviço e rastreio.

begin;

-- 1) Colunas novas do pedido ------------------------------------------------------------------
alter table public.orders add column if not exists cpf text check (cpf is null or cpf ~ '^[0-9]{11}$');
alter table public.orders add column if not exists phone text check (phone is null or phone ~ '^[0-9]{10,11}$');
alter table public.orders add column if not exists district text check (district is null or char_length(district) between 2 and 60);
alter table public.orders add column if not exists shipping_label text check (shipping_label is null or char_length(shipping_label) <= 60);
alter table public.orders add column if not exists shipping_days smallint check (shipping_days is null or shipping_days between 0 and 90);
alter table public.orders add column if not exists shipping_package jsonb;
alter table public.orders add column if not exists me_order_id text check (me_order_id is null or me_order_id ~ '^[A-Za-z0-9-]{8,60}$');
alter table public.orders add column if not exists tracking_code text check (tracking_code is null or tracking_code ~ '^[A-Za-z0-9-]{4,40}$');
alter table public.orders add column if not exists label_url text check (label_url is null or (label_url ~ '^https://[^[:space:]]+$' and char_length(label_url) <= 600));
alter table public.orders add column if not exists shipped_at timestamptz;

alter table public.orders drop constraint if exists orders_shipping_check;
alter table public.orders add constraint orders_shipping_check
  check (shipping in ('standard', 'express') or shipping ~ '^me:[0-9]{1,5}$');

-- 2) Cotações ---------------------------------------------------------------------------------
create table if not exists private.shipping_quotes (
  id uuid primary key default gen_random_uuid(),
  cep text not null check (cep ~ '^[0-9]{8}$'),
  pieces integer not null check (pieces between 1 and 300),
  goods_cents integer not null check (goods_cents >= 0),
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  created_at timestamptz not null default now()
);
create index if not exists shipping_quotes_created_idx on private.shipping_quotes (created_at);

-- options: [{id, label, price_cents, days, package:{height,width,length,weight}}]
create or replace function public.frete_salvar_cotacao(p_secret text, p_cep text, p_pieces integer,
                                                       p_goods_cents integer, p_options jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_opt jsonb;
begin
  if not private.server_secret_ok(p_secret) then raise exception 'Não autorizado.' using errcode = '42501'; end if;
  if jsonb_typeof(p_options) is distinct from 'array' or jsonb_array_length(p_options) not between 1 and 12 then
    raise exception 'Cotação inválida.' using errcode = '22023';
  end if;
  for v_opt in select * from jsonb_array_elements(p_options) loop
    if (v_opt->>'id') !~ '^[0-9]{1,5}$' or (v_opt->>'price_cents') !~ '^[0-9]{1,6}$'
       or char_length(coalesce(v_opt->>'label', '')) not between 2 and 60 then
      raise exception 'Cotação inválida.' using errcode = '22023';
    end if;
  end loop;
  delete from private.shipping_quotes where created_at < now() - interval '2 days';
  insert into private.shipping_quotes (cep, pieces, goods_cents, options)
  values (regexp_replace(p_cep, '[^0-9]', '', 'g'), p_pieces, p_goods_cents, p_options)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.frete_salvar_cotacao(text, text, integer, integer, jsonb) from public;
grant execute on function public.frete_salvar_cotacao(text, text, integer, integer, jsonb) to anon, authenticated;

-- 3) place_order (igual à 0014, mais o frete do Melhor Envio e os dados da etiqueta) -------------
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
begin
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'Sacola vazia ou inválida.' using errcode = '22023';
  end if;
  if p_shipping is null or (p_shipping not in ('standard', 'express') and not v_me) then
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
                             cpf, phone, district)
  values (v_code, p_payment, p_shipping, 0, 0, 0,
          trim(p_customer->>'name'), v_email, trim(p_customer->>'cep'),
          trim(p_customer->>'city'), trim(p_customer->>'address'), v_uf, v_user, v_installments,
          v_cpf, v_phone, v_district)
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
      insert into public.order_items (order_id, product_id, kind, name, base, color, size, qty, unit_price_cents)
      values (v_order_id, v_product.id, 'catalog', v_product.name, v_base, v_color, v_item->>'size', v_qty, v_price);
    elsif v_kind in ('custom', 'brief') then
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
  if v_me then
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

  if v_user is not null then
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

-- 4) Remetente e etiqueta (só admin) -----------------------------------------------------------
create table if not exists private.shipping_sender (
  id boolean primary key default true check (id),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create or replace function public.admin_shipping_sender()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select data from private.shipping_sender), '{}'::jsonb);
end;
$$;

-- {name, document (CPF ou CNPJ), phone, email, address, number, complement, district, city, uf, cep}
create or replace function public.admin_set_shipping_sender(p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_doc text := regexp_replace(coalesce(p_data->>'document', ''), '[^0-9]', '', 'g');
begin
  perform private.require_admin();
  if jsonb_typeof(p_data) is distinct from 'object' or pg_column_size(p_data) > 2048 then
    raise exception 'Dados inválidos.' using errcode = '22023';
  end if;
  if char_length(coalesce(p_data->>'name', '')) not between 3 and 80 then raise exception 'Informe o nome do remetente.' using errcode = '22023'; end if;
  if v_doc !~ '^([0-9]{11}|[0-9]{14})$' or (char_length(v_doc) = 11 and not public.cpf_valido(v_doc)) then
    raise exception 'CPF ou CNPJ do remetente inválido.' using errcode = '22023';
  end if;
  if regexp_replace(coalesce(p_data->>'phone', ''), '[^0-9]', '', 'g') !~ '^[0-9]{10,11}$' then raise exception 'Telefone do remetente inválido.' using errcode = '22023'; end if;
  if regexp_replace(coalesce(p_data->>'cep', ''), '[^0-9]', '', 'g') !~ '^[0-9]{8}$' then raise exception 'CEP do remetente inválido.' using errcode = '22023'; end if;
  if coalesce(p_data->>'uf', '') !~ '^[A-Z]{2}$' then raise exception 'UF do remetente inválida.' using errcode = '22023'; end if;
  if char_length(coalesce(p_data->>'address', '')) < 3 or coalesce(p_data->>'number', '') = ''
     or char_length(coalesce(p_data->>'district', '')) < 2 or char_length(coalesce(p_data->>'city', '')) < 2 then
    raise exception 'Preencha rua, número, bairro e cidade do remetente.' using errcode = '22023';
  end if;
  insert into private.shipping_sender (id, data, updated_at)
  values (true, p_data || jsonb_build_object('document', v_doc,
          'phone', regexp_replace(p_data->>'phone', '[^0-9]', '', 'g'),
          'cep', regexp_replace(p_data->>'cep', '[^0-9]', '', 'g')), now())
  on conflict (id) do update set data = excluded.data, updated_at = now();
end;
$$;

-- Tudo o que o servidor precisa para montar a etiqueta do pedido
create or replace function public.admin_order_for_label(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  perform private.require_admin();
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'shipping', o.shipping, 'shipping_label', o.shipping_label,
    'package', o.shipping_package, 'me_order_id', o.me_order_id, 'tracking_code', o.tracking_code,
    'label_url', o.label_url, 'shipped_at', o.shipped_at,
    'name', o.customer_name, 'email', o.customer_email, 'cpf', o.cpf, 'phone', o.phone,
    'cep', o.cep, 'city', o.city, 'uf', o.uf, 'address', o.address, 'district', o.district,
    'subtotal_cents', o.subtotal_cents,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size, 'qty', i.qty,
              'unit_price_cents', i.unit_price_cents) order by i.id) from public.order_items i where i.order_id = o.id), '[]'::jsonb),
    'sender', coalesce((select s.data from private.shipping_sender s), '{}'::jsonb))
  into v from public.orders o where o.code = upper(trim(p_code));
  if v is null then raise exception 'Pedido não encontrado.' using errcode = '22023'; end if;
  return v;
end;
$$;

-- Grava o andamento da etiqueta. p_sent = true marca como enviado (uma vez) e devolve first = true
-- só na primeira vez, para o e-mail de rastreio sair uma vez só.
create or replace function public.admin_save_label(p_code text, p_me_order_id text, p_tracking text,
                                                   p_label_url text, p_sent boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_first boolean := false; v_row public.orders%rowtype;
begin
  perform private.require_admin();
  perform set_config('app.event_source', 'melhor_envio', true);
  update public.orders
  set me_order_id = coalesce(nullif(p_me_order_id, ''), me_order_id),
      tracking_code = coalesce(nullif(p_tracking, ''), tracking_code),
      label_url = coalesce(nullif(p_label_url, ''), label_url)
  where code = upper(trim(p_code))
  returning * into v_row;
  if not found then raise exception 'Pedido não encontrado.' using errcode = '22023'; end if;
  if p_sent and v_row.shipped_at is null then
    update public.orders
    set shipped_at = now(), status = case when status in ('pago', 'em_producao') then 'enviado' else status end
    where id = v_row.id;
    v_first := true;
  end if;
  return jsonb_build_object('first', v_first, 'email', v_row.customer_email, 'name', v_row.customer_name,
                            'code', v_row.code, 'tracking', v_row.tracking_code, 'service', v_row.shipping_label);
end;
$$;

revoke all on function public.admin_shipping_sender() from public, anon;
revoke all on function public.admin_set_shipping_sender(jsonb) from public, anon;
revoke all on function public.admin_order_for_label(text) from public, anon;
revoke all on function public.admin_save_label(text, text, text, text, boolean) from public, anon;
grant execute on function public.admin_shipping_sender() to authenticated;
grant execute on function public.admin_set_shipping_sender(jsonb) to authenticated;
grant execute on function public.admin_order_for_label(text) to authenticated;
grant execute on function public.admin_save_label(text, text, text, text, boolean) to authenticated;

-- 5) Listas mostram serviço e rastreio ---------------------------------------------------------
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
          'shipped_at', ord.shipped_at,
          'pay', private.order_payment_info(ord.id),
          'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'kind', i.kind, 'base', i.base,
                    'color', i.color, 'size', i.size, 'qty', i.qty, 'unit_price_cents', i.unit_price_cents) order by i.id)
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

create or replace function public.get_order(p_code text, p_email text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_result jsonb;
begin
  perform private.take_ip('consulta', 30, 3600);
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'created_at', o.created_at,
    'total_cents', o.total_cents, 'payment', o.payment, 'installments', o.installments,
    'paid_at', o.paid_at, 'shipping', o.shipping, 'shipping_label', o.shipping_label,
    'shipping_days', o.shipping_days, 'tracking_code', o.tracking_code,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'base', i.base, 'color', i.color, 'size', i.size,
                                                  'qty', i.qty, 'unit_price_cents', i.unit_price_cents) order by i.id)
              from public.order_items i where i.order_id = o.id)
  ) into v_result
  from public.orders o
  where o.code = upper(trim(p_code)) and o.customer_email = lower(trim(p_email));
  return v_result;
end;
$$;

commit;
