import { misTurnos } from "@/lib/datos/turnos";
import { TurnoCliente } from "./turno-cliente";

/**
 * Turnos del carnet: "Tu próximo turno" (y "Tu otro turno") y "Sacá turno".
 * Si los turnos no estuvieran disponibles (por ejemplo, sin la migración),
 * el carnet se muestra igual, sin esta tarjeta.
 */
export async function TurnoCarnet({ cliente }: { cliente: string }) {
  const turnos = await misTurnos().catch((e: unknown) => {
    console.error("[turnos] No se pudieron cargar los turnos del carnet:", e);
    return undefined;
  });
  if (turnos === undefined) return null;
  return <TurnoCliente turnos={turnos} cliente={cliente} />;
}
