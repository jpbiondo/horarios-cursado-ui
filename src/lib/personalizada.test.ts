import { describe, expect, it } from "vitest";
import {
  borradorFromMateria,
  buildPersonalizada,
  corregirHorarios,
  getChoquePersonalizada,
  horaMinimaCorreccion,
  HorarioBorrador,
  nextHorario,
  ordenarHorarios,
  PersonalizadaBorrador,
  restaurarHorarios,
  validarCorreccion,
  validarHorario,
  validarHorarios,
  validarPersonalizada,
} from "./personalizada";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";

const fisica: MateriaByComisionDTO = {
  materiaNombre: "Física II",
  comisionNombre: "2K3",
  horarios: [{ dia: "Lunes", horaDesde: "10:30:00", horaHasta: "12:00:00" }],
};

const h = (
  id: string,
  dia: string,
  desde: string,
  hasta: string,
): HorarioBorrador => ({
  id,
  dia,
  desde,
  hasta,
});

const borrador = (
  over: Partial<PersonalizadaBorrador> = {},
): PersonalizadaBorrador => ({
  nombre: "Alemán I",
  corto: "ALE",
  horarios: [h("a", "Sábado", "09:00", "11:00")],
  nota: "",
  ...over,
});

describe("validarHorario", () => {
  it("acepta de 08:00 a medianoche", () => {
    expect(validarHorario(h("a", "Lunes", "08:00", "00:00"))).toBeNull();
    expect(validarHorario(h("a", "Lunes", "22:00", "23:30"))).toBeNull();
  });

  it("no deja empezar antes de las 08:00", () => {
    expect(validarHorario(h("a", "Lunes", "07:30", "09:00"))).toBe(
      "Tiene que empezar a las 08:00 o después",
    );
  });

  it("no deja pasar de la medianoche", () => {
    expect(validarHorario(h("a", "Lunes", "22:00", "01:00"))).toBe(
      "Tiene que terminar a las 00:00 como máximo",
    );
  });

  it("pide que termine después de empezar", () => {
    expect(validarHorario(h("a", "Lunes", "11:00", "09:00"))).toBe(
      "Tiene que terminar después de empezar",
    );
  });

  it("pide las horas completas", () => {
    expect(validarHorario(h("a", "Lunes", "", "09:00"))).toBe(
      "Completá las horas",
    );
  });
});

describe("validarHorarios", () => {
  it("marca dos horarios propios del mismo día que se pisan", () => {
    const errores = validarHorarios([
      h("a", "Lunes", "09:00", "11:00"),
      h("b", "Lunes", "10:00", "12:00"),
      h("c", "Martes", "10:00", "12:00"),
    ]);
    expect([...errores.keys()]).toEqual(["a", "b"]);
    expect(errores.get("a")).toBe("Se pisa con otro horario del lunes");
  });

  it("pegados no se pisan", () => {
    expect(
      validarHorarios([
        h("a", "Lunes", "09:00", "11:00"),
        h("b", "Lunes", "11:00", "12:00"),
      ]).size,
    ).toBe(0);
  });
});

describe("validarPersonalizada", () => {
  it("acepta un borrador completo", () => {
    expect(validarPersonalizada(borrador(), [fisica])).toBeNull();
  });

  it("pide nombre", () => {
    expect(validarPersonalizada(borrador({ nombre: "  " }), [])).toBe(
      "Ponele un nombre",
    );
  });

  it("no deja repetir el nombre de otra materia del perfil", () => {
    expect(
      validarPersonalizada(borrador({ nombre: "física ii" }), [fisica]),
    ).toBe("Ya tenés una materia con ese nombre");
  });
});

describe("ordenarHorarios", () => {
  it("ordena por día y, dentro del día, por hora", () => {
    const ordenados = ordenarHorarios([
      h("a", "Viernes", "09:00", "10:00"),
      h("b", "Lunes", "14:00", "15:00"),
      h("c", "Lunes", "09:00", "10:00"),
      h("d", "Miércoles", "09:00", "10:00"),
    ]);
    expect(ordenados.map((x) => x.id)).toEqual(["c", "b", "d", "a"]);
  });
});

describe("getChoquePersonalizada", () => {
  it("detecta cualquier superposición, aunque sea chica", () => {
    expect(
      getChoquePersonalizada([h("a", "Lunes", "11:45", "13:00")], [fisica]),
    ).toEqual({ materia: "Física II", minutos: 15 });
  });

  it("no choca en otro día ni pegado", () => {
    expect(
      getChoquePersonalizada(
        [h("a", "Martes", "10:30", "12:00"), h("b", "Lunes", "12:00", "13:00")],
        [fisica],
      ),
    ).toBeNull();
  });
});

