-- 0026 · E-mail de compra confirmada + página de acompanhamento do pedido
--
-- 1) orders.track_token: chave aleatória de cada pedido. O link duavesso.co/?pedido=<chave> mostra o básico
--    do pedido (situação, linha do tempo, peças, entrega, rastreio), sem e-mail, CPF nem endereço.
-- 2) public.track_order(chave): o que a página mostra (com limite por IP, como get_order).
-- 3) Pedido virou "pago" (pela InfinitePay ou pelo painel) → o banco avisa o site (/api/email, tipo
--    'pedido-pago', só com o código) e o site manda o e-mail de obrigado. Os dados só saem do banco
--    com a senha do servidor (email_order), e paid_email_sent_at garante um e-mail só por pedido.
-- 4) admin_save_label devolve a chave, para o e-mail de envio também levar o link.

begin;

-- 1) Chave de acompanhamento --------------------------------------------------------------------
alter table public.orders add column if not exists track_token text;
update public.orders set track_token = replace(gen_random_uuid()::text, '-', '') where track_token is null;
alter table public.orders alter column track_token set default replace(gen_random_uuid()::text, '-', '');
alter table public.orders alter column track_token set not null;
create unique index if not exists orders_track_token_idx on public.orders (track_token);
alter table public.orders add column if not exists paid_email_sent_at timestamptz;
-- pedidos que já estavam pagos não recebem e-mail atrasado
update public.orders set paid_email_sent_at = now()
where paid_email_sent_at is null and status in ('pago', 'em_producao', 'enviado', 'entregue');

-- 2) Página de acompanhamento --------------------------------------------------------------------
create or replace function public.track_order(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{32}$' then return null; end if;
  perform private.take_ip('consulta', 30, 3600);
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'created_at', o.created_at, 'paid_at', o.paid_at,
    'shipped_at', o.shipped_at, 'total_cents', o.total_cents, 'delivery_cents', o.delivery_cents,
    'payment', o.payment, 'installments', o.installments,
    'shipping', o.shipping, 'shipping_label', o.shipping_label, 'shipping_days', o.shipping_days,
    'tracking_code', o.tracking_code, 'city', o.city, 'uf', o.uf,
    'first_name', split_part(trim(o.customer_name), ' ', 1),
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'color', i.color, 'size', i.size,
              'qty', i.qty, 'unit_price_cents', i.unit_price_cents) order by i.id)
              from public.order_items i where i.order_id = o.id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'status', e.status_to) order by e.at)
              from public.order_events e where e.order_id = o.id and e.status_to is not null), '[]'::jsonb))
  into v from public.orders o where o.track_token = p_token;
  return v;
end;
$$;
revoke all on function public.track_order(text) from public;
grant execute on function public.track_order(text) to anon, authenticated;

-- get_order (código + e-mail, em "Meus pedidos") também devolve a chave: quem sabe os dois já é o dono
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
    'shipping_days', o.shipping_days, 'tracking_code', o.tracking_code, 'track_token', o.track_token,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'base', i.base, 'color', i.color, 'size', i.size,
                                                  'qty', i.qty, 'unit_price_cents', i.unit_price_cents) order by i.id)
              from public.order_items i where i.order_id = o.id)
  ) into v_result
  from public.orders o
  where o.code = upper(trim(p_code)) and o.customer_email = lower(trim(p_email));
  return v_result;
end;
$$;

-- 3) E-mail de compra confirmada ------------------------------------------------------------------
create or replace function private.order_email_hook(p_tipo text, p_code text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://duavesso.co/api/email',
    body := jsonb_build_object('tipo', p_tipo, 'code', p_code),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 5000);
exception when others then
  null;
end;
$$;
revoke all on function private.order_email_hook(text, text) from public, anon, authenticated;

create or replace function private.on_order_paid()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pago' and old.status is distinct from 'pago' and new.paid_email_sent_at is null then
    perform private.order_email_hook('pedido-pago', new.code);
  end if;
  return new;
exception when others then
  return new;
end;
$$;
drop trigger if exists orders_paid_email on public.orders;
create trigger orders_paid_email after update of status on public.orders
  for each row execute function private.on_order_paid();

-- Site: dados do e-mail. p_claim = true marca como enviado e só devolve na primeira vez.
create or replace function public.email_order(p_secret text, p_code text, p_claim boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  if not private.server_secret_ok(p_secret) then raise exception 'Não autorizado.' using errcode = '42501'; end if;
  if p_claim then
    update public.orders set paid_email_sent_at = now()
    where code = upper(trim(p_code)) and paid_email_sent_at is null
      and status in ('pago', 'em_producao', 'enviado', 'entregue')
    returning id into v_id;
  else
    select id into v_id from public.orders where code = upper(trim(p_code));
  end if;
  if v_id is null then return null; end if;
  return (select jsonb_build_object(
    'code', o.code, 'email', o.customer_email, 'name', o.customer_name, 'track_token', o.track_token,
    'payment', o.payment, 'installments', o.installments,
    'subtotal_cents', o.subtotal_cents, 'discount_cents', o.discount_cents, 'delivery_cents', o.delivery_cents,
    'total_cents', o.total_cents, 'shipping', o.shipping, 'shipping_label', o.shipping_label,
    'shipping_days', o.shipping_days, 'city', o.city, 'uf', o.uf,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'color', i.color, 'size', i.size,
              'qty', i.qty, 'unit_price_cents', i.unit_price_cents) order by i.id)
              from public.order_items i where i.order_id = o.id), '[]'::jsonb))
    from public.orders o where o.id = v_id);
end;
$$;
revoke all on function public.email_order(text, text, boolean) from public;
grant execute on function public.email_order(text, text, boolean) to anon, authenticated;

-- 4) admin_save_label devolve também a chave de acompanhamento -----------------------------------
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
                            'code', v_row.code, 'tracking', v_row.tracking_code, 'service', v_row.shipping_label,
                            'track_token', v_row.track_token);
end;
$$;

commit;
