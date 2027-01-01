-- Pagamento pela InfinitePay entra sozinho no pedido.
--
-- Quando a InfinitePay confirma (na volta do cliente ou pelo webhook), a função do site
-- (api/pagamento.js, na Vercel) confere o pagamento na própria InfinitePay e chama
-- public.infinitepay_registrar_pagamento. A função:
--   * só aceita quem tem a senha do servidor (guardada aqui só como hash SHA-256);
--   * marca o pedido como "pago" e grava como foi pago: Pix ou cartão, parcelas, valor,
--     comprovante e o código da transação;
--   * pode ser chamada de novo para o mesmo pagamento sem duplicar nada.

-- 1) Senha do servidor (só o hash; a senha fica na variável PAGAMENTO_SEGREDO da Vercel)
create table if not exists private.app_secrets (
  name text primary key,
  sha256_hex text not null check (sha256_hex ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now()
);
alter table private.app_secrets enable row level security;
insert into private.app_secrets (name, sha256_hex)
values ('pagamento', 'b995f6bc702296ccc54a3244c6336abc9329a1fbbc3b97f2d8a3664ad6b9a577')
on conflict (name) do update set sha256_hex = excluded.sha256_hex, updated_at = now();

-- 2) Detalhes do pagamento de verdade
alter table public.payment_attempts add column if not exists installments smallint check (installments between 1 and 12);
alter table public.payment_attempts add column if not exists paid_cents integer check (paid_cents >= 0);
alter table public.payment_attempts add column if not exists receipt_url text
  check (receipt_url is null or (receipt_url ~ '^https://' and char_length(receipt_url) <= 300));

-- 3) Registro do pagamento (chamado só pelo servidor do site)
create or replace function public.infinitepay_registrar_pagamento(
  p_secret text, p_code text, p_method text, p_installments integer,
  p_amount_cents integer, p_paid_cents integer, p_transaction_nsu text, p_receipt_url text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_hash text;
  v_order public.orders%rowtype;
  v_method text;
  v_inst integer := greatest(1, least(coalesce(p_installments, 1), 12));
  v_receipt text := case when p_receipt_url ~ '^https://' and char_length(p_receipt_url) <= 300 then p_receipt_url end;
begin
  select sha256_hex into v_hash from private.app_secrets where name = 'pagamento';
  if v_hash is null or p_secret is null
     or encode(pg_catalog.sha256(convert_to(p_secret, 'UTF8')), 'hex') <> v_hash then
    raise exception 'Não autorizado.' using errcode = '42501';
  end if;

  v_method := case lower(coalesce(p_method, '')) when 'pix' then 'Pix' when 'credit_card' then 'Cartão'
                when 'debit_card' then 'Cartão' else null end;
  if v_method is null then raise exception 'Forma de pagamento desconhecida.' using errcode = '22023'; end if;
  if v_method = 'Pix' then v_inst := 1; end if;
  if coalesce(p_transaction_nsu, '') = '' or char_length(p_transaction_nsu) > 120 then
    raise exception 'Transação inválida.' using errcode = '22023';
  end if;

  select * into v_order from public.orders where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Pedido não encontrado.' using errcode = '22023'; end if;
  if greatest(coalesce(p_amount_cents, 0), coalesce(p_paid_cents, 0)) < v_order.total_cents then
    raise exception 'Valor pago menor que o do pedido.' using errcode = '22023';
  end if;

  -- Já registrado? Não faz nada de novo.
  if exists (select 1 from public.payment_attempts where provider_payment_id = 'infinitepay:' || p_transaction_nsu) then
    return jsonb_build_object('ok', true, 'status', v_order.status, 'repetido', true);
  end if;

  insert into public.payment_attempts (order_id, provider, method, amount_cents, provider_payment_id, status,
                                       provider_status, installments, paid_cents, receipt_url)
  values (v_order.id, 'infinitepay', v_method, greatest(v_order.total_cents, 1), 'infinitepay:' || p_transaction_nsu,
          'approved', 'paid', v_inst, coalesce(p_paid_cents, p_amount_cents), v_receipt);

  insert into public.order_events (order_id, type, source, detail)
  values (v_order.id, 'payment_approved', 'infinitepay',
          jsonb_build_object('method', v_method, 'installments', v_inst, 'paid_cents', coalesce(p_paid_cents, p_amount_cents),
                             'receipt_url', v_receipt));

  if v_order.status = 'aguardando_pagamento' then
    perform set_config('app.event_source', 'infinitepay', true);
    update public.orders set status = 'pago', payment = v_method, installments = v_inst where id = v_order.id;
    return jsonb_build_object('ok', true, 'status', 'pago');
  end if;
  -- Pedido já andou (ou foi cancelado): guarda o pagamento e deixa o status para a equipe decidir.
  return jsonb_build_object('ok', true, 'status', v_order.status);
end;
$$;
revoke all on function public.infinitepay_registrar_pagamento(text, text, text, integer, integer, integer, text, text) from public;
grant execute on function public.infinitepay_registrar_pagamento(text, text, text, integer, integer, integer, text, text) to anon, authenticated;

-- 4) Como foi pago, para o painel e para o cliente
create or replace function private.order_payment_info(p_order_id bigint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('provider', a.provider, 'method', a.method, 'installments', coalesce(a.installments, 1),
                            'paid_cents', coalesce(a.paid_cents, a.amount_cents), 'receipt_url', a.receipt_url,
                            'at', a.created_at)
  from public.payment_attempts a
  where a.order_id = p_order_id and a.status = 'approved'
  order by a.created_at desc limit 1
$$;
revoke all on function private.order_payment_info(bigint) from public, anon, authenticated;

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
    'paid_at', o.paid_at, 'shipping', o.shipping,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'base', i.base, 'color', i.color, 'size', i.size,
                                                  'qty', i.qty, 'unit_price_cents', i.unit_price_cents) order by i.id)
              from public.order_items i where i.order_id = o.id)
  ) into v_result
  from public.orders o
  where o.code = upper(trim(p_code)) and o.customer_email = lower(trim(p_email));
  return v_result;
end;
$$;
