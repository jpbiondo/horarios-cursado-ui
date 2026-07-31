# Horarios UTN

Aplicación web para armar y visualizar horarios de materias de la UTN. Permite crear varios perfiles, explorar posibles combinaciones de cursadas y exportar a PNG o calendario ICS.

## Funcionalidades

- **Buscar materias** por carrera, plan y comisión **o por materia** (tabs)
- **Selector de cuatrimestre**: cada semestre tiene sus propios perfiles
- **Perfiles múltiples**: crear, renombrar, duplicar y eliminar perfiles
- **Vista semanal** con indicador de hora actual
- **Exportar** a imagen PNG
- **Colores por materia** (paleta de 10 colores distintos)
- **Detección de superposición** de horarios (aviso si superan 45 min)
- **Toasts** para errores y avisos
- **Tema claro/oscuro**
- **Responsive** con sidebar en desktop y sheet en móvil

Los datos se guardan en `localStorage` (sin backend).

## Cómo usar

1. Selecciona carrera y plan
2. Elige **Por Comisión** o **Por Materia** y selecciona la comisión o materia
3. Busca las materias y añádelas al horario
4. Crea perfiles para comparar distintas combinaciones
5. Exporta tu horario final

## Desarrollo

```bash
npm install
npm run dev
```

## Tests

```bash
npm run test        # single run
npm run test:watch  # watch mode
```

## Build

```bash
npm run build
```

## Semestres

Los cuatrimestres se leen de la tabla `semestre`, así que **no hace falta tocar
código ni redeployar al empezar un semestre nuevo**: alcanza con cargar los
datos en la base.

- La fila cuyo id es `ANUAL_SEMESTRE_ID` (2) representa las materias **anuales**.
  No es un cuatrimestre seleccionable: se incluye siempre en la búsqueda, sea
  cual sea el semestre activo.
- El resto de las filas de `semestre` son los cuatrimestres seleccionables.
- El selector aparece en la navbar **solo cuando hay dos o más** cuatrimestres
  cargados. Con uno solo no habría nada que elegir, así que se oculta.
- Cada semestre guarda sus propios perfiles en `localStorage`, de modo que las
  materias de un cuatrimestre nunca se mezclan con las del otro.

Para dar de alta el 2do cuatrimestre:

```sql
insert into semestre (id, nombre) values (3, '2');
-- y luego las filas de carrera_plan_comision_materia con semestre_id = 3
```

El nombre de la fila (`'2'`) se traduce a la etiqueta que se muestra mediante
`SEMESTRE_LABELS` en `src/constants.ts`. Si aparece un nombre desconocido se
muestra tal cual.

## Configuración

Editar `src/constants.ts`:

- **Fechas para exportar ICS**: `SEMESTER_START`, `SEMESTER_END`
- **ID de las materias anuales**: `ANUAL_SEMESTRE_ID`
- **Semestre preseleccionado**: `DEFAULT_SEMESTRE_ID`
- **Etiquetas de los cuatrimestres**: `SEMESTRE_LABELS`

## Contribuir

Las contribuciones son bienvenidas.

1. Haz fork del repositorio
2. Crea una rama para tu cambio (`git checkout -b feature/nombre-feature` o `fix/nombre-fix`)
3. Realiza tus cambios y asegúrate de que pasen los tests (`npm run test`)
4. Haz commit con mensajes claros (`git commit -m 'feat: descripción'`)
5. Envía un pull request hacia la rama `main`

## Reportar problemas

Si encuentras un bug o tienes una sugerencia:

1. Revisa si ya existe un issue abierto
2. Abre un [nuevo issue](https://github.com/jpbiondo/horarios-cursado-ui/issues/new) con:
   - Descripción clara del problema o la idea
   - Pasos para reproducir (si aplica)
   - Comportamiento esperado vs actual
   - Capturas de pantalla (si ayudan)

## Stack

- React 19 + TypeScript
- Vite
- Tailwind CSS
- Radix UI
- Supabase (API de carreras/planes/comisiones)
- Sonner (toasts)
