import { ArrowLeft, CalendarX2, ChevronRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { AvatarBarbero } from "@/components/turnos/avatar-barbero";
import { TurnosCliente } from "@/components/turnos/turno-cliente";
import { Button } from "@/components/ui/button";
import { sitio } from "@/config/site";
import { requireCliente } from "@/lib/auth";
import { barberosConTurnos, misTurnos, preciosDesde } from "@/lib/datos/turnos";
import { formatearPesos } from "@/lib/dinero";
import { hoyISO } from "@/lib/fechas";
import { RUTAS, rutaTurnosBarbero } from "@/lib/rutas";
import { cuandoTurno } from "@/lib/turnos/fechas";
import { TURNOS } from "@/lib/turnos/reglas";

export default async function PaginaTurnos() {
  const { perfil } = await requireCliente();
  const [turnos, barberos, desde] = await Promise.all([
    misTurnos(),
    barberosConTurnos(),
    preciosDesde(),
  ]);
  const hoy = hoyISO();
  const nombre = perfil.nombre.split(" ")[0];

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link
        href={RUTAS.carnet}
        className="-mb-2 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-sm text-arena transition-colors hover:text-marfil"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Mi carnet
      </Link>

      {turnos.length >= TURNOS.maxTurnosPorCliente ? (
        <>
          <header>
            <h1 className="text-[2rem] leading-[1.1] text-marfil">
              Ya tenés {turnos.length} turnos, {nombre}
            </h1>
            <p className="mt-2 text-[0.9375rem] text-arena">
              Para sacar otro, primero cancelá uno.
            </p>
          </header>
          <TurnosCliente turnos={turnos} cliente={perfil.nombre} />
        </>
      ) : (
        <>
          {turnos.length > 0 ? <TurnosCliente turnos={turnos} cliente={perfil.nombre} /> : null}
          <header>
            <h1 className="text-[2rem] leading-[1.1] text-marfil">
              {turnos.length > 0 ? "Sacá otro turno" : "Sacá turno"}
            </h1>
            <p className="mt-2 text-[0.9375rem] text-arena">
              {turnos.length > 0
                ? `Podés tener hasta ${TURNOS.maxTurnosPorCliente} turnos a la vez. Elegí con quién.`
                : "Elegí con quién te cortás."}
            </p>
          </header>

          {barberos.length === 0 ? (
            <EstadoVacio
              icono={CalendarX2}
              titulo="Por ahora no hay turnos online"
              descripcion="Escribinos por WhatsApp y te damos un horario."
              accion={
                sitio.whatsapp ? (
                  <Button asChild variant="oro">
                    <a
                      href={`https://wa.me/${sitio.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle aria-hidden />
                      Escribir por WhatsApp
                    </a>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3">
              {barberos.map((b) => {
                const precio = desde.get(b.id);
                const contenido = (
                  <>
                    <AvatarBarbero nombre={b.nombre} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-titulo text-[1.375rem] leading-tight text-marfil">
                        {b.nombre}
                      </span>
                      {b.proximo_libre ? (
                        <span className="numeros mt-1 block text-sm text-oro">
                          Próximo libre: {cuandoTurno(b.proximo_libre, hoy)}
                        </span>
                      ) : (
                        <span className="mt-1 block text-sm text-arena">
                          Sin turnos disponibles por ahora
                        </span>
                      )}
                      {precio === undefined ? null : (
                        <span className="numeros mt-0.5 block text-sm text-arena">
                          Servicios desde {formatearPesos(precio)}
                        </span>
                      )}
                    </span>
                  </>
                );
                return (
                  <li key={b.id}>
                    {b.proximo_libre ? (
                      <Link
                        href={rutaTurnosBarbero(b.id)}
                        className="group flex min-h-[5.5rem] items-center gap-4 rounded-xl border border-hierro bg-ebano p-4 transition-colors hover:border-oro/60 active:bg-ebano-claro"
                      >
                        {contenido}
                        <ChevronRight
                          className="size-5 shrink-0 text-oro transition-transform group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      </Link>
                    ) : (
                      <div className="flex min-h-[5.5rem] items-center gap-4 rounded-xl border border-hierro p-4 opacity-60">
                        {contenido}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-sm leading-relaxed text-arena">
            Atendemos en {sitio.sedes[0] ?? sitio.ciudad}, {sitio.ciudad}. Podés cancelar desde la
            web hasta 6 horas antes.
          </p>
        </>
      )}
    </div>
  );
}
