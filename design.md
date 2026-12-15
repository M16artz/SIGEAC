# Diseño de interfaz — SIGEAC (SEC-UNL)

**Documento reconstruido.** Este archivo no existía en el árbol de trabajo ni en el
historial de `git log --all` al iniciar la auditoría. Se reconstruye desde el código
vigente, sin rediseñar la identidad visual aprobada.

| Dato | Valor |
|---|---|
| Repositorio | SIGEAC / aplicación SEC-UNL |
| Rama auditada | `Flores_Emilio` |
| HEAD base | `51a813890328fd817c11729e8fd83f88b156d3e2` |
| `main` integrado | `5f993a49` |
| Estado del árbol | cambios de auditoría sin commit |
| Fecha local | 2026-12-14 |
| Alcance | 30 rutas: 29 pantallas autenticadas + inicio de sesión |
| Autoridad visual | tokens y estilos existentes; no se introdujo un rediseño |

El objetivo de este documento es fijar las reglas de diseño que ya usa la
aplicación, para que las correcciones de accesibilidad y responsive no alteren
la identidad institucional. Las decisiones de accesibilidad se detallan en
[`frontend-audit.md`](frontend-audit.md).

---

## 1. Principios de diseño

1. **Identidad institucional primero.** Azul, rojo, blanco y fondo gris lavanda
   provienen de los tokens de marca; no se sustituyen por paletas genéricas.
2. **Una sola superficie de contenido.** Las páginas internas usan tarjetas
   blancas sobre el fondo `#eaeaf1`, con tipografía oscura y acentos azules.
3. **Navegación estable.** La barra lateral conserva el rail de módulos y el
   submenú; en móvil se convierte en un panel deslizante con cierre explícito.
4. **Legibilidad antes que decoración.** El contraste, el tamaño de texto y el
   foco visible tienen prioridad sobre sombras o animaciones.
5. **Sin cambios de identidad por accesibilidad.** Los ajustes de foco,
   contraste, estados y responsive usan los mismos tokens y componentes.
6. **Backend como autoridad.** Los roles del frontend son una mejora de
   experiencia; la API sigue validando permisos y ámbitos.

---

## 2. Identidad visual

### 2.1 Paleta institucional

Tokens declarados en [`frontend/src/tailwind.css`](frontend/src/tailwind.css),
líneas 8–20.

| Token | Hex | Uso principal | Contraste medido |
|---|---|---|---|
| `--color-institutional-blue` | `#084878` | Texto de marca, encabezados, botones primarios, rail | 9.51:1 sobre blanco; 7.94:1 sobre fondo |
| `--color-institutional-red` | `#b7353e` | Acento, cierre de sesión, marcas de sección | 5.85:1 sobre blanco |
| `--color-institutional-white` | `#ffffff` | Superficies, texto sobre azul/rojo | 9.51:1 sobre azul; 5.85:1 sobre rojo |
| `--color-institutional-bg` | `#eaeaf1` | Fondo general de la aplicación | — |
| `--color-institutional-blue-soft` | `#eaf2fa` | Fondos de encabezados de tabla y badges | Azul 8.41:1 sobre este fondo |
| `--color-institutional-teal` | `#087e78` | Acento secundario | 4.92:1 sobre blanco |
| `--color-status-danger` | `#ef392e` | Indicador de estado; no se usa como texto corrido | 3.97:1 sobre blanco (no textual) |
| `--color-status-info` | `#377cf5` | Indicador informativo | 3.91:1 sobre blanco (no textual) |
| `--color-status-success` | `#2ca653` | Indicador de éxito | 3.14:1 sobre blanco (no textual) |
| `--color-status-warning` | `#f4b12d` | Indicador de advertencia | 1.88:1 sobre blanco (solo fondo/borde) |

Neutros y texto:

| Token / regla | Hex | Uso | Contraste |
|---|---|---|---|
| Texto principal | `#172033` | Cuerpo heredado de `:root` | 16.27:1 sobre blanco; 13.59:1 sobre fondo |
| Texto secundario | `#526173` | Ayudas y metadatos | 6.33:1 sobre blanco; 5.29:1 sobre fondo |
| Párrafos internos | `#475569` | Regla `#main-content p` en [`styles.scss`](frontend/src/styles.scss), líneas 93–96 | 7.58:1 sobre blanco; 6.33:1 sobre fondo |
| Borde de control | `#64748b` | `--sigeac-control-border` | 3.97:1 sobre fondo; 4.76:1 sobre blanco (cumple 3:1 no textual) |
| Divisor | `#e5edf6` | `--sigeac-divider` | Uso decorativo |

**Regla:** los colores de estado (`status-*`) se reservan para puntos, badges o
bordes. No se usan como color de texto normal porque varios no alcanzan 4.5:1.
El detalle de contraste y los umbrales aplicados están en
[`frontend-audit.md`](frontend-audit.md), sección 8.

### 2.2 Tipografía

Declarada en [`frontend/src/tailwind.css`](frontend/src/tailwind.css), líneas 21–26.

| Rol | Cadena | Uso |
|---|---|---|
| Display | `"Akzidenz-Grotesk", "Inter", ui-sans-serif, system-ui, ...` | Títulos y encabezados; si la fuente comercial no está instalada cae en Inter |
| Acento | `"Comfortaa", "Poppins", ui-sans-serif, ...` | Acentos de marca |
| Texto | `"Poppins", ui-sans-serif, system-ui, ...` | Cuerpo, formularios, navegación |

Las fuentes se cargan desde Google Fonts en [`frontend/src/index.html`](frontend/src/index.html),
líneas 8–12 (`display=swap`). Si la red no está disponible, la aplicación usa
las fuentes del sistema de la cadena de respaldo; no se bloquea el renderizado.

Jerarquía base en [`frontend/src/styles.scss`](frontend/src/styles.scss):

- `h2`: 1.45 rem, 700, azul institucional (líneas 68–75).
- `h3`: 1.05 rem, 700 (líneas 232–238).
- `h4`: 0.95 rem, 700 (líneas 240–246).
- Cuerpo: `line-height: 1.5`, tamaño heredado; formularios a 0.875 rem.
- Páginas migradas: `clamp(1.75rem, 1.5rem + .75vw, 2.25rem)` para títulos
  principales en [`_internal-pages.scss`](frontend/src/app/shared/styles/_internal-pages.scss),
  líneas 17–28.

### 2.3 Superficies, radios y sombras

- Fondo de aplicación: `#eaeaf1`.
- Tarjeta de página: `#ffffff`, borde `#e5edf6`, radio `1.5rem`, sombra azul
  muy suave (`_internal-pages.scss`, líneas 7–15).
- Tarjetas internas: `.sigeac-card` en [`styles.scss`](frontend/src/styles.scss),
  línea 206.
- Radios de control: `0.6rem`; botones y campos comparten esa geometría.
- No se usan bordes redondeados en el shell: sidebar, rail y panel principal
  mantienen esquinas rectas (`app-layout.component.scss`, líneas 228–232).

---

## 3. Estructura de la aplicación

### 3.1 Shell de escritorio

El shell está en [`app-layout.component.html`](frontend/src/app/core/layout/app-layout.component.html)
y [`app-layout.component.scss`](frontend/src/app/core/layout/app-layout.component.scss).

| Elemento | Regla |
|---|---|
| Panel principal | `main` a pantalla completa, `overflow: hidden`, con scroll interno en `.main-scroll` |
| Sidebar | 365 px en escritorio (`lg`), fija a la izquierda |
| Rail de módulos | 72 px de ancho, fondo azul institucional |
| Submenú | Columna flexible, scroll propio, etiquetas con ajuste de línea |
| Contenido | `.main-scroll` con padding responsive `1.25rem` → `2.5rem` y `overflow-x: hidden` |
| Pie | Texto institucional “no constituye acreditación”, 12 px, `text-slate-600` |

El panel principal se desplaza 365 px en escritorio
(`app-layout.component.scss`, líneas 216–226) para dejar visible la barra
lateral. El contenido nunca se superpone al rail.

### 3.2 Navegación lateral

- El rail usa botones con `aria-pressed` para el módulo activo y `aria-label`
  con el nombre del módulo.