describe("buildPersonalizada", () => {
  it("arma la materia sin comisión, ordenada, con nombre corto y nota", () => {
    expect(
      buildPersonalizada(
        borrador({
          nota: " Lab de idiomas ",
          horarios: [
            h("a", "Sábado", "09:00", "11:00"),
            h("b", "Lunes", "20:00", "00:00"),
          ],
        }),
      ),
    ).toEqual({
      materiaNombre: "Alemán I",
      comisionNombre: "",
      materiaNombreAbrev: "ALE",
      horarios: [
        { dia: "Lunes", horaDesde: "20:00", horaHasta: "24:00" },
        { dia: "Sábado", horaDesde: "09:00", horaHasta: "11:00" },
      ],
      personalizada: true,
      nota: "Lab de idiomas",
    });
  });

  it("omite nombre corto y nota vacíos", () => {
    const m = buildPersonalizada(borrador({ corto: " " }));
    expect(m).not.toHaveProperty("materiaNombreAbrev");
    expect(m).not.toHaveProperty("nota");
  });
});

describe("borradorFromMateria", () => {
  it("vuelve al borrador con horas HH:mm y la medianoche como 00:00", () => {
    const b = borradorFromMateria({
      materiaNombre: "Trabajo",
      comisionNombre: "",
      personalizada: true,
      horarios: [{ dia: "Lunes", horaDesde: "20:00:00", horaHasta: "24:00" }],
    });
    expect(b.horarios).toEqual([
      { id: expect.any(String), dia: "Lunes", desde: "20:00", hasta: "00:00" },
    ]);
  });
});

describe("nextHorario", () => {
  it("pasa al día siguiente con las mismas horas", () => {
    const next = nextHorario(h("a", "Viernes", "08:00", "10:00"));
    expect(next).toMatchObject({
      dia: "Sábado",
      desde: "08:00",
      hasta: "10:00",
    });
    expect(next.id).not.toBe("a");
  });
});

describe("corregirHorarios", () => {
  it("guarda los horarios de la base y deja la materia de la base", () => {
    const corregida = corregirHorarios(fisica, [
      h("a", "Martes", "14:00", "15:30"),
    ]);
    expect(corregida).toEqual({
      ...fisica,
      horarios: [{ dia: "Martes", horaDesde: "14:00", horaHasta: "15:30" }],
      horariosOriginales: fisica.horarios,
    });
    expect(corregida.personalizada).toBeUndefined();
  });

  it("corregir otra vez conserva los de la base, no los de la corrección anterior", () => {
    const una = corregirHorarios(fisica, [h("a", "Martes", "14:00", "15:30")]);
    const dos = corregirHorarios(una, [h("b", "Jueves", "14:00", "15:30")]);
    expect(dos.horariosOriginales).toEqual(fisica.horarios);
  });

  it("dejarlos como en la base la vuelve a la materia de la base", () => {
    const una = corregirHorarios(fisica, [h("a", "Martes", "14:00", "15:30")]);
    expect(corregirHorarios(una, [h("b", "Lunes", "10:30", "12:00")])).toEqual(
      fisica,
    );
  });

  it("restaurarHorarios vuelve a los de la base", () => {
    const una = corregirHorarios(fisica, [h("a", "Martes", "14:00", "15:30")]);
    expect(restaurarHorarios(una)).toEqual(fisica);
  });
});

describe("horaMinimaCorreccion", () => {
  it("es las 08:00, o antes si la base ya empieza antes", () => {
    expect(horaMinimaCorreccion(fisica)).toBe("08:00");
    expect(
      horaMinimaCorreccion({
        ...fisica,
        horarios: [
          { dia: "Lunes", horaDesde: "07:45:00", horaHasta: "09:00:00" },
        ],
      }),
    ).toBe("07:00");
  });

  it("validarCorreccion usa esa hora mínima", () => {
    expect(
      validarCorreccion([h("a", "Lunes", "07:15", "09:00")], "07:00"),
    ).toBeNull();
    expect(validarCorreccion([], "08:00")).toBe("Agregá al menos un horario");
  });
});

describe("borradorFromMateria con días sin acento", () => {
  it("los lleva a los del selector", () => {
    const b = borradorFromMateria({
      ...fisica,
      horarios: [
        { dia: "MIERCOLES", horaDesde: "08:00:00", horaHasta: "10:00:00" },
      ],
    });
    expect(b.horarios[0].dia).toBe("Miércoles");
  });
});
