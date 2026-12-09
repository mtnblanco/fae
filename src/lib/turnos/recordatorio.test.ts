import { describe, expect, it } from "vitest";
import { mensajeRecordatorio } from "./recordatorio";

describe("mensajeRecordatorio", () => {
  it("arma el recordatorio con nombre, día, hora, barbero, sede y servicio", () => {
    expect(
      mensajeRecordatorio({
        cliente: "Juan Pérez",
        dia: "de mañana",
        hora: "18:30",
        barbero: "Nahuel Castro",
        servicio: "Corte + barba",
      }),
    ).toBe(
      "¡Hola Juan! Te recordamos tu turno de mañana a las 18:30 con Nahuel en FaeBarberShop (Calle 45 entre 28 y 29).\n" +
        "Servicio: Corte + barba.\n" +
        "Si no podés venir, avisanos por acá. ¡Te esperamos!",
    );
  });

  it("sin servicio ni nombre, no deja huecos", () => {
    expect(
      mensajeRecordatorio({
        cliente: null,
        dia: "de hoy",
        hora: "10:00",
        barbero: "Nahuel",
        servicio: null,
      }),
    ).toBe(
      "¡Hola! Te recordamos tu turno de hoy a las 10:00 con Nahuel en FaeBarberShop (Calle 45 entre 28 y 29).\n" +
        "Si no podés venir, avisanos por acá. ¡Te esperamos!",
    );
  });
});
