# Horarios UTN

Armá y compará tus horarios de cursada de la UTN FRM. Probá distintas combinaciones y guardá alternativas.

**[👉 Usar la app](https://horarios-utn.vercel.app)**

![Captura de Horarios UTN](public/og-image.png)

> Proyecto independiente, no es una aplicación oficial de la UTN.

## Motivación

Armar un calendario semanal con las materias cursadas en cada semestre no es algo que tome mucho tiempo cuando sabés con certeza qué materias vas a cursar. Simplemente consultás la página de horarios de la UTN, armás una hoja de Excel o a mano y a lo sumo 20 minutos después ya lo tenés armado.

El problema surge cuando no sabés con certeza qué materias vas a cursar que sucede a menudo y por diversos motivos como cuando: dependés de aprobar una correlativa o cursado condicional para cursar una materia, estás dudando entre distintas materias electivas o no conseguís cupos para la comisión o materia que buscabas.

Como una propuesta de solución el armado rápido de distintos horarios se crea la página de Horarios UTN. Así, podés anticiparte a cualquier imprevisto o capaz descubrir un horario mejor que lo que habrías elegido en primer lugar.

## Funcionalidades

- **Buscar materias** por carrera, plan y comisión o por materia.
- **Personalización de horarios**: ¿Hay alguna materia faltante o la materia está pero el horario está incorrecto? Entonces podés agregarla o modificar sus horarios
- **Perfiles múltiples**: creá, renombrá, duplicá y eliminá perfiles para comparar combinaciones
- **Detección de superposiciones**: avisa si dos materias se pisan más de 45 minutos
- **Exportar a calendario**: Google Calendar, Apple Calendar, Outlook o archivo `.ics`, con fechas de inicio y fin del cuatrimestre y alarma opcional
- **Exportar a imagen** PNG, con recorte de horas
- **Vista semanal** con indicador de la hora actual y un color por materia
- **Tema claro y oscuro**
- **Responsive**: vista semanal en desktop y vista diaria en móvil

No necesitás una cuenta, tus horarios se guardan en el navegador (con `localStorage`).

## Cómo usar

1. Hacé click en el botón **Agregar materias** (`Ctrl + K` en Windows y `⌘ + K` en Mac)
2. Elegí **carrera** y **plan**.
3. Ingresá el nombre de la comisión o la materia en el buscador o filtrá por año y comisión.
4. Seleccioná las materias que querás agregar y hacé click en "Agregar".
5. Creá otros perfiles para evaluar las distintas alternativas.
6. Exportá tu horario final como PNG o a tu calendario (con `.ics`).

## Desarrollo

Requisitos: Node.js 20 o superior.

```bash
git clone https://github.com/jpbiondo/horarios-cursado-ui.git
cd horarios-cursado-ui
npm install
cp .env.example .env
npm run dev
```

`.env.example` apunta a la base de Supabase de producción con la clave
publicable, que es pública: es la misma que viaja en el bundle del navegador. Si querés usar tu propia instancia, cambiá estas variables:

| Variable                        | Qué es                                |
| ------------------------------- | ------------------------------------- |
| `VITE_SUPABASE_URL`             | URL del proyecto de Supabase          |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave publicable (`sb_publishable_…`) |

### Scripts

```bash
npm run dev         # servidor de desarrollo
npm run build       # chequeo de tipos y build de producción
npm run preview     # sirve el build localmente
npm run lint        # ESLint
npm run test        # tests (una sola corrida)
npm run test:watch  # tests en modo watch
```

## Datos

Las materias y los horarios vienen de Supabase. La app lee estas tablas:

| Tabla                                   | Contenido                                      |
| --------------------------------------- | ---------------------------------------------- |
| `carrera`                               | Carreras                                       |
| `carrera_plan`                          | Planes de cada carrera                         |
| `carrera_plan_comision`                 | Comisiones de cada plan                        |
| `carrera_plan_materia`                  | Materias de cada plan                          |
| `materia`                               | Nombre y abreviatura de cada materia           |
| `carrera_plan_comision_materia`         | Qué materias dicta cada comisión, por semestre |
| `carrera_plan_comision_materia_horario` | Día y horario de cada cursada                  |
| `dia`                                   | Días de la semana                              |
| `semestre`                              | Semestres (1er, 2do y anual)                   |

### Base de datos propia

[`schema.sql`](schema.sql) tiene las tablas, las relaciones y las políticas
RLS (lectura pública, sin escritura). Para armar tu propia instancia:

1. Creá un proyecto en [Supabase](https://supabase.com).
2. Pegá el contenido de `schema.sql` en el **SQL Editor** y ejecutalo.
3. Cargá los datos.
4. Copiá la URL del proyecto y la clave publicable a tu `.env`.

## Semestres

Los cuatrimestres están definidos en `SEMESTRES`, en
[`src/constants.ts`](src/constants.ts). Cada uno tiene el `id` de la columna
`semestre_id` en la base, su etiqueta y las fechas aproximadas de inicio y fin
que se usan al exportar a calendario.

- El id `ANUAL_SEMESTRE_ID` (2) representa las materias **anuales**. No es un
  cuatrimestre seleccionable: se incluye siempre en la búsqueda, cualquiera
  sea el cuatrimestre elegido.
- Cada cuatrimestre guarda sus propios perfiles en `localStorage`, así las
  materias de uno nunca se mezclan con las del otro.
- Mientras `SEMESTRE_FIJO_ID` tenga valor, la app fuerza ese cuatrimestre y el
  selector se ve pero no se puede cambiar. Hoy está en `3` (2do semestre)
  porque es el único con datos cargados.

Para habilitar otro cuatrimestre:

1. Cargá las filas de `carrera_plan_comision_materia` con su `semestre_id`.
2. Si es un cuatrimestre nuevo, agregalo a `SEMESTRES`.
3. Poné `SEMESTRE_FIJO_ID` en `null` para habilitar el selector.
4. Revisá las fechas `inicio` y `fin`: son aproximadas y hay que ajustarlas
   cada año según el calendario académico. El usuario igual puede cambiarlas
   al exportar.

## Deploy

La app está desplegada en Vercel. [`vercel.json`](vercel.json) redirige todas las rutas a `index.html` para que funcione el router del lado del cliente.

## Contribuir

Las contribuciones son bienvenidas. Seguí los siguientes pasos para contribuir:

1. Hacé fork del repositorio.
2. Creá una rama para tu cambio (`feature/nombre` o `fix/nombre`).
3. Hacé tus cambios y verificá que pasen `npm run lint` y `npm run test`.
4. Usá mensajes de commit claros, por ejemplo `feat: descripción`.
5. Abrí un pull request hacia `main`.

## Reportar problemas

Si encontrás un bug o tenés una sugerencia:

1. Fijate si ya hay un issue abierto sobre lo mismo.
2. Abrí un [nuevo issue](https://github.com/jpbiondo/horarios-cursado-ui/issues/new) con:
   - Una descripción clara del problema o la idea
   - Los pasos para reproducirlo, si aplica
   - Qué esperabas que pasara y qué pasó
   - Capturas de pantalla, si ayudan

## Stack

- React 19 + TypeScript
- Vite
- Tailwind CSS
- Radix UI
- React Router
- Supabase
- Sonner (toasts)
- Vitest + Testing Library

## Pendientes

- [ ] Añadir soporte para exportar en PDF
- [ ] Añadir exportación directa para Google Calendar, Apple Calendar y Outlook mediante enlaces. En lugar de descargar el `.ics` y subirlo, que se exporte a la plataforma directamente.
