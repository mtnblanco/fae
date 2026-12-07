-- ════════════════════════════════════════════════════════════════════════════
-- Turnos: hasta 2 por cliente, 15 días de ventana, y el corte marca "atendido"
-- aunque se sume más tarde.
--
--  · El cliente puede tener hasta 2 turnos activos (antes 1), que no se pisen
--    entre sí (por ejemplo, el suyo y el del hijo, uno atrás del otro).
--  · Se reserva desde hoy hasta hoy + 14 días (15 días; antes 14).
--  · mis_turnos(): todos los turnos activos del cliente. mi_proximo_turno()
--    queda igual (la versión anterior de la app la sigue usando).
--  · Corte ↔ turno: antes solo se vinculaba si el corte se sumaba hasta 3 h
--    antes o después del turno. Si el barbero lo sumaba más tarde (al final
--    del día), el turno quedaba "sin atender" en la agenda. Ahora vale
--    cualquier turno reservado del cliente ESE MISMO DÍA que empiece, como
--    mucho, 3 h después del corte. Y se vinculan los cortes de los últimos
--    30 días que quedaron sueltos.
--
-- Se aplica sobre la base en uso: solo reemplaza funciones y corrige estados.
-- ════════════════════════════════════════════════════════════════════════════

-- ─── horarios_libres: 15 días ───────────────────────────────────────────────
-- Mismo cuerpo que 20261023000200_turnos, con hoy + 14.
create or replace function public.horarios_libres(p_barbero uuid)
returns table (inicio timestamptz, fin timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy date := public._hoy_turnos();
  v_desde timestamptz := public._ahora() + interval '1 hour';
begin
  if (select auth.uid()) is null or not public._es_barbero_id(p_barbero) then
    return;
  end if;

  return query
  select s.inicio, s.fin
  from public._slots(p_barbero, v_hoy, v_hoy + 14) s
  where s.inicio >= v_desde
    and not exists (
      select 1 from public.turnos t
      where t.barbero_id = p_barbero
        and t.estado <> 'cancelado'
        and t.rango && tstzrange(s.inicio, s.fin, '[)')
    )
  order by s.inicio;
end;
$$;

comment on function public.horarios_libres(uuid) is
  'Horarios libres de un barbero (desde 1 h en adelante, 15 días). No devuelve quién reservó los ocupados.';

-- ─── reservar_turno: 2 turnos activos, 15 días ──────────────────────────────
-- Mismo cuerpo que 20261029000100_servicios, con el nuevo límite, la ventana
-- de 15 días y el control de que los turnos del cliente no se pisen.
create or replace function public.reservar_turno(
  p_barbero uuid,
  p_inicio timestamptz,
  p_solicitud_id uuid default null,
  p_servicio uuid default null
)
returns public.turnos
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ahora timestamptz := public._ahora();
  v_fecha date := (p_inicio at time zone 'America/Argentina/Buenos_Aires')::date;
  v_fin timestamptz;
  v_turno public.turnos;
  v_pendiente boolean;
  v_servicio public.servicios;
begin
  select p.debe_cambiar_password into v_pendiente
  from public.perfiles p
  where p.id = v_uid and p.rol = 'cliente';
  if v_uid is null or not found then
    raise exception using errcode = '42501', message = 'no_autorizado',
      hint = 'Solo un cliente puede reservar su turno.';
  end if;
  if v_pendiente then
    raise exception using errcode = '42501', message = 'cambio_password_pendiente',
      hint = 'Primero tiene que elegir su contraseña nueva.';
  end if;

  -- Serializa las reservas de un mismo cliente (límite de turnos activos).
  perform public._bloquear_cliente(v_uid);

  if p_solicitud_id is not null then
    select * into v_turno from public.turnos where solicitud_id = p_solicitud_id;
    if found then
      if v_turno.cliente_id is distinct from v_uid then
        raise exception using errcode = 'P0001', message = 'solicitud_invalida',
          hint = 'La clave de solicitud ya se usó.';
      end if;
      return v_turno;
    end if;
  end if;

  if (
    select count(*) from public.turnos
    where cliente_id = v_uid and tipo = 'reserva' and estado = 'reservado' and fin > v_ahora
  ) >= 2 then
    raise exception using errcode = 'P0001', message = 'turno_activo',
      hint = 'El cliente ya tiene 2 turnos reservados.';
  end if;

  -- Anti-spam: cada reserva le manda una notificación al barbero.
  if (
    select count(*) from public.turnos
    where cliente_id = v_uid and creado_por = v_uid and created_at > now() - interval '24 hours'
  ) >= 5 then
    raise exception using errcode = 'P0001', message = 'demasiadas_reservas',
      hint = 'El cliente ya reservó 5 veces en las últimas 24 horas.';
  end if;

  if not public._es_barbero_id(p_barbero) then
    raise exception using errcode = 'P0002', message = 'barbero_inexistente',
      hint = 'Ese barbero no existe.';
  end if;

  -- Servicio: si el barbero ofrece alguno, hay que elegir uno suyo y activo.
  if p_servicio is not null then
    select * into v_servicio
    from public.servicios s
    where s.id = p_servicio and s.barbero_id = p_barbero and s.activo;
    if not found then
      raise exception using errcode = 'P0001', message = 'servicio_no_disponible',
        hint = 'Ese servicio no es de este barbero o ya no se ofrece.';
    end if;
  elsif exists (select 1 from public.servicios s where s.barbero_id = p_barbero and s.activo) then
    raise exception using errcode = 'P0001', message = 'servicio_requerido',
      hint = 'Este barbero pide elegir un servicio.';
  end if;

  if p_inicio is null or p_inicio < v_ahora + interval '1 hour' then
    raise exception using errcode = 'P0001', message = 'turno_muy_pronto',
      hint = 'Los turnos se reservan con al menos 1 hora de anticipación.';
  end if;

  if v_fecha > public._hoy_turnos() + 14 then
    raise exception using errcode = 'P0001', message = 'turno_fuera_de_ventana',
      hint = 'Los turnos se reservan hasta 15 días adelante.';
  end if;

  select s.fin into v_fin
  from public._slots(p_barbero, v_fecha, v_fecha) s
  where s.inicio = p_inicio;
  if not found then
    raise exception using errcode = 'P0001', message = 'horario_invalido',
      hint = 'Ese horario no está en la agenda del barbero.';
  end if;

  -- Los dos turnos del cliente no se pueden pisar (aunque sean con distintos barberos).
  if exists (
    select 1 from public.turnos t
    where t.cliente_id = v_uid and t.tipo = 'reserva' and t.estado = 'reservado'
      and t.rango && tstzrange(p_inicio, v_fin, '[)')
  ) then
    raise exception using errcode = 'P0001', message = 'turno_superpuesto',
      hint = 'El cliente ya tiene un turno en ese horario.';
  end if;

  begin
    insert into public.turnos (
      barbero_id, cliente_id, tipo, inicio, fin, creado_por, solicitud_id,
      servicio_id, servicio_nombre, servicio_precio
    )
    values (
      p_barbero, v_uid, 'reserva', p_inicio, v_fin, v_uid, p_solicitud_id,
      v_servicio.id, v_servicio.nombre, v_servicio.precio
    )
    returning * into v_turno;
  exception when exclusion_violation then
    raise exception using errcode = 'P0001', message = 'horario_ocupado',
      hint = 'Ese horario se acaba de ocupar.';
  end;

  return v_turno;
end;
$$;

comment on function public.reservar_turno(uuid, timestamptz, uuid, uuid) is
  'El cliente reserva un horario libre (con un servicio, si el barbero ofrece). 1 h de anticipación, 15 días, hasta 2 turnos activos que no se pisen, hasta 5 reservas cada 24 h. Idempotente por solicitud.';

-- ─── mis_turnos: todos los turnos activos del cliente ───────────────────────
-- Mismas columnas que mi_proximo_turno (20261029000100_servicios), sin el limit.
create or replace function public.mis_turnos()
returns table (
  id uuid,
  barbero_id uuid,
  barbero_nombre text,
  inicio timestamptz,
  fin timestamptz,
  puede_cancelar boolean,
  servicio_nombre text,
  servicio_precio numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.barbero_id, b.nombre, t.inicio, t.fin,
         t.inicio - public._ahora() > interval '6 hours',
         t.servicio_nombre, t.servicio_precio
  from public.turnos t
  join public.perfiles b on b.id = t.barbero_id
  where t.cliente_id = (select auth.uid())
    and t.tipo = 'reserva'
    and t.estado = 'reservado'
    and t.fin > public._ahora()
    and not exists (
      select 1 from public.perfiles c
      where c.id = (select auth.uid()) and c.debe_cambiar_password
    )
  order by t.inicio;
$$;

comment on function public.mis_turnos() is
  'Turnos activos del cliente (hasta 2), del más próximo al más lejano: barbero, horario, servicio y si todavía lo puede cancelar.';

revoke execute on function public.mis_turnos() from public, anon, authenticated;
grant execute on function public.mis_turnos() to authenticated;

-- ─── Corte ↔ turno: el mismo día ────────────────────────────────────────────
-- Turno reservado del cliente para vincular con un corte hecho en p_fecha:
-- el mismo día (hora argentina) y que empiece como mucho 3 h después del
-- corte. Prefiere el del barbero que suma el corte y el más cercano en hora.
create or replace function public._turno_para_corte(
  p_cliente uuid,
  p_fecha timestamptz,
  p_barbero uuid
)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select x.id
  from public.turnos x
  where x.cliente_id = p_cliente
    and x.tipo = 'reserva'
    and x.estado = 'reservado'
    and x.inicio <= p_fecha + interval '3 hours'
    and (x.inicio at time zone 'America/Argentina/Buenos_Aires')::date
      = (p_fecha at time zone 'America/Argentina/Buenos_Aires')::date
  order by (x.barbero_id = p_barbero) desc nulls last,
           abs(extract(epoch from (x.inicio - p_fecha)))
  limit 1;
$$;

revoke execute on function public._turno_para_corte(uuid, timestamptz, uuid)
  from public, anon, authenticated;

create or replace function public._vincular_corte_con_turno()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    update public.turnos t
    set estado = 'atendido', corte_id = new.id
    where t.id = public._turno_para_corte(new.cliente_id, new.fecha, new.registrado_por);
  exception when others then
    raise warning 'No se pudo vincular el corte % con un turno: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

create or replace function public._vincular_corte_mensual_con_turno()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    update public.turnos t
    set estado = 'atendido', corte_mensual_id = new.id
    where t.id = public._turno_para_corte(new.cliente_id, new.fecha, new.registrado_por);
  exception when others then
    raise warning 'No se pudo vincular el corte de mensualidad % con un turno: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

-- ─── Arreglo de los últimos 30 días ─────────────────────────────────────────
-- Cortes (comunes y de mensualidad) que no quedaron vinculados a ningún turno:
-- se vinculan con el turno de ese día que siga "reservado".
do $$
declare
  c record;
  v_turno uuid;
begin
  for c in
    select co.id, co.cliente_id, co.fecha, co.registrado_por
    from public.cortes co
    where co.fecha > now() - interval '30 days'
      and not exists (select 1 from public.turnos t where t.corte_id = co.id)
    order by co.fecha
  loop
    v_turno := public._turno_para_corte(c.cliente_id, c.fecha, c.registrado_por);
    if v_turno is not null then
      update public.turnos set estado = 'atendido', corte_id = c.id where id = v_turno;
    end if;
  end loop;

  for c in
    select cm.id, cm.cliente_id, cm.fecha, cm.registrado_por
    from public.cortes_mensualidad cm
    where cm.fecha > now() - interval '30 days'
      and not exists (select 1 from public.turnos t where t.corte_mensual_id = cm.id)
    order by cm.fecha
  loop
    v_turno := public._turno_para_corte(c.cliente_id, c.fecha, c.registrado_por);
    if v_turno is not null then
      update public.turnos set estado = 'atendido', corte_mensual_id = c.id where id = v_turno;
    end if;
  end loop;
end;
$$;