- El submenú usa enlaces `routerLink`, `routerLinkActive` y
  `ariaCurrentWhenActive="page"`.
- Los ítems sin rol asignado no se muestran; la lista y los roles viven en
  [`app-layout.navigation.ts`](frontend/src/app/core/layout/app-layout.navigation.ts),
  líneas 47–160.
- En escritorio no hay trampa de foco; el orden es rail → submenú → contenido.
- En móvil el panel se abre con el botón de menú, recibe el foco en el botón de
  cierre y atrapa `Tab`/`Shift+Tab` hasta que se cierre con `Escape`, con el
  botón de cierre o con el fondo.

### 3.3 Cabecera y perfil

- Cabecera discreta con breadcrumb “SIGEAC / módulo” y perfil alineado a la
  derecha; no añade una barra visual nueva.
- El botón de perfil expone `aria-expanded` y `aria-controls`.
- El menú de perfil se cierra al perder el foco (`focusout`) y con `Escape`.
- El nombre y el rol se truncan con `min-width: 0`; en pantallas menores a
  480 px el perfil ocupa el ancho disponible.

### 3.4 Contenido y pie

- Cada pantalla usa el patrón `.sigeac-page` → `.sigeac-page-header` +
  `.sigeac-page-body` cuando la vista está migrada.
- El pie global se renderiza al final del contenido, fuera del `router-outlet`,
  y se oculta en la pantalla de inicio de sesión.
- El pie no es un elemento flotante: no tapa el foco ni el contenido.

### 3.5 Comportamiento móvil

| Breakpoint | Comportamiento |
|---|---|
| `max-width: 1023px` | Sidebar oculta con `translateX(-100%)`; al abrir pasa a `translateX(0)`; `main` recibe `inert` |
| `min-width: 1024px` | Sidebar visible; contenido desplazado 365 px |
| `max-width: 480px` | Perfil a ancho completo; menú de perfil sin ancho máximo forzado |
| `max-width: 640px` / `pointer: coarse` | Campos y botones táctiles con altura mínima y espaciado adicional |

La transición es solo de `transform` (0.25 s), declarada en
`app-layout.component.scss`, líneas 192–202. **No se anima `visibility`**: eso
impedía que el botón de cierre recibiera foco al abrir el panel. Con
`prefers-reduced-motion: reduce`, la transición se desactiva (líneas 204–206).

---

## 4. Componentes y patrones

### 4.1 Página interna

```
.sigeac-page
  .sigeac-page-header   → título, descripción, badges
  .sigeac-page-body     → secciones, formularios, tablas, alertas
```

- Una sola tarjeta exterior; las secciones internas se separan con divisores,
  no con cajas anidadas.
- Los encabezados de sección usan `h3`/`h4` y `aria-labelledby` cuando
  corresponde.
- Las páginas que aún no usan `.sigeac-page` conservan sus contenedores
  históricos; no se rediseñaron en esta auditoría.

### 4.2 Botones

- Primario: fondo azul institucional, texto blanco, radio 0.6 rem.
- Secundario: fondo blanco, borde azul, texto azul.
- Peligro: variantes `--danger` y `--danger-soft` con texto oscuro/rojo.
- Tamaño compacto: `--sm` con altura mínima táctil; usado en tablas y paginación.
- `:disabled` usa opacidad y borde discontinuo; no se depende solo del color.
- Todo botón iconográfico lleva `aria-label` y su SVG lleva `aria-hidden="true"`.

### 4.3 Formularios

- Cada campo tiene `<label for="...">` visible; cuando el diseño usa ayuda, se
  enlaza con `aria-describedby`.
- Los campos de texto usan `autocomplete` cuando recogen información personal
  (por ejemplo, usuario y contraseña actual en el login).
- Los mensajes de error de formulario se muestran con `role="alert"`; los
  mensajes de progreso o resultado usan `role="status"`.
- Los formularios extensos se agrupan en `fieldset`/`legend` o en secciones con
  encabezado y `aria-labelledby`.

### 4.4 Tablas

- Todas las tablas de datos llevan `caption` (visible o `.sr-only`) y celdas de
  encabezado con `scope="col"` o `scope="row"`.
