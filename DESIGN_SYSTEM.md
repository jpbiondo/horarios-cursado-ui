# Sistema de diseño — Horarios UTN

Guía de las decisiones visuales de la app. Está pensada para responder "¿cómo
hago que esto se vea como el resto?" sin tener que adivinar.

Base: **Tailwind CSS v4** + **shadcn/ui** sobre **Radix**. Los tokens viven en
`src/index.css`; los componentes base en `src/components/ui/`.

---

## 1. Los dos principios

Todo lo demás se deriva de estos dos. Cuando haya una duda de diseño, la
respuesta suele estar acá.

### El color es dato, el cromo es neutro

La paleta de materias ya ocupa casi toda la rueda de color (10 tonos). Si el
cromo —navbar, botones, panel de búsqueda— también tuviera color de marca,
competiría con los eventos del calendario y el usuario perdería la única señal
que importa: **de qué materia es este bloque**.

Por eso los tokens de la interfaz son **casi acromáticos a propósito** (croma
≤ 0.02, apenas un matiz frío). No es que falte una identidad: el color está
reservado para los datos.

- ✅ Superficies, bordes y texto del cromo → tokens neutros (`background`,
  `muted`, `border`, `foreground`).
- ✅ Bloques de materias y consultas → paleta de eventos.
- ❌ No introducir un color de marca en botones o navegación.
- ❌ No usar la paleta de eventos para elementos que no sean eventos.

La única excepción es `destructive` (rojo), que señala una acción irreversible.

### Geometría precisa para los datos, formas amables para el cromo

La app es una grilla horaria densa: los bloques tienen que leerse como
**intervalos de tiempo**, no como globos. Al mismo tiempo, una herramienta para
estudiantes no debería sentirse como una planilla de cálculo.

La resolución: **radios chicos en todo lo que contiene datos, círculos en los
controles que son sólo un ícono.**

- Tarjetas, bloques del calendario, inputs, popovers → escala de radios (abajo).
- Botones de sólo ícono (tema, exportar, buscar) → `shape="circle"`.

---

## 2. Tokens

Definidos en `src/index.css`, en `:root` y `.dark`.

### Radio

```css
--radius: 0.5rem;
```

| Token         | Valor | Uso                                        |
| ------------- | ----- | ------------------------------------------ |
| `--radius-sm` | 4px   | Badges, chips, elementos chicos            |
| `--radius-md` | 6px   | Botones, inputs, ítems de menú             |
| `--radius-lg` | 8px   | Tarjetas, bloques del calendario, popovers |
| `--radius-xl` | 12px  | Diálogos, sheets                           |

> **Nota histórica:** el valor era `1.25rem`. A esa escala cualquier control de
> 32px de alto se convertía en una pastilla, y los bloques del calendario
> parecían cápsulas en vez de intervalos. Si algo se ve "de juguete", mirar
> primero este token.

### Color

Los neutros **no son grises puros**: llevan un matiz frío (hue `265`, croma muy
bajo). Negro puro sobre blanco puro da 21:1 de contraste y se lee *abrupto*,
como un borrador sin terminar. Con el matiz baja a ~16:1 —sigue muy por encima
de WCAG AAA— y la interfaz se siente terminada en vez de cruda.

El croma es bajísimo a propósito: es un matiz, no un color de marca. Sigue
valiendo la regla de que el color es dato.

```css
--foreground: oklch(0.21 0.015 265); /* casi negro, no negro */
--background: oklch(0.994 0.002 265); /* casi blanco, no blanco */
```

Los tokens siguen la convención de shadcn (`background`/`foreground`,
`muted`/`muted-foreground`, etc.). Los que más se usan:

| Token                     | Para qué                                       |
| ------------------------- | ---------------------------------------------- |
| `background` / `card`     | Superficies. `card` se eleva sobre `background` |
| `muted`                   | Rieles, fondos secundarios, zonas inertes       |
| `muted-foreground`        | Texto de apoyo, ítems no seleccionados          |
| `border`                  | Todas las divisiones                            |
| `accent`                  | Hover de ítems interactivos                     |
| `primary`                 | **Una sola** acción principal por vista         |
| `destructive`             | Eliminar, errores                               |

`primary` es casi negro (o casi blanco en oscuro). Es deliberadamente pesado:
por eso se usa con cuentagotas. Si dos cosas en pantalla son `primary`, ninguna
lo es.

### Paleta de eventos

Definida en **`src/lib/eventColors.ts`**, que es la única fuente de verdad.

