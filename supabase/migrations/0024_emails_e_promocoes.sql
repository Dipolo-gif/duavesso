-- E-mails da Duavesso: aceite de promoções (LGPD) e boas-vindas automático.
--
-- * Cada conta tem uma linha em public.email_preferences: se aceitou receber promoções,
--   quando e de onde (cadastro, Minha conta, rodapé).
-- * Quando o e-mail de uma conta é confirmado (ou a pessoa entra com Google), o banco avisa o
--   site (pg_net → https://duavesso.co/api/email). O site confere aqui, com a senha do servidor,
--   e manda o e-mail de boas-vindas uma vez só. Quem aceitou promoções entra na lista do Resend.
-- * Quando alguém liga ou desliga as promoções, o banco avisa o site do mesmo jeito.
-- O aviso só leva o id da conta: nenhum dado pessoal sai do banco sem a senha do servidor.

create extension if not exists pg_net with schema extensions;

create table if not exists public.email_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  marketing boolean not null default false,
  marketing_source text check (marketing_source in ('cadastro', 'conta', 'rodape', 'google')),
  marketing_updated_at timestamptz,
  welcome_sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.email_preferences enable row level security; -- só pelas funções abaixo

-- Conta nova: guarda o aceite marcado no cadastro (raw_user_meta_data.marketing = true)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_mkt boolean := coalesce((new.raw_user_meta_data->>'marketing')::boolean, false);
begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name', ''), 80))
  on conflict (id) do nothing;
  insert into public.email_preferences (user_id, marketing, marketing_source, marketing_updated_at)
  values (new.id, v_mkt, case when v_mkt then 'cadastro' end, case when v_mkt then now() end)
  on conflict (user_id) do nothing;
  return new;
exception when others then
  return new; -- nunca impedir a criação da conta
end;
$$;

-- Contas que já existiam ganham a linha (sem promoções: ninguém aceitou ainda)
insert into public.email_preferences (user_id, welcome_sent_at)
select u.id, now() from auth.users u
on conflict (user_id) do nothing;

-- Aviso para o site (não trava nada se o site estiver fora)
create or replace function private.email_hook(p_tipo text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://duavesso.co/api/email',
    body := jsonb_build_object('tipo', p_tipo, 'user_id', p_user),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 5000);
exception when others then
  null;
end;
$$;
revoke all on function private.email_hook(text, uuid) from public, anon, authenticated;

-- E-mail confirmado (ou conta Google, que já nasce confirmada) → boas-vindas
create or replace function private.on_email_confirmed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    perform private.email_hook('boas-vindas', new.id);
  end if;
  return new;
exception when others then
  return new;
end;
$$;
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed after insert or update of email_confirmed_at on auth.users
  for each row execute function private.on_email_confirmed();

-- Promoções ligadas/desligadas → atualiza a lista no Resend
create or replace function private.on_marketing_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.marketing is distinct from old.marketing and new.welcome_sent_at is not null then
    perform private.email_hook('promocoes', new.user_id);
  end if;
  return new;
end;
$$;
drop trigger if exists email_preferences_marketing on public.email_preferences;
create trigger email_preferences_marketing after update of marketing on public.email_preferences
  for each row execute function private.on_marketing_changed();

-- Senha do servidor (mesma da migração 0023)
create or replace function private.server_secret_ok(p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_secret is not null and exists (
    select 1 from private.app_secrets
    where name = 'pagamento' and sha256_hex = encode(pg_catalog.sha256(convert_to(p_secret, 'UTF8')), 'hex'))
$$;
revoke all on function private.server_secret_ok(text) from public, anon, authenticated;

-- Site: pega os dados para o e-mail. p_claim_welcome = true marca o boas-vindas como enviado
-- (só devolve se ainda não foi e se o e-mail está confirmado), para nunca mandar duas vezes.
create or replace function public.email_contact(p_secret text, p_user uuid, p_claim_welcome boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not private.server_secret_ok(p_secret) then raise exception 'Não autorizado.' using errcode = '42501'; end if;
  if p_claim_welcome then
    update public.email_preferences set welcome_sent_at = now()
    where user_id = p_user and welcome_sent_at is null
      and exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null);
    if not found then return null; end if;
  end if;
  select jsonb_build_object('email', lower(u.email), 'name', coalesce(pr.name, ''), 'marketing', coalesce(ep.marketing, false))
    into v
  from auth.users u
  left join public.profiles pr on pr.id = u.id
  left join public.email_preferences ep on ep.user_id = u.id
  where u.id = p_user;
  return v;
end;
$$;
revoke all on function public.email_contact(text, uuid, boolean) from public;
grant execute on function public.email_contact(text, uuid, boolean) to anon, authenticated;

-- Minha conta: ver e mudar a preferência de promoções
create or replace function public.my_email_preferences()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('marketing', coalesce(ep.marketing, false), 'updated_at', ep.marketing_updated_at)
  from (select (select auth.uid()) as id) me
  left join public.email_preferences ep on ep.user_id = me.id
$$;
revoke all on function public.my_email_preferences() from public, anon;
grant execute on function public.my_email_preferences() to authenticated;

create or replace function public.set_my_marketing(p_on boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  insert into public.email_preferences (user_id, marketing, marketing_source, marketing_updated_at, welcome_sent_at)
  values (v_user, coalesce(p_on, false), 'conta', now(), now())
  on conflict (user_id) do update set marketing = excluded.marketing, marketing_source = 'conta', marketing_updated_at = now();
  return jsonb_build_object('marketing', coalesce(p_on, false));
end;
$$;
revoke all on function public.set_my_marketing(boolean) from public, anon;
grant execute on function public.set_my_marketing(boolean) to authenticated;

-- Rodapé (newsletter sem conta): o site confere se o e-mail está mesmo inscrito antes de pôr na lista
create or replace function public.email_newsletter_check(p_secret text, p_email text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.server_secret_ok(p_secret) then raise exception 'Não autorizado.' using errcode = '42501'; end if;
  return exists (select 1 from public.newsletter_subscribers where email = lower(trim(p_email)));
end;
$$;
revoke all on function public.email_newsletter_check(text, text) from public;
grant execute on function public.email_newsletter_check(text, text) to anon, authenticated;

create or replace function private.on_newsletter_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://duavesso.co/api/email',
    body := jsonb_build_object('tipo', 'rodape', 'email', new.email),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 5000);
  return new;
exception when others then
  return new;
end;
$$;
drop trigger if exists newsletter_to_resend on public.newsletter_subscribers;
create trigger newsletter_to_resend after insert on public.newsletter_subscribers
  for each row execute function private.on_newsletter_insert();