- El contenedor con scroll horizontal usa `.sigeac-table-scroll`, `tabindex="0"`,
  `role="region"` y `aria-label` para que el teclado pueda recorrerlo.
- En móvil la tabla se desplaza dentro de su región; la página no genera scroll
  horizontal.

### 4.5 Mensajes y estados

| Estado | Patrón |
|---|---|
| Carga | Texto “Consultando…” / “Cargando…” con `role="status"` y `aria-busy="true"` en la región |
| Vacío | Mensaje explícito con `role="status"` (“No hay…”), sin tabla vacía sin explicación |
| Error de API/red | Texto con `role="alert"`, lenguaje de reintento y sin stack traces |
| Restricción de rol | Redirección a `/access?denied=<módulo>` y alerta `role="alert"` en la pantalla de acceso |
| Operación exitosa | Mensaje `role="status"` y notificación transitoria; no se usa solo color |

---

## 5. Accesibilidad incorporada al diseño

### 5.1 Foco y teclado

- Regla global `:focus-visible` con contorno azul de 0.2 rem y desplazamiento
  0.2 rem ([`styles.scss`](frontend/src/styles.scss), líneas 50–55).
- Sobre el rail azul el contorno es blanco; sobre el ítem activo vuelve a azul
  (líneas 57–64).
- En modo `forced-colors` el contorno usa `Highlight` (líneas 535–541).
- El enlace “Saltar al contenido principal” es el primer elemento tabulable y
  mueve el foco a `#main-content` (`tabindex="-1"`).
- El panel móvil usa `inert` en el contenido de fondo y devuelve el foco al
  disparador al cerrar.

### 5.2 Semántica

- Un solo `main`; `nav` con nombres accesibles (“Navegación principal”,
  “Módulos”, “Submenú del módulo”).
- Encabezados jerárquicos; las páginas migradas usan `h1`/`h2` y las secciones
  `h2`/`h3`/`h4`.
- Tablas con `caption` y `scope`; listas reales (`ul`/`ol`) para colecciones.
- Iconos decorativos con `aria-hidden="true"`; el significado se expresa en
  texto o en el nombre accesible del control.

### 5.3 Contraste y tamaño

- Texto normal: objetivo mínimo 4.5:1; texto grande: 3:1.
- Componentes y bordes: mínimo 3:1.
- Los textos secundarios sobre fondo usan `#475569` (6.33:1), no `#64748b`
  (3.97:1) cuando el texto es pequeño.
- Los colores de estado no se usan como texto; se acompañan de etiqueta.

### 5.4 Movimiento

- No hay carruseles, parallax ni animaciones automáticas.
- Las transiciones se limitan a color, transformación y opacidad.
- `prefers-reduced-motion` desactiva las transiciones del sidebar y de los
  botones.

---

## 6. Responsive y reflow

| Viewport de prueba | Resultado |
|---|---|
| 1280 × 720 | Métricas de laboratorio de las 29 pantallas autenticadas |
| 390 × 844 | Suite E2E móvil + 30/30 rutas sin overflow horizontal |
| 320 × 640 | 30/30 rutas sin overflow horizontal, también con espaciado de texto WCAG inyectado |

Reglas que sostienen el resultado:

- `overflow-x: hidden` en `.main-scroll`; las tablas anchas se desplazan dentro
  de `.sigeac-table-scroll`.
- `min-width: 0` en contenedores flex y `overflow-wrap: anywhere` en textos
  largos.
- Etiquetas del submenú con `whitespace-normal break-words`.
- Formularios a ancho completo con `max-width: 42rem`; no se fuerza ancho fijo
  en móvil.
- El menú móvil usa `min(92vw, 365px)`, por lo que no desborda en 320 px.

Estas comprobaciones son de laboratorio; no sustituyen una prueba con usuarios
reales ni con lectores de pantalla.

---

## 7. Mapa de rutas y roles

Los roles son los declarados en `NAV_MODULES` y en los `data.roles` de las rutas.
La API sigue siendo la autoridad final. “Autenticado” significa cualquier
identidad con sesión válida.