```ts
getEventSurface(color); // fondo + borde + texto del bloque
getEventAccent(color); // barra lateral de las tarjetas en lista
```

Los colores se asignan solos: `buildEventsColorMap()` ordena las claves
alfabéticamente y reparte la paleta por índice, así el color de una materia
**no cambia** según el orden en que se la agregó.

> No escribir `bg-blue-500/25` a mano en un componente. Si hace falta una
> variante nueva, se agrega a `eventColors.ts`.

---

## 3. Tipografía

**Inter Variable**, self-hosted vía `@fontsource-variable/inter` (sin request a
un CDN, sin salto de layout al cargar). Está diseñada para interfaces en
tamaños chicos, que es exactamente el caso de una grilla horaria densa.

### Jerarquía por tono, no sólo por tamaño

Este es el error que más aplana una tarjeta: poner tres líneas de texto del
**mismo color** y esperar que los tamaños solos generen jerarquía. No alcanza.
Cada nivel tiene que ceder tono además de tamaño.

| Nivel      | Tratamiento                                          |
| ---------- | ---------------------------------------------------- |
| Título     | `font-semibold`, `leading-snug`, `tracking-[-0.011em]` |
| Metadato   | `text-xs font-medium`, `opacity-70`                   |
| Secundario | `text-sm`, `opacity-75`                               |
| Encabezado de sección | `text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground` |

Dentro de un bloque de evento el color lo fija `getEventSurface()` y **todos
los hijos lo heredan**. Por eso los niveles secundarios usan `opacity`, no otro
token de color: así el tono se atenúa manteniendo la familia cromática de la
materia.

### Reglas

- **Horas siempre con `tabular-nums`.** Inter trae cifras tabulares; sin eso
  los dígitos bailan y una columna de horarios se ve desprolija.
- **`tracking` negativo en títulos** (`-0.011em`). A partir de 15px Inter se
  ve mejor un poco más cerrada.
- **`tracking` positivo en versalitas** (`0.08em`). El texto en mayúsculas sin
  abrir es ilegible.
- Los encabezados de día **retroceden** (`text-muted-foreground`, chicos): son
  orientación, no contenido. El contenido son las materias.

---

## 4. Componentes

### Selección segmentada

Elegir **una** opción entre pocas, con todas a la vista. Es la alternativa a un
desplegable cuando hay 2–4 opciones: un click en vez de dos, y el usuario ve
qué más hay sin abrir nada.

Dos implementaciones, **una sola receta visual** — chip elevado sobre riel
neutro:

| Componente               | Cuándo                      | Semántica                |
| ------------------------ | --------------------------- | ------------------------ |
| `ui/switcher.tsx`        | Cambiar el alcance de la UI | `radio` en un `group`    |
| `ui/tabs.tsx`            | Alternar paneles            | `tab` / `tabpanel`       |

```tsx
<Switcher type="single" value={v} onValueChange={(x) => x && set(x)}>
  <SwitcherItem value="1">1er cuatrimestre</SwitcherItem>
  <SwitcherItem value="3">2do cuatrimestre</SwitcherItem>
</Switcher>
```

> `onValueChange` recibe `""` cuando Radix intenta deseleccionar. Siempre
> descartarlo si la selección es obligatoria.

**Nunca** usar `variant="outline"` para esto. Un grupo de botones con borde
propio se lee como varios controles sueltos, no como uno solo; y con radios
grandes las esquinas exteriores redondeadas contra la división interna recta
parecen un control roto.

### Botones

| Variante      | Cuándo                                             |
| ------------- | -------------------------------------------------- |
| `default`     | La acción principal. Una por vista                  |
| `ghost`       | **Por defecto para el cromo**: navbar, toolbars     |
| `outline`     | Sólo si necesita separarse de un fondo con contenido |
| `destructive` | Eliminar                                            |
| `link`        | Navegación en línea dentro de texto                  |

`ghost` es la opción por defecto en barras de herramientas. Los bordes suman
ruido cuando hay varios controles juntos: dejar que el espacio los separe.

Los botones de sólo ícono llevan `shape="circle"`.

```tsx
<Button variant="ghost" size="icon" shape="circle" aria-label="Cambiar tema" />
<Button variant="default" size="icon" shape="circle" aria-label="Exportar" />
```

---

## 5. Movimiento

El movimiento es donde vive la personalidad de la app, no en el color ni en las
formas exageradas. Tiene que ser **rápido y físico**: confirma que algo pasó,
nunca hace esperar.

