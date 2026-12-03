import { describe, it, expect } from "vitest";
import {
  computePdfLayout,
  PAGE_HEIGHT,
  PAGE_MARGIN,
  PAGE_WIDTH,
  PdfLayout,
  pdfFileName,
  renderSchedulePdf,
  tintHex,
} from "./pdf";
import { parseCarreraMateriasToEvents } from "./utils";
import { getHourRange } from "./schedule";
import { slugPerfil } from "./ics";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";

const materia = (
  horarios: [string, string, string][],
  nombre = "Análisis Matemático II",
  comision = "2K3",
): MateriaByComisionDTO => ({
  materiaNombre: nombre,
  comisionNombre: comision,
  horarios: horarios.map(([dia, horaDesde, horaHasta]) => ({
    dia,
    horaDesde,
    horaHasta,
  })),
});

const layoutOf = (
  materias: MateriaByComisionDTO[],
  mode: "mis-horas" | "completo" = "mis-horas",
) =>
  computePdfLayout({
    events: parseCarreraMateriasToEvents(materias),
    materias,
    range: getHourRange(materias, mode),
    colorOf: () => "blue",
  });

const expectInsidePage = (layout: PdfLayout) => {
  const boxes = [
    ...layout.blocks,
    ...layout.legend.items.map((i) => ({ ...i, h: layout.legend.rowHeight })),
  ];
  for (const b of boxes) {
    expect(b.x).toBeGreaterThanOrEqual(PAGE_MARGIN - 0.01);
    expect(b.y).toBeGreaterThanOrEqual(PAGE_MARGIN - 0.01);
    expect(b.x + b.w).toBeLessThanOrEqual(PAGE_WIDTH - PAGE_MARGIN + 0.01);
    expect(b.y + b.h).toBeLessThanOrEqual(PAGE_HEIGHT - PAGE_MARGIN + 0.01);
  }
};