| # | Ruta | Pantalla | Roles de acceso | Título del documento |
|---:|---|---|---|---|
| 1 | `/access/login` | Iniciar sesión | Público | Iniciar sesión |
| 2 | `/access` | Inicio / acceso | Autenticado | Acceso y ámbitos |
| 3 | `/access/users` | Usuarios y asignaciones | `FUNCTIONAL_ADMIN` | Usuarios y asignaciones |
| 4 | `/access/conflicts` | Conflictos y excepciones | `FUNCTIONAL_ADMIN` | Conflictos y excepciones |
| 5 | `/access/audit` | Auditoría de acceso | `FUNCTIONAL_ADMIN`, `COORDINATOR` | Auditoría de acceso |
| 6 | `/careers` | Catálogo de carreras | Autenticado | Catálogo de carreras |
| 7 | `/models` | Modelo de evaluación | `FUNCTIONAL_ADMIN`, `COORDINATOR` | Modelo de evaluación |
| 8 | `/models/history` | Historial de versiones | `FUNCTIONAL_ADMIN`, `COORDINATOR` | Historial de versiones |
| 9 | `/models/compare` | Comparar versiones | `FUNCTIONAL_ADMIN`, `COORDINATOR` | Comparar versiones |
| 10 | `/models/audit` | Auditoría de modelos | `FUNCTIONAL_ADMIN`, `COORDINATOR` | Auditoría de modelos |
| 11 | `/processes` | Procesos de autoevaluación | `FUNCTIONAL_ADMIN`, `COORDINATOR`, `PROCESS_AUTHORITY` | Procesos de autoevaluación |
| 12 | `/processes/:processId` | Detalle del proceso | `FUNCTIONAL_ADMIN`, `COORDINATOR`, `PROCESS_AUTHORITY` | Detalle del proceso |
| 13 | `/processes/:processId/planning` | Planificación del proceso | `FUNCTIONAL_ADMIN`, `COORDINATOR`, `PROCESS_AUTHORITY` | Planificación del proceso |
| 14 | `/processes/:processId/activities` | Actividades del proceso | `FUNCTIONAL_ADMIN`, `COORDINATOR`, `PROCESS_AUTHORITY` | Actividades del proceso |
| 15 | `/evidence` | Bandeja de evidencias | `RESPONSIBLE` | Evidencias |
| 16 | `/evidence/new` | Nueva evidencia | `RESPONSIBLE` | Nueva evidencia |
| 17 | `/evidence/versions/:versionId` | Cobertura y versión | `RESPONSIBLE` | Cobertura y versión de evidencia |
| 18 | `/evidence/versions/:versionId/edit` | Editar borrador | `RESPONSIBLE` | Editar borrador de evidencia |
| 19 | `/evidence/versions/:versionId/history` | Historial de la evidencia | `RESPONSIBLE` | Historial de versiones |
| 20 | `/evidence/audit` | Auditoría de evidencias | `FUNCTIONAL_ADMIN`, `COORDINATOR` | Auditoría de evidencias |
| 21 | `/reviews` | Bandeja de revisión | `REVIEWER` | Revisión documental |
| 22 | `/reporting` | Tablero documental | `COORDINATOR` | Seguimiento documental |
| 23 | `/reporting/history` | Historial documental | `COORDINATOR` | Cortes documentales e historial |
| 24 | `/reporting/closure` | Cierre documental | `COORDINATOR` | Cierre de fase documental |
| 25 | `/reports` | Flujo de informes | `COORDINATOR`, `PROCESS_AUTHORITY` | Hallazgos, consolidación y ciclo del informe |
| 26 | `/improvement` | Plan de mejora | `COORDINATOR`, `PROCESS_AUTHORITY`, `RESPONSIBLE`, `REVIEWER` | Planes de mejora y seguimiento |
| 27 | `/archive` | Archivo de procesos | `COORDINATOR`, `PROCESS_AUTHORITY` | Archivo y cierre integral |
| 28 | `/evaluations` | Valoración por indicador | `EVALUATOR`, `ACADEMIC_COMMITTEE` | Valoración académica manual |
| 29 | `/evaluations/quantitative` | Variables y cálculo | `EVALUATOR`, `ACADEMIC_COMMITTEE` | Variables y cálculo cuantitativo |
| 30 | `/evaluations/reconciliation` | Discrepancias y conciliación | `EVALUATOR`, `ACADEMIC_COMMITTEE` | Discrepancias y conciliación académica |