| Gesto              | Tratamiento                          | Dónde                    |
| ------------------ | ------------------------------------ | ------------------------ |
| Presionar          | `active:scale-95`                    | Todos los botones (base) |
| Hover en cromo     | `hover:bg-accent`                    | Ítems ghost              |
| Cambio de ícono    | rotar + escalar, 300ms               | Toggle de tema           |
| Abrir desplegable  | `rotate-180` del chevron, 200ms      | Selector de perfil       |
| Elevar             | `shadow-lg` → `shadow-xl`            | Botón flotante           |

Todo por debajo de ~300ms. Nada que bloquee una interacción.

**Accesibilidad:** cada animación lleva su `motion-reduce:` correspondiente. La
base de `Button` ya incluye `motion-reduce:active:scale-100`. Si agregás una
animación nueva, agregá también su variante reducida.

---

## 6. Layout y responsive

### Alcance: global vs. de página

Lo que ubica un control es **a qué le aplica**:

- **Navbar** — sólo lo global: logo, navegación entre secciones, tema.
- **Toolbar de página** — controles de alcance de esa vista. En el horario:
  semestre, perfil y exportar (`ScheduleToolbar`). Ninguno tiene sentido en
  consultas, y por eso no viven en la navbar.

### El presupuesto de la navbar

**A 375px la navbar tiene lugar para el logo, la navegación y un control más.**

No es una regla estética: es aritmética. El logo ocupa ~82px y la navegación
~68px. Un grupo de controles a la derecha con `shrink-0` puede reclamar más de
lo que queda y **aplastar** al grupo izquierdo hasta 0, dejándolo pintado por
debajo — visualmente ausente pero todavía enfocable con teclado. Ya pasó una
vez.

Al agregar algo a la navbar: medirlo a 375px, o mandarlo a la toolbar.

### Patrones responsive

- Texto que se colapsa a ícono: `<span className="hidden sm:inline">`.
- Etiqueta corta y larga (`1C` / `1er cuatrimestre`) en `Semestre`; el nombre
  accesible sale del `aria-label`, que siempre lleva el texto largo.
- Objetivos táctiles ≥ 36px (`min-h-9`), con `touch-manipulation`.
- El calendario tiene dos implementaciones, no una grilla que se encoge:
  `WeeklySchedule` (grilla, `lg+`) y `MobileDaySchedule` (un día a la vez,
  con la tira de días `DayStrip`).

### Mobile (`< lg`)

La pantalla es **el día**, no la semana: barra superior (logo + perfil), tira
de días (`DayStrip`), la lista del día (`MobileDaySchedule`) y una barra
inferior fija con Mis materias · **Agregar materias** · Exportar, en la zona
del pulgar.

- Todo lo que no es el día se abre como hoja inferior (`mobile/BottomSheet`):
  título visible, cerrar de 44 px y las acciones al pie.
- Objetivos táctiles de 44 px (más que los 36 de desktop).
- Inputs con fuente de 16 px (`text-base`): con menos, iOS hace zoom al
  enfocarlos.
- Lo que tiene que quedar arriba del teclado (el pie de Agregar) sigue a
  `visualViewport` con `useKeyboardInset`.
- Entre clases dice "Sin clase · N min". Nunca "Recreo": no sabemos qué pasa
  en ese intervalo.

> **Ojo con `cn()`:** `twMerge` descarta `leading-*` si después viene un
> tamaño de texto (`text-sm`, `text-[15px]`). En `cn(base, condicional)`,
> poner el tamaño antes del interlineado.

---

## 7. Checklist

Antes de dar por terminado un cambio de UI:

- [ ] ¿Metí color en el cromo? → sacarlo.
- [ ] ¿Usé `outline` donde `ghost` alcanzaba?
- [ ] ¿Un botón de sólo ícono sin `shape="circle"`?
- [ ] ¿Más de un `variant="default"` visible a la vez?
- [ ] ¿Clases de color de evento escritas a mano en vez de `eventColors.ts`?
- [ ] ¿Animación nueva sin su `motion-reduce:`?
- [ ] ¿Agregué algo a la navbar? → probarlo a 375px.
- [ ] ¿Ícono sin `aria-label`?
- [ ] ¿Tres líneas del mismo tono en una tarjeta? → atenuar las secundarias.
- [ ] ¿Horas sin `tabular-nums`?
- [ ] Mobile: ¿áreas táctiles de menos de 44 px o inputs de menos de 16 px?