describe("computePdfLayout", () => {
  const am2 = materia([
    ["Lunes", "08:00", "10:00"],
    ["Jueves", "08:00:00", "10:15:00"],
  ]);

  it("ubica cada clase en su día y a su hora", () => {
    const layout = layoutOf([am2]);
    // Mis horas: de 8 a 12 (mínimo 4 horas).
    expect(layout.blocks).toHaveLength(2);
    const [lunes, jueves] = layout.blocks;
    const { grid } = layout;
    expect(lunes.x).toBeCloseTo(layout.days[0].x + 0.4);
    expect(jueves.x).toBeCloseTo(layout.days[3].x + 0.4);
    expect(lunes.y).toBeCloseTo(grid.y + 0.4);
    // Dos horas de cuatro: la mitad de la grilla.
    expect(lunes.h).toBeCloseTo(grid.h / 2 - 0.8);
    expect(lunes.title).toBe("Análisis Matemático II");
    expect(lunes.subtitle).toBe("08:00 – 10:00 · 2K3");
    expect(lunes.compact).toBe(false);
  });

  it("usa los nombres de los días y una línea por hora y media hora", () => {
    const layout = layoutOf([am2]);
    expect(layout.days.map((d) => d.label)).toEqual([
      "Lunes",
      "Martes",
      "Miércoles",
      "Jueves",
      "Viernes",
      "Sábado",
    ]);
    const labels = layout.hourLines.filter((l) => l.label).map((l) => l.label);
    expect(labels).toEqual(["08:00", "09:00", "10:00", "11:00", "12:00"]);
    expect(layout.hourLines).toHaveLength(9);
  });

  it("con Día completo la misma clase ocupa menos alto", () => {
    const misHoras = layoutOf([am2]).blocks[0];
    const completo = layoutOf([am2], "completo");
    expect(completo.hourLines[0].label).toBe("07:00");
    expect(completo.blocks[0].h).toBeLessThan(misHoras.h);
  });

  it("reparte en carriles las clases que se pisan", () => {
    const otra = materia([["Lunes", "09:00", "11:00"]], "Física II", "2K1");
    const layout = layoutOf([am2, otra]);
    const lunes = layout.blocks.filter((b) => b.x < layout.days[1].x);
    expect(lunes).toHaveLength(2);
    const [a, b] = lunes;
    expect(a.w).toBeCloseTo(layout.days[0].w / 2 - 0.8);
    expect(b.x).toBeGreaterThan(a.x + a.w);
    // Angostos: sin la comisión.
    expect(a.subtitle).toBe("08:00 – 10:00");
  });

  it("las clases cortas van en una línea", () => {
    const corta = materia([["Martes", "08:00", "09:00"]], "Inglés I", "");
    const block = layoutOf([corta]).blocks[0];
    expect(block.compact).toBe(true);
    expect(block.subtitle).toBe("08:00");
  });

  it("arma una fila de leyenda por materia", () => {
    const trabajo = materia([["Sábado", "09:00", "13:00"]], "Trabajo", "");
    const layout = layoutOf([am2, trabajo]);
    expect(layout.legend.items.map((i) => [i.nombre, i.detalle])).toEqual([
      [
        "Análisis Matemático II",
        "2K3 · Lun 08:00–10:00 · Jue 08:00–10:15",
      ],
      ["Trabajo", "Sáb 09:00–13:00"],
    ]);
    expect(layout.legend.items[0].colors).toEqual({
      accent: "#3b82f6",
      text: "#1e3a8a",
      fill: tintHex("#3b82f6", 0.25),
    });
    expectInsidePage(layout);
  });

  it("con muchas materias todo sigue entrando en una hoja", () => {
    const muchas = Array.from({ length: 40 }, (_, i) =>
      materia(
        [[["Lunes", "Martes", "Viernes"][i % 3], "08:00", "23:30"]],
        `Materia ${i}`,
        `${i}K1`,
      ),
    );
    const layout = layoutOf(muchas, "completo");
    expect(layout.legend.items).toHaveLength(40);
    expect(layout.grid.h).toBeGreaterThanOrEqual(100);
    expectInsidePage(layout);
  });

  it("sin materias no hay bloques ni leyenda", () => {
    const layout = layoutOf([]);
    expect(layout.blocks).toEqual([]);
    expect(layout.legend.items).toEqual([]);
    expect(layout.grid.y + layout.grid.h).toBeCloseTo(
      PAGE_HEIGHT - PAGE_MARGIN,
    );
  });
});

describe("tintHex", () => {
  it("mezcla con blanco", () => {
    expect(tintHex("#000000", 0.25)).toBe("#bfbfbf");
    expect(tintHex("#3b82f6", 1)).toBe("#3b82f6");
    expect(tintHex("#3b82f6", 0)).toBe("#ffffff");
  });
});

describe("slugPerfil", () => {
  it("saca tildes, espacios y símbolos", () => {
    expect(slugPerfil("Año más")).toBe("ano-mas");
    expect(slugPerfil("  ¡Perfil 1!  ")).toBe("perfil-1");
    expect(slugPerfil("···")).toBe("");
  });
});

describe("renderSchedulePdf", () => {
  const materias = [
    materia([
      ["Lunes", "08:00", "10:15"],
      ["Miércoles", "08:00", "09:00"],
    ]),
    materia([["Lunes", "09:00", "11:00"]], "Diseño de Sistemas de Información", "3K2"),
    materia([["Sábado", "20:00", "24:00"]], "Trabajo", ""),
  ];

  it("dibuja una sola hoja A4 horizontal", async () => {
    const doc = await renderSchedulePdf(
      layoutOf(materias, "completo"),
      "Horarios UTN · Perfil 1",
    );
    expect(doc.getNumberOfPages()).toBe(1);
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(PAGE_WIDTH, 0);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(PAGE_HEIGHT, 0);
    expect(doc.output().startsWith("%PDF-")).toBe(true);
  });
});

describe("pdfFileName", () => {
  it("arma un nombre de archivo sin tildes ni espacios", () => {
    expect(pdfFileName("Perfil 1")).toBe("horario-utn-perfil-1.pdf");
    expect(pdfFileName("Año más")).toBe("horario-utn-ano-mas.pdf");
    expect(pdfFileName("")).toBe("horario-utn.pdf");
  });
});
