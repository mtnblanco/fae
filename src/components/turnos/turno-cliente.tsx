import { CalendarClock, ChevronRight } from "lucide-react";
import Link from "next/link";
import { sitio } from "@/config/site";
import type { MiTurno } from "@/lib/database.types";
import { hoyISO } from "@/lib/fechas";
import { RUTAS } from "@/lib/rutas";
import { etiquetaDia, fechaTurno, horaTurno } from "@/lib/turnos/fechas";
import { TURNOS } from "@/lib/turnos/reglas";
import { textoServicio } from "@/lib/turnos/servicios";
import { TarjetaMiTurno } from "./tarjeta-mi-turno";

export const SEDE = sitio.sedes[0] ?? sitio.ciudad;

/** "Vie 24 de oct · 18:30" (u "Hoy · 18:30"). */
export const cuandoCorto = (inicio: string) =>
  `${etiquetaDia(fechaTurno(inicio), hoyISO())} · ${horaTurno(inicio)}`;

/** Link de WhatsApp de la barbería con el mensaje armado. */
export function whatsappTurno(cliente: string, turno: Pick<MiTurno, "inicio" | "barbero_nombre">) {
  if (!sitio.whatsapp) return null;
  const nombre = cliente.split(" ")[0] ?? cliente;
  const barbero = turno.barbero_nombre.split(" ")[0] ?? turno.barbero_nombre;
  const texto = `Hola, soy ${nombre}. Tengo turno ${cuandoCorto(turno.inicio).replace(" · ", " a las ")} con ${barbero} y necesito cancelarlo.`;
  return `https://wa.me/${sitio.whatsapp}?text=${encodeURIComponent(texto)}`;
}

/** Tarjetas de los turnos del cliente (hasta 2). */
export function TurnosCliente({ turnos, cliente }: { turnos: MiTurno[]; cliente: string }) {
  return turnos.map((turno, i) => (
    <TarjetaMiTurno
      key={turno.id}
      turnoId={turno.id}
      titulo={i === 0 ? "Tu próximo turno" : "Tu otro turno"}
      cuando={cuandoCorto(turno.inicio)}
      barbero={turno.barbero_nombre}
      servicio={textoServicio(turno.servicio_nombre, turno.servicio_precio)}
      sede={SEDE}
      puedeCancelar={turno.puede_cancelar}
      whatsapp={whatsappTurno(cliente, turno)}
    />
  ));
}

/**
 * Los turnos del cliente y, si todavía puede sacar otro, el acceso para
 * hacerlo. Va en el carnet.
 */
export function TurnoCliente({ turnos, cliente }: { turnos: MiTurno[]; cliente: string }) {
  return (
    <div className="grid grid-cols-1 gap-3">
      <TurnosCliente turnos={turnos} cliente={cliente} />
      {turnos.length < TURNOS.maxTurnosPorCliente ? (
        <LinkSacarTurno otro={turnos.length > 0} />
      ) : null}
    </div>
  );
}

function LinkSacarTurno({ otro }: { otro: boolean }) {
  return (
    <Link
      href={RUTAS.turnos}
      className="group flex min-h-[4.5rem] items-center gap-4 rounded-xl border border-hierro bg-ebano p-4 transition-colors hover:border-oro/60 active:bg-ebano-claro"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ebano-claro text-oro">
        <CalendarClock className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-titulo text-xl text-marfil">
          {otro ? "Sacá otro turno" : "Sacá turno"}
        </span>
        <span className="block text-sm text-arena">Elegí barbero, día y horario.</span>
      </span>
      <ChevronRight
        className="size-5 text-oro transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