Los títulos se aplican con el campo `title` de Angular Router en cada
`*.routes.ts`; se verificaron los 30 en navegador (29 pantallas autenticadas +
login).

---

## 8. Rendimiento visual y carga

- Build de producción: **396.52 kB** iniciales en bruto, **103.58 kB** de
  transferencia estimada; `main` 132.21 kB / 33.89 kB; estilos 51.27 kB / 7.84 kB.
- Rutas con carga diferida (`loadChildren`) por módulo; los paquetes de
  funcionalidad no forman parte del bundle inicial.
- Sin imágenes hero ni video; el único recurso de imagen relevante es el logo
  del sidebar.
- Las fuentes de Google se cargan con `display=swap`; el intercambio de fuente
  puede producir un desplazamiento pequeño en el primer render.
- En laboratorio, 28/30 rutas quedaron con CLS ≤ 0.1; dos rutas
  (`/access/users` 0.1102 y `/careers` 0.116) superan levemente el umbral por
  paneles que aparecen tras la carga y por el intercambio de fuente. El detalle
  y las recomendaciones están en [`frontend-audit.md`](frontend-audit.md),
  sección 9.

---

## 9. Reglas de mantenimiento

Antes de modificar una pantalla:

1. Reutilizar los tokens de [`tailwind.css`](frontend/src/tailwind.css) y las
   clases `.sigeac-*`; no introducir colores fuera de la paleta.
2. Mantener los landmarks y el skip link del shell; no duplicar `main`.
3. Etiquetar todo control; usar `role="alert"` para errores y `role="status"`
   para progreso/vacío.
4. No usar color como único indicador; acompañar con texto o icono.
5. Verificar el foco visible y el orden de tabulación en escritorio y móvil.
6. Probar 320 × 640 y 390 × 844; las tablas deben desplazarse dentro de su
   región, no la página.
7. Mantener `prefers-reduced-motion` y `forced-colors`.
8. Actualizar el título de la ruta si se añade una pantalla nueva.
9. No cambiar la identidad visual aprobada para “mejorar” la accesibilidad:
   ajustar contraste, foco o espaciado dentro de los tokens existentes.
10. Registrar en `frontend-audit.md` cualquier excepción o pendiente.

---

## 10. Fuentes de verdad

| Tema | Archivo |
|---|---|
| Tokens de marca | [`frontend/src/tailwind.css`](frontend/src/tailwind.css) |
| Estilos globales y foco | [`frontend/src/styles.scss`](frontend/src/styles.scss) |
| Shell y navegación | [`frontend/src/app/core/layout/app-layout.component.*`](frontend/src/app/core/layout/) |
| Módulos y roles | [`frontend/src/app/core/layout/app-layout.navigation.ts`](frontend/src/app/core/layout/app-layout.navigation.ts) |
| Rutas | [`frontend/src/app/app.routes.ts`](frontend/src/app/app.routes.ts) y `features/**/*.routes.ts` |
| Guard de roles | [`frontend/src/app/features/access/access.guard.ts`](frontend/src/app/features/access/access.guard.ts) |
| Páginas internas | [`frontend/src/app/shared/styles/_internal-pages.scss`](frontend/src/app/shared/styles/_internal-pages.scss) |
| Pruebas de accesibilidad | [`tests/e2e/accessibility-complete-workflows.spec.ts`](tests/e2e/accessibility-complete-workflows.spec.ts) |
| Métricas de laboratorio | [`tests/acceptance/results/accessibility-lab-metrics.json`](tests/acceptance/results/accessibility-lab-metrics.json) |

**Límite:** este documento describe el diseño implementado y verificado en
laboratorio. No certifica conformidad WCAG global, ni valida la identidad
institucional ante la universidad. Esas decisiones requieren revisión humana y
datos de campo.
