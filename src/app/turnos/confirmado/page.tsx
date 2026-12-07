import { CalendarPlus, Check } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SEDE } from "@/components/turnos/turno-cliente";
import { Button } from "@/components/ui/button";
import { requireCliente } from "@/lib/auth";
import { misTurnos } from "@/lib/datos/turnos";
import { RUTAS } from "@/lib/rutas";
import { diaLargo, fechaTurno, horaTurno } from "@/lib/turnos/fechas";
import { textoServicio } from "@/lib/turnos/servicios";

export const metadata = { title: "Turno confirmado" };

export default async function PaginaTurnoConfirmado({
  searchParams,
}: PageProps<"/turnos/confirmado">) {
  const { perfil } = await requireCliente();
  const { id } = await searchParams;
  const turnos = await misTurnos();
  // El que se acaba de reservar (viene en ?id=); si no, el próximo.
  const turno = turnos.find((t) => t.id === id) ?? turnos[0];
  if (!turno) redirect(RUTAS.turnos);
  const nombre = perfil.nombre.split(" ")[0];
  const servicio = textoServicio(turno.servicio_nombre, turno.servicio_precio);

  return (
    <div className="grid grid-cols-1 gap-6 pt-6 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full border border-exito/50 bg-exito/10 text-exito">
        <Check className="size-7" aria-hidden />
      </span>
      <div>
        <h1 className="text-[2.25rem] leading-tight text-marfil">¡Listo, {nombre}!</h1>
        <p className="numeros mt-3 font-titulo text-[1.625rem] leading-tight text-oro-claro">
          {diaLargo(fechaTurno(turno.inicio))} · {horaTurno(turno.inicio)}
        </p>
        <p className="mt-2 text-[0.9375rem] text-arena">
          con <span className="text-marfil">{turno.barbero_nombre}</span> · {SEDE}
        </p>
        {servicio ? (
          <p className="numeros mt-1 text-[0.9375rem] text-oro-claro">{servicio}</p>
        ) : null}
      </div>
      <div className="grid grid-cols-1 gap-3">
        <Button asChild variant="oro" size="lg" className="h-14">
          <a href={`/turnos/calendario?id=${turno.id}`}>
            <CalendarPlus aria-hidden />
            Agregar a mi calendario
          </a>
        </Button>
        <Button asChild variant="outline" size="lg" className="h-14">
          <Link href={RUTAS.carnet}>Ver mi carnet</Link>
        </Button>
      </div>
      <p className="text-sm leading-relaxed text-arena">
        Podés cancelarlo desde tu carnet hasta 6 horas antes. Después, avisanos por WhatsApp.
      </p>
    </div>
  );
}
