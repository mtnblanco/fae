import { sitio } from "@/config/site";

/**
 * Mensaje de WhatsApp para recordarle el turno a un cliente. Lo manda el
 * barbero desde su celular, cuando quiere (botón de la agenda).
 * `dia` es la frase de la agenda: "de hoy", "de mañana", "del jue 29 de oct".
 */
export function mensajeRecordatorio({
  cliente,
  dia,
  hora,
  barbero,
  servicio,
}: {
  cliente: string | null;
  dia: string;
  hora: string;
  barbero: string;
  servicio: string | null;
}): string {
  const nombre = (cliente ?? "").trim().split(" ")[0];
  const conBarbero = (barbero.trim().split(" ")[0] ?? "").trim();
  const sede = sitio.sedes[0];
  return [
    `¡Hola${nombre ? ` ${nombre}` : ""}! Te recordamos tu turno ${dia} a las ${hora}${conBarbero ? ` con ${conBarbero}` : ""} en ${sitio.nombre}${sede ? ` (${sede})` : ""}.`,
    servicio ? `Servicio: ${servicio}.` : null,
    "Si no podés venir, avisanos por acá. ¡Te esperamos!",
  ]
    .filter(Boolean)
    .join("\n");
}
