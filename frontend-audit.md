# Auditoría del frontend — SIGEAC (SEC-UNL)

**Documento reconstruido.** `frontend-audit.md` no existía en el árbol de trabajo
ni en `git log --all` al iniciar esta revisión. Se reconstruye desde el código y
la evidencia ejecutada, sin reutilizar informes externos como si fueran
resultados actuales.

| Dato | Valor |
|---|---|
| Repositorio | SIGEAC / SEC-UNL |
| Rama | `Flores_Emilio` |
| HEAD base | `51a813890328fd817c11729e8fd83f88b156d3e2` |
| `main` integrado | `5f993a49` |
| Árbol auditado | HEAD base + cambios de auditoría sin commit |
| Fecha local | 2026-12-14 (registros UTC del 2026-12-15) |
| Alcance | 30 rutas: 29 pantallas autenticadas + login |
| Documento de diseño | [`design.md`](design.md) |

> **Límite de conformidad.** Este informe no declara conformidad WCAG 2.2 A/AA
> global. Documenta lo verificado en laboratorio, lo corregido y lo que sigue
> pendiente. No hubo datos de campo, lectores de pantalla reales ni prueba en
> Firefox.

---

## 1. Resumen ejecutivo

| Comprobación | Resultado | Denominador |
|---|---|---:|
| Rutas inventariadas y recorridas | 30/30 | 30 |
| Pantallas autenticadas con backend vivo y sin errores HTTP 4xx/5xx | 29/29 | 29 |
| Suite Playwright de accesibilidad | **31/31 PASS** (54.1 s) | 31 |
| Pruebas unitarias Angular | **204/204 PASS** en 45 archivos | 204 |
| Build de producción | PASS (396.52 kB brutos / 103.58 kB transferencia) | 1 |
| Lint (TS, HTML externo e inline) | PASS | 1 |
| Títulos de documento distintos de “SEC-UNL” | **30/30** | 30 |
| Responsive/reflow y espaciado de texto (320×640 y 390×844) | **60/60 sin incidencias** | 60 |
| Controles sin nombre accesible / imágenes sin `alt` | 0 / 0 | 60 comprobaciones |
| Objetivos táctiles < 24×24 px | 0 | 60 comprobaciones |
| Pares de tokens conformes a su umbral (texto 4.5:1 / no textual 3:1) | 18/18 | 18 |
| Rutas con CLS ≤ 0.1 en laboratorio | 28/30 | 30 |
| Criterios WCAG A/AA evaluados | 55 (30 cumple, 9 parcial, 2 no verificado, 14 N/A) | 55 |

**Conclusión corta:** las incidencias P1 detectadas en navegación móvil, roles,
títulos, estados de API y tablas quedaron corregidas y cubiertas por pruebas.
Quedan dos rutas con CLS levemente superior a 0.1, la verificación con lector de
pantalla/Firefox y las suites que requieren PostgreSQL. Por ello **no se declara
conformidad global**.

---

## 2. Método, entorno y límites

### 2.1 Fases ejecutadas

1. **Inspección estática** de rutas, plantillas, estilos, guards y servicios.
2. **Pruebas unitarias** de Angular (`vitest`).
3. **E2E Playwright** contra backend real con datos sintéticos, sin mocks HTTP:
   teclado, landmarks, nombres accesibles, tablas, foco, footer y móvil.
4. **Contraste** calculado con la fórmula de luminancia relativa WCAG.
5. **Responsive/reflow** en 320×640 y 390×844, incluido el espaciado de texto
   WCAG 1.4.12 inyectado.
6. **Métricas de laboratorio** sobre el build de producción servido
   estáticamente: navegación, FCP, LCP, CLS y transferencia.
7. **Revalidación de hallazgos previos** y descarte de falsos positivos.

### 2.2 Entorno

| Elemento | Valor |
|---|---|
| Sistema operativo | Windows 11 Home 10.0.26300 |
| Node / npm | v24.18.0 / 11.18.0 |
| Angular | 22.2.3 |
| Playwright | 1.64.1 |
| Navegador E2E | Microsoft Edge 159.0.4402.55 (`msedge`) |
| Navegador de complete-workflows | Chromium 156.0.8078.4 (no ejecutado) |
| Viewports | 1280×720; 390×844; 320×640 |
| Backend | Spring Boot 4.1.1, Java 21.0.5 (runtime del proceso), puerto 18086 |
| Perfiles backend | `sqlite-test,d6-mvp-test,d9-archive-test` |
| SQLite | `%TEMP%\sigeac-accessibility-e2e3.sqlite` |
| Frontend dev | `http://127.0.0.1:14206` con `proxy.d6.conf.json` |
| Build estático | `http://127.0.0.1:14207`, `dist/sec-unl-web/browser` |
| CORS | `http://127.0.0.1:14206` |
| Datos | sintéticos; no hay datos personales ni de campo |

Credenciales sintéticas usadas: `admin` / `Synthetic-Admin-2026`;
`coordinador`, `responsable`, `revisor`, `evaluador` / `Synthetic-User-2026`.
Cada usuario tiene **solo su rol principal**; no se usó `admin` para rutas de
evidencia porque la API lo deniega.

### 2.3 Límites

- **Sin datos de campo:** no se midieron usuarios, dispositivos, lectores de
  pantalla ni condiciones de red reales. Las cifras son de laboratorio.
- **Sin lector de pantalla real:** NVDA, JAWS y VoiceOver no se ejecutaron.
- **Sin Firefox:** la suite corre en Edge; la paridad entre motores no está
  demostrada.
- **Sin PostgreSQL:** `test:complete-workflows` y k6 no se pudieron ejecutar.
  No se fabricaron resultados.
- **Sin prueba de zoom de solo texto:** se probó reflow a 320 px y espaciado de
  texto, no el zoom de texto al 200% del navegador.
- **Una pasada por ruta:** las métricas de rendimiento son una muestra de
  laboratorio, no una distribución estadística.
- **Auditoría de contraste acotada a tokens:** se midieron los pares usados por
  los estilos compartidos; no se recorrió cada píxel de cada pantalla.

---

## 3. Inventario de rutas y roles

La tabla completa de roles y títulos está en [`design.md`](design.md), sección 7.
Esta tabla resume la ejecución E2E y las páginas con correcciones específicas.

| # | Ruta | Usuario E2E | E2E | Título | Nota |
|---:|---|---|---|---|---|
| 1 | `/access/login` | — (inválido) | PASS | Iniciar sesión | Validación y foco de contraseña |
| 2 | `/access` | `admin` | PASS | Acceso y ámbitos | Alerta `?denied=` y estadísticas |
| 3 | `/access/users` | `admin` | PASS | Usuarios y asignaciones | Carga/error/vacío |
| 4 | `/access/conflicts` | `admin` | PASS | Conflictos y excepciones | — |
| 5 | `/access/audit` | `admin` | PASS | Auditoría de acceso | — |
| 6 | `/careers` | `admin` | PASS | Catálogo de carreras | — |
| 7 | `/models` | `admin` | PASS | Modelo de evaluación | — |
| 8 | `/models/history` | `admin` | PASS | Historial de versiones | Carga/error/vacío |
| 9 | `/models/compare` | `admin` | PASS | Comparar versiones | Carga/error |
| 10 | `/models/audit` | `admin` | PASS | Auditoría de modelos | Carga/error/vacío |
| 11 | `/processes` | `coordinador` | PASS | Procesos de autoevaluación | — |
| 12 | `/processes/:processId` | `coordinador` | PASS | Detalle del proceso | Carga/error/no encontrado |
| 13 | `/processes/:processId/planning` | `coordinador` | PASS | Planificación del proceso | Carga/error/vacío |
| 14 | `/processes/:processId/activities` | `coordinador` | PASS | Actividades del proceso | `scope="col"` y vacío |
| 15 | `/evidence` | `responsable` | PASS | Evidencias | Carga/error/vacío |
| 16 | `/evidence/new` | `responsable` | PASS | Nueva evidencia | Carga/error |
| 17 | `/evidence/versions/:id` | `responsable` | PASS | Cobertura y versión | Carga/error/no encontrado |
| 18 | `/evidence/versions/:id/edit` | `responsable` | PASS | Editar borrador | Carga/error |
| 19 | `/evidence/versions/:id/history` | `responsable` | PASS | Historial de versiones | API real + sucesor |
| 20 | `/evidence/audit` | `admin` | PASS | Auditoría de evidencias | API real; admin/coordinador |
| 21 | `/reviews` | `revisor` | PASS | Revisión documental | — |
| 22 | `/reporting` | `coordinador` | PASS | Seguimiento documental | — |
| 23 | `/reporting/history` | `coordinador` | PASS | Cortes documentales e historial | — |
| 24 | `/reporting/closure` | `coordinador` | PASS | Cierre de fase documental | — |
| 25 | `/reports` | `coordinador` | PASS | Hallazgos, consolidación y ciclo del informe | — |
| 26 | `/improvement` | `coordinador` | PASS | Planes de mejora y seguimiento | — |
| 27 | `/archive` | `coordinador` | PASS | Archivo y cierre integral | — |
| 28 | `/evaluations` | `evaluador` | PASS | Valoración académica manual | Carga/error/vacío |
| 29 | `/evaluations/quantitative` | `evaluador` | PASS | Variables y cálculo cuantitativo | Carga/error |
| 30 | `/evaluations/reconciliation` | `evaluador` | PASS | Discrepancias y conciliación | Carga/error/vacío |

**Restricción de rol:** las rutas con `roleGuard` redirigen a
`/access?denied=<módulo>` cuando la identidad no tiene el rol. Se verificó con
`admin` en `/evidence` (denegado) y con `responsable` (permitido). La API sigue
siendo la autoridad; el guard es una mejora de experiencia, no un control de
seguridad.

---

## 4. Hallazgos revalidados y corregidos

| ID | Sev. | Hallazgo | Evidencia | Estado |
|---|---|---|---|---|
| F-01 | P1 | El panel móvil no movía el foco, no bloqueaba el fondo y el botón de cierre no era enfocable por una transición de `visibility`. | `app-layout.component.ts` 97–185; `app-layout.component.html` 20, 31–34, 117–126; `app-layout.component.scss` 192–200; E2E 147–176 | **Corregido** (revalidado 2026-12-17, Anexo K) |
| F-02 | P1 | Faltaba guard de rol en módulos; la navegación mostraba opciones que la API denegaba y la auditoría de evidencias era inaccesible para su rol natural. | `access.guard.ts` 22–36; `app.routes.ts` 8–17; `evidence.routes.ts` 13–24; `app-layout.navigation.ts` 47–160 | **Corregido** |
| F-03 | P1 | Solo las rutas `/access/**` fijaban `title`; 25/30 rutas conservaban “SEC-UNL”. | `*.routes.ts` de careers, models, processes, evidence, reviews, evaluations, reporting, reports, improvement y archive | **Corregido** (30/30 títulos) |
| F-04 | P1 | Faltaban estados de carga, error, vacío o no encontrado en páginas de modelos, procesos, evidencias, evaluaciones y acceso. | `model-history.page.ts` 21–38; `process-detail.page.ts` 25–36; `process-activities.page.ts` 21–42; `evidence-list.page.ts` 21–38; `evidence-version.page.ts` 30–76; `access-home.page.html` 22 | **Corregido** |
| F-05 | P1 | Tablas sin `scope` y estados vacíos sin semántica de estado; la tabla de actividades no tenía encabezados asociados. | `process-activities.page.ts` 30–33; E2E 126 | **Corregido** |
| F-06 | P1 | El login renderizaba el shell autenticado antes de resolver la ruta y producía un desplazamiento inicial. | `app-layout.component.ts` 28–37; `accessibility-lab-metrics.json` (`loginPage.cls`) | **Corregido** (CLS 0.0006) |
| F-07 | P2 | Mensajes de progreso/error sin `role="status"`/`role="alert"` ni `aria-busy` en varias vistas. | Ejemplos: `model-history.page.ts` 31–37; `evidence-history.page.ts` 25–29; `indicator-evaluation.page.ts` 49–50 | **Corregido** |
| F-08 | P2 | El pie global y su texto institucional no estaban presentes de forma consistente. | `app-layout.component.html` 102–104; E2E 132 | **Corregido** |

### 4.1 Detalle de las correcciones principales

- **Navegación móvil:** al abrir, el foco pasa al botón “Cerrar navegación”;
  `Tab`/`Shift+Tab` quedan atrapados dentro del panel; `Escape` cierra y
  devuelve el foco al disparador; `main` recibe `inert` mientras el panel está
  abierto. En navegación desde el panel se cierra y, si el foco estaba en el
  sidebar o en `body`, pasa a `#main-content`; si la ruta destino ya colocó el
  foco fuera del panel, se conserva. Detalle en el Anexo K.
- **Roles:** `roleGuard` deriva de `NAV_MODULES` o de `data.roles`; las rutas de
  evidencia separan al responsable (bandeja, nueva, versiones, edición,
  historial) de los auditores (`FUNCTIONAL_ADMIN`, `COORDINATOR`). La pantalla
  de acceso muestra una alerta `role="alert"` cuando recibe `?denied=`.
- **Títulos:** cada ruta declara un `title` en español; se comprobó en navegador
  que los 30 son distintos de “SEC-UNL”.
- **Estados:** las colecciones muestran “Consultando…”, “No hay…” y errores de
  API con lenguaje de reintento; los detalles distinguen “no encontrado” de
  error de red. Los botones se deshabilitan durante la operación y usan
  `aria-busy` en la región.
- **Evidencias:** la bandeja usa la API real; el historial recorre la cadena de
  versiones y permite crear la sucesora; la auditoría consulta
  `searchAudit` en lugar de datos de ejemplo.

---

## 5. Hallazgos descartados y falsos positivos

| ID | Hallazgo previo | Por qué se descartó | Evidencia |
|---|---|---|---|
| D-01 | “Todo `text-slate-500` sobre el fondo falla contraste”. | La regla global `#main-content p` impone `#475569` (7.58:1 sobre blanco, 6.33:1 sobre `#eaeaf1`). `#64748b` se usa como borde de control (3.97:1, umbral no textual 3:1). | `styles.scss` 93–96; `tailwind.css` 8–20; cálculo WCAG |
| D-02 | “`/reviews` tarda 30 s y la suite falla por la UI”. | La espera era del pool SQLite de una sola conexión: una petición de auditoría no autorizada retenía la conexión. Se corrigió el rol de la ruta y se reinició el backend; `/reviews` pasó en 1.7 s y la suite completa en 54.1 s. | Log del backend; `evidence.routes.ts` 23–24; ejecución final 31/31 |
| D-03 | “El botón de cierre móvil no puede recibir foco”. | La transición de `visibility` impedía enfocarlo en el mismo frame de apertura. Se eliminó esa transición y se conservó solo `transform`. | `app-layout.component.scss` 192–200; E2E móvil PASS |
| D-04 | “La auditoría de evidencias debe ser accesible para `RESPONSIBLE`”. | La API devuelve 403 para ese rol; el acceso correcto es `FUNCTIONAL_ADMIN`/`COORDINATOR`. La UI se alineó con la API. | Prueba HTTP 403; `evidence.routes.ts` 23–24 |
| D-05 | “26/31 pruebas E2E indican defectos de la aplicación”. | Los fallos provenían de usar `admin` en rutas de evidencia (redirección por rol) y del foco móvil ya corregido. Con el usuario correcto y el CSS ajustado: 31/31. | Ejecución final; `tests/e2e/accessibility-complete-workflows.spec.ts` 49–78 |

---

## 6. Cobertura de estados y semántica

- **Carga:** `loading()` + `finalize()` en páginas de modelos, procesos,
  evidencias, evaluaciones y acceso; texto visible con `role="status"`.
- **Error:** `error()` con `role="alert"`; se distingue error de API/red de
  “no encontrado” cuando la página lo permite.
- **Vacío:** mensajes explícitos en colecciones y listas; no se deja una tabla
  vacía sin explicación.
- **Restricción de rol:** redirección a `/access?denied=...` y alerta visible.
- **Operaciones:** botones deshabilitados durante el envío, `aria-busy` en la
  región y confirmación textual del resultado.
- **Tablas:** `caption`, `scope="col"`, región con scroll y `aria-label` cuando
  el contenido desborda.
- **Formularios:** `label`/`for`, ayudas con `aria-describedby`, errores
  asociados y `autocomplete` en el login.

No se encontraron controles visibles sin nombre accesible ni imágenes sin `alt`
en las 60 comprobaciones de las 30 rutas; las tablas de las 29 pantallas
autenticadas pasaron la verificación de `scope` en E2E.

---

## 7. Evaluación WCAG 2.2 A/AA

**Leyenda:** `C` cumple en el alcance auditado; `P` cumple parcialmente o con
verificación incompleta; `NV` no verificado; `N/A` no aplicable con justificación.
No se incluye 4.1.1 *Parsing* porque está obsoleto y fue retirado en WCAG 2.2.
Los criterios AAA quedan fuera del alcance.

### 7.1 Nivel A

| Criterio | Resultado | Justificación / evidencia |
|---|---|---|
| 1.1.1 Non-text Content | C | Logo con `alt`; SVG decorativos con `aria-hidden`; 0 imágenes sin `alt` en 60 comprobaciones. |
| 1.2.1 Audio-only and Video-only (Prerecorded) | N/A | No hay audio ni video pregrabado. |
| 1.2.2 Captions (Prerecorded) | N/A | No hay video pregrabado. |
| 1.2.3 Audio Description or Media Alternative (Prerecorded) | N/A | No hay video pregrabado. |
| 1.3.1 Info and Relationships | C | Un `main`, `nav` con nombres, `caption`/`scope`, `label`/`for`; 0 controles sin nombre. |
| 1.3.2 Meaningful Sequence | C | El orden del DOM sigue el orden visual en el shell y las páginas revisadas. |
| 1.3.3 Sensory Characteristics | C | Las instrucciones usan texto y etiquetas; no dependen solo de forma, tamaño o posición. |
| 1.4.1 Use of Color | C | Estados y errores se acompañan de texto; el color no es el único indicador. |
| 1.4.2 Audio Control | N/A | No hay audio que se reproduzca automáticamente. |
| 2.1.1 Keyboard | C | Login y 29 pantallas recorridas con Tab/Enter; controles operables. |
| 2.1.2 No Keyboard Trap | C | El panel móvil atrapa el foco de forma intencional y libera con `Escape`; no hay otras trampas. |
| 2.1.4 Character Key Shortcuts | N/A | No hay atajos de una sola tecla. |
| 2.2.1 Timing Adjustable | P | El backend aplica un timeout de inactividad de 30 min (`application.yml` 51; `SessionService.java` 177). No se encontró aviso previo ni acción para extender la sesión; falta revisar si aplica la excepción de seguridad. |
| 2.2.2 Pause, Stop, Hide | N/A | No hay contenido en movimiento, parpadeo o actualización automática. |
| 2.3.1 Three Flashes or Below Threshold | N/A | No hay destellos. |
| 2.4.1 Bypass Blocks | C | Enlace “Saltar al contenido principal” como primer tabulable. |
| 2.4.2 Page Titled | C | 30/30 títulos verificados en navegador. |
| 2.4.3 Focus Order | P | Login y panel móvil verificados; no se recorrió la secuencia completa de cada una de las 30 pantallas. |
| 2.4.4 Link Purpose (In Context) | C | Enlaces con texto o contexto de celda; iconos con `aria-label`; nombres accesibles probados. |
| 2.5.1 Pointer Gestures | N/A | No hay gestos multipunto ni trazados. |
| 2.5.2 Pointer Cancellation | C | Controles nativos; la activación ocurre en el evento de clic, no en la pulsación inicial. |
| 2.5.3 Label in Name | C | Los `aria-label` de botones icónicos coinciden con la acción visible. |
| 2.5.4 Motion Actuation | N/A | No se usa movimiento del dispositivo. |
| 3.1.1 Language of Page | C | `<html lang="es">` en `index.html`. |
| 3.2.1 On Focus | C | Ningún control cambia de contexto solo al recibir foco. |
| 3.2.2 On Input | C | Los selects actualizan datos en la misma página; no hay envío o navegación automática. |
| 3.2.6 Consistent Help | N/A | No hay mecanismo de ayuda (contacto, chat, FAQ) en la interfaz. |
| 3.3.1 Error Identification | P | Errores de API con `role="alert"`; no se provocaron todos los errores de campo posibles. |
| 3.3.2 Labels or Instructions | C | Campos etiquetados; 0 controles sin nombre en 60 comprobaciones. |
| 3.3.7 Redundant Entry | P | Los formularios de edición precargan datos; no se auditaron todos los flujos multipaso. |
| 4.1.2 Name, Role, Value | C | Controles nativos y atributos `aria-expanded`/`aria-pressed`; nombres accesibles verificados. |

### 7.2 Nivel AA

| Criterio | Resultado | Justificación / evidencia |
|---|---|---|
| 1.2.4 Captions (Live) | N/A | No hay audio/video en vivo. |
| 1.2.5 Audio Description (Prerecorded) | N/A | No hay video pregrabado. |
| 1.3.4 Orientation | C | No hay bloqueo de orientación; el layout responde a ancho. |
| 1.3.5 Identify Input Purpose | P | Login con `autocomplete="username"` y `current-password`; los formularios administrativos de identidad no se auditaron campo por campo. |
| 1.4.3 Contrast (Minimum) | C | 16/16 pares de texto ≥ 4.5:1 (mínimo 4.92:1); 2/2 pares no textuales ≥ 3:1. |
| 1.4.4 Resize Text | P | Tipografía en `rem` y reflow a 320 px; no se ejecutó zoom de solo texto al 200%. |
| 1.4.5 Images of Text | C | No hay imágenes de texto; el logo es una imagen con alternativa textual. |
| 1.4.10 Reflow | C | 60/60 comprobaciones sin scroll horizontal a 320×640 y 390×844. |
| 1.4.11 Non-text Contrast | C | Borde de control 3.97:1; foco azul 7.94:1 sobre fondo y 9.51:1 sobre blanco. |
| 1.4.12 Text Spacing | C | 60/60 con espaciado WCAG inyectado sin desbordamiento. |
| 1.4.13 Content on Hover or Focus | P | El menú de perfil se cierra con `focusout`/`Escape`; no hay tooltips personalizados, pero no se auditaron todos los estados hover. |
| 2.4.5 Multiple Ways | C | Navegación lateral, enlaces directos y rutas accesibles por URL. |
| 2.4.6 Headings and Labels | P | Encabezados y etiquetas describen el contenido; 23 de los 28 componentes de página con encabezado usan `h2` y no incluyen `h1`, una mejora de jerarquía. |
| 2.4.7 Focus Visible | C | `:focus-visible` global y foco visible probado en login, shell y móvil. |
| 2.4.11 Focus Not Obscured (Minimum) | NV | No se recorrió la totalidad del foco con cabecera/sidebar fijos; no se observó ocultamiento en las pruebas puntuales. |
| 2.5.7 Dragging Movements | N/A | No hay acciones de arrastre. |
| 2.5.8 Target Size (Minimum) | C | 0 objetivos < 24×24 px en 60 comprobaciones (excluidos enlaces en línea y campos dentro de `label`). |
| 3.1.2 Language of Parts | N/A | La interfaz está en español; siglas y nombres propios no constituyen pasajes en otro idioma. |
| 3.2.3 Consistent Navigation | C | La navegación lateral y el orden de módulos son consistentes. |
| 3.2.4 Consistent Identification | C | Misma función y mismo nombre/icono en las pantallas revisadas. |
| 3.3.3 Error Suggestion | P | Los errores de API sugieren reintentar o revisar permisos; no todos los errores de validación ofrecen una corrección concreta. |
| 3.3.4 Error Prevention (Legal, Financial, Data) | NV | Hay operaciones de informe/evidencia potencialmente irreversibles; no se encontró `confirm()` y no se demostró que el flujo cumpla las tres alternativas (reversible, verificado, confirmado). |
| 3.3.8 Accessible Authentication (Minimum) | C | `autocomplete`, pegado de contraseña, botón mostrar/ocultar y sin prueba cognitiva. |
| 4.1.3 Status Messages | C | `role="status"`, `role="alert"` y `aria-busy` en regiones de carga, vacío y error. |

### 7.3 Balance

| Resultado | Criterios | Proporción |
|---|---:|---:|
| Cumple | 30 | 54.5% |
| Cumple parcial | 9 | 16.4% |
| No verificado | 2 | 3.6% |
| No aplicable | 14 | 25.5% |
| **Total A/AA** | **55** | **100%** |

**No se declara conformidad global.** Los 9 parciales y los 2 no verificados
requieren revisión manual adicional; los N/A se justifican por ausencia de
contenido multimedia, gestos, audio o mecanismos de ayuda.

---

## 8. Contraste y estilos

Método: luminancia relativa WCAG 2.x; umbral 4.5:1 para texto normal, 3:1 para
texto grande y componentes no textuales.

| Primer plano / fondo | Ratio | Uso | Umbral | Resultado |
|---|---:|---|---:|---|
| `#172033` / `#ffffff` | 16.27:1 | Texto principal | 4.5 | Cumple |
| `#172033` / `#eaeaf1` | 13.59:1 | Texto principal sobre fondo | 4.5 | Cumple |
| `#526173` / `#ffffff` | 6.33:1 | Texto secundario | 4.5 | Cumple |
| `#526173` / `#eaeaf1` | 5.29:1 | Texto secundario sobre fondo | 4.5 | Cumple |
| `#475569` / `#ffffff` | 7.58:1 | Párrafos internos | 4.5 | Cumple |
| `#475569` / `#eaeaf1` | 6.33:1 | Párrafos/breadcrumb | 4.5 | Cumple |
| `#084878` / `#ffffff` | 9.51:1 | Encabezados y enlaces | 4.5 | Cumple |
| `#084878` / `#eaeaf1` | 7.94:1 | Texto azul sobre fondo | 4.5 | Cumple |
| `#ffffff` / `#084878` | 9.51:1 | Texto sobre botón/rail | 4.5 | Cumple |
| `#b7353e` / `#ffffff` | 5.85:1 | Acento rojo | 4.5 | Cumple |
| `#ffffff` / `#b7353e` | 5.85:1 | Texto sobre rojo | 4.5 | Cumple |
| `#084878` / `#eaf2fa` | 8.41:1 | Encabezado de tabla | 4.5 | Cumple |
| `#166534` / `#f0fdf4` | 6.81:1 | Éxito suave | 4.5 | Cumple |
| `#854d0e` / `#fffbeb` | 6.61:1 | Advertencia suave | 4.5 | Cumple |
| `#b91c1c` / `#fff4f4` | 6.01:1 | Peligro suave | 4.5 | Cumple |
| `#087e78` / `#ffffff` | 4.92:1 | Acento teal | 4.5 | Cumple |
| `#64748b` / `#eaeaf1` | 3.97:1 | Borde de control | 3.0 | Cumple (no textual) |
| `#64748b` / `#ffffff` | 4.76:1 | Borde/texto secundario | 4.5 / 3.0 | Cumple |

**Hallazgos de contraste:** no se encontró ningún texto normal por debajo de
4.5:1 en los 16 pares de texto medidos. Los tokens `#ef392e`, `#377cf5`, `#2ca653` y
`#f4b12d` no se usan como texto corrido; se reservan para indicadores. No fue
necesario cambiar colores de marca: se mantuvo la identidad y se documentó el
uso correcto. El borde `#64748b` sobre fondo cumple el umbral no textual de 3:1.

---

## 9. Rendimiento y métricas de laboratorio

### 9.1 Build de producción

| Artefacto | Bruto | Transferencia estimada |
|---|---:|---:|
| Inicial total | 396.52 kB | 103.58 kB |
| `main` | 132.21 kB | 33.89 kB |
| `styles` | 51.27 kB | 7.84 kB |
| `access-routes` (lazy) | 123.68 kB | 21.10 kB |
| `processes-routes` (lazy) | 53.24 kB | 10.28 kB |
| `evidence-routes` (lazy) | 48.06 kB | 10.48 kB |

### 9.2 Navegación, LCP y CLS

Datos: [`tests/acceptance/results/accessibility-lab-metrics.json`](tests/acceptance/results/accessibility-lab-metrics.json).
Servidor estático `14207`, backend `18086`, Edge 159, viewport 1280×720,
`Cache-Control: no-store`; una pasada por ruta.

| Métrica | Login | 29 rutas autenticadas |
|---|---:|---:|
| Listo (heading visible) | 484 ms | 396–577 ms (mediana 517 ms) |
| FCP | 112 ms | 84–108 ms (mediana 92 ms) |
| LCP | 112 ms | 136–244 ms (mediana 160 ms) |
| CLS | 0.0006 | 0.0191–0.116 (mediana 0.0326) |
| Transferencia | 711.2 kB | 613.8–735.6 kB |

**Umbral CLS:** 28/30 rutas ≤ 0.1 (login + 27/29 autenticadas). Dos rutas
superan levemente 0.1:

| Ruta | CLS | Causa observada |
|---|---:|---|
| `/careers` | 0.116 | El panel de gestión y el pie se desplazan cuando terminan de cargar los datos y cambia el ancho del perfil por el intercambio de fuente. |
| `/access/users` | 0.1102 | El panel de creación y el total de usuarios se desplazan al completarse la carga. |

No son fallos de accesibilidad WCAG, pero sí una observación de rendimiento.
Recomendación: reservar altura para los paneles asíncronos (skeleton con
`min-height`) y evaluar `font-display: optional` o precarga de la fuente
Poppins. No se aplicó en esta auditoría para no alterar la identidad visual sin
medición de campo.

### 9.3 Límite de los datos

- **No hay datos de campo** de usuarios, dispositivos, redes ni lectores de
  pantalla. Las cifras anteriores son de laboratorio y no representan a la
  población estudiantil o administrativa.
- No se ejecutó Lighthouse ni WebPageTest; FCP/LCP/CLS se obtuvieron con
  PerformanceObserver y Navigation Timing en Playwright.
- La transferencia incluye recursos de la ruta y respuestas de API; no es un
  porcentaje de ahorro ni una medida de facturación.

---

## 10. Pruebas, comandos, pendientes y conclusión

### 10.1 Comandos y resultados

Comandos de Angular ejecutados desde `frontend/`; los scripts de medición se
ejecutaron desde la raíz del repositorio:

| Comando | Resultado |
|---|---|
| `npm run build` | PASS; 396.52 kB / 103.58 kB iniciales |
| `npm run lint` | PASS, sin errores; cubre TS, HTML externo e inline (Anexo E) |
| `npm test -- --watch=false` | PASS; 45 archivos, 204 pruebas |
| `npm run test:accessibility` | PASS; 31/31 en 54.1 s |
| Script local de Playwright (PerformanceObserver + Navigation Timing) | 29 rutas + login; JSON generado |
| Script local de títulos (Playwright) | 29/29 autenticadas + login = 30/30 |
| Script local responsive (Playwright) | 60/60 comprobaciones sin incidencias |
| Cálculo de contraste (Node) | 18/18 pares conformes; 16/16 de texto ≥ 4.5:1 |

La suite E2E crea una evidencia sintética real por API antes de recorrer las
pantallas de evidencia. La medición de laboratorio usó la versión
`d4c6c5ad-de23-4ce8-b748-96e2dcec7510`, sobre el proceso
`d6000000-0000-0000-0000-000000000003`. Los identificadores cambian en cada
ejecución; no son datos de producción.

### 10.2 Suite Playwright

[`tests/e2e/accessibility-complete-workflows.spec.ts`](tests/e2e/accessibility-complete-workflows.spec.ts):

- 29 pruebas parametrizadas, una por pantalla autenticada.
- 1 prueba de login inválido con dos alertas.
- 1 prueba móvil 390×844: foco inicial, trampa `Tab`/`Shift+Tab`, `Escape`,
  restauración del foco, `inert`, `aria-expanded`, cierre y ausencia de overflow.
- Cada prueba verifica skip link, foco de usuario/contraseña, botón mostrar
  contraseña, botón Ingresar, `main`, navegación principal, nombres accesibles,
  `scope` de tablas, foco dentro de `main` y texto del pie.

La suite corre en Edge con `workers: 1`, timeout de 60 s, contra
`http://127.0.0.1:14206` y backend real. No usa `page.route` ni respuestas mock.

### 10.3 Pruebas no ejecutadas y pendientes

| Pendiente | Motivo | Estado |
|---|---|---|
| `npm run test:complete-workflows` | Requiere PostgreSQL, fixture `complete-workflow-performance-test,complete-workflow-acceptance-test` y backend 18087; no hay `psql` ni servicio disponible. | **Bloqueado** |
| k6 | Requiere PostgreSQL y el backend de rendimiento; no se instaló ni se ejecutó. | **Bloqueado** |
| Lector de pantalla (NVDA/JAWS/VoiceOver) | No disponible en el entorno de laboratorio. | **Pendiente** |
| Firefox | La suite solo se ejecutó en Edge; no se probó paridad de motor. | **Pendiente** |
| Zoom de solo texto 200% | No se ejecutó; sí se probó reflow a 320 px y espaciado de texto. | **Pendiente** |
| Aviso de expiración de sesión | Timeout de inactividad de 30 min sin aviso previo ni extensión visible; revisar 2.2.1 y el manejo de 401. | **Pendiente** |
| Datos de campo | No hay usuarios/dispositivos/red reales; solo datos sintéticos. | **No disponible** |
| CLS de `/careers` y `/access/users` | 0.1102 y 0.116; requiere reserva de altura o precarga de fuentes. | **Abierto** |
| Jerarquía `h1` | 23 de los 28 componentes de página con encabezado usan `h2` y no incluyen `h1`; no es fallo A/AA, pero es una mejora. | **Abierto** |
| `npm audit` | Revisión previa reportó 72 vulnerabilidades (5 críticas) en dependencias de desarrollo; no afectan la UI desplegada, pero requieren revisión de cadena de suministro. | **Informativo** |

No se inventaron resultados de complete-workflows ni de k6. Si se habilita
PostgreSQL, ejecutar las suites en una base desechable y registrar versión,
variables, casos omitidos y resultados.

### 10.4 Conclusión

El frontend queda **auditado y corregido** en los siguientes frentes:
navegación móvil, roles y títulos, estados de carga/error/vacío, semántica de
tablas, foco visible, mensajes de estado y responsive. Las 30 rutas se
recorrieron con backend real y datos sintéticos; 31/31 pruebas E2E, 204/204
unitarias y 60/60 comprobaciones responsive pasan.

No se declara conformidad WCAG 2.2 A/AA global por los 9 criterios parciales,
2 no verificados, la ausencia de lector de pantalla/Firefox y la falta de datos
de campo. Tampoco se declara cumplimiento de rendimiento de campo: solo se
aportan métricas de laboratorio.

### 10.5 Mensaje de commit sugerido

```text
fix(frontend): complete accessibility states, roles and audit evidence

- add role-aware routes and document titles for the 30 screens
- complete loading/error/empty states and ARIA status messages
- fix mobile focus trap, Escape handling and login layout shift
- align evidence routes with API permissions and real audit data
- extend Playwright accessibility suite to all routes and mobile
- reconstruct design.md and frontend-audit.md with lab evidence

Tests: npm run build; npm run lint; npm test -- --watch=false;
npm run test:accessibility (31/31)
```

---

## Anexo A. Evidencia rápida por archivo

| Tema | Archivo / línea |
|---|---|
| Guard de roles | `frontend/src/app/features/access/access.guard.ts` 22–36 |
| Rutas con roles | `frontend/src/app/app.routes.ts` 8–17; `features/**/*.routes.ts` |
| Navegación y roles | `frontend/src/app/core/layout/app-layout.navigation.ts` 47–160 |
| Shell y foco móvil | `frontend/src/app/core/layout/app-layout.component.ts` 28–185 |
| Marcado del shell | `frontend/src/app/core/layout/app-layout.component.html` 1–126 |
| Estilos del shell | `frontend/src/app/core/layout/app-layout.component.scss` 192–225 |
| Foco global | `frontend/src/styles.scss` 36–64, 535–541 |
| Contraste de párrafos | `frontend/src/styles.scss` 93–96 |
| Tokens de marca | `frontend/src/tailwind.css` 8–26 |
| Estados de modelos | `frontend/src/app/features/models/pages/*.page.ts` |
| Estados de procesos | `frontend/src/app/features/processes/pages/*.page.ts` |
| Estados de evidencias | `frontend/src/app/features/evidence/pages/*.page.ts` |
| Estados de evaluaciones | `frontend/src/app/features/evaluations/pages/*.page.ts` |
| Suite E2E | `tests/e2e/accessibility-complete-workflows.spec.ts` 49–176 |
| Métricas | `tests/acceptance/results/accessibility-lab-metrics.json` |

## Anexo B. Reproducibilidad mínima

```powershell
# Backend (desde backend/)
$env:SEC_SQLITE_PATH = Join-Path $env:TEMP 'sigeac-accessibility-audit.sqlite'
$env:SEC_TEST_FILE_ROOT = Join-Path $env:TEMP 'sigeac-accessibility-files'
$env:SEC_CORS_ALLOWED_ORIGINS = 'http://127.0.0.1:14206'
.\mvnw.cmd -q spring-boot:run `
  '-Dspring-boot.run.profiles=sqlite-test,d6-mvp-test,d9-archive-test' `
  '-Dspring-boot.run.useTestClasspath' `
  "-Dspring-boot.run.additional-classpath-elements=$((Get-Location).Path)\target\test-classes" `
  '-Dspring-boot.run.jvmArguments=-Dserver.port=18086'

# Frontend (desde frontend/)
npm.cmd start -- --host 127.0.0.1 --port 14206 --proxy-config proxy.d6.conf.json

# Verificación
npm.cmd run build
npm.cmd run lint
npm.cmd test -- --watch=false
npm.cmd run test:accessibility
```

El build estático para métricas se sirve desde
`frontend/dist/sec-unl-web/browser` en el puerto 14207; el detalle del script de
medición se conserva en la evidencia de laboratorio, no como código de
producción.

## Anexo C. Revalidación de H16

Revisión del 2026-12-15 sobre `main` (`3c2f5b69`). H16 corresponde a la
auditoría estática del 2026-12-08 sobre `8431b2ae` y cambios locales. Esta
revalidación compara las versiones registradas en Git con el merge `5f993a49`
y la rama actual.

- **Vistas internas.** En `8431b2ae`, el [parcial compartido](frontend/src/app/shared/styles/_internal-pages.scss)
  aplicaba fondo y borde propios a cada sección, artículo, formulario y bloque
  desplegable del cuerpo. También anteponía el mismo icono a todos los `h3`.
  En `5f993a49` el parcial ya reservaba las tarjetas blancas para encabezado y
  cuerpo, quitaba el icono genérico y usaba separación, divisores y títulos para
  agrupar las secciones. Se mantienen los bordes de grupos de campos, tablas y
  bloques desplegables, además del tratamiento específico de las alertas.
  `main` conserva ese parcial. En planificación, estos recursos distinguen
  equipos, asignaciones y actividades. En evidencias, el borde encuadra la tabla
  desplazable y su encabezado distingue los datos de las acciones de cada fila.
- **Inicio de sesión.** [La plantilla](frontend/src/app/features/access/pages/login.page.ts)
  y [sus estilos](frontend/src/app/features/access/pages/login.page.scss) conservan
  el fondo institucional del merge. El halo, los círculos, los puntos y los arcos
  están detrás de la tarjeta, fuera del árbol de accesibilidad y sin capturar el
  puntero. A 480 px o menos se ocultan círculos y puntos. La tarjeta concentra la
  tarea y las etiquetas identifican los campos. Los iconos de usuario y candado
  refuerzan esas etiquetas. El botón para mostrar u ocultar la contraseña tiene
  nombre y estado accesibles propios.

**Decisión provisional.** Conservar la presentación actual. La inspección
muestra una función de agrupación para las superficies que permanecen y una
función de identidad para la decoración del login. La revisión técnica respalda
conservar el diseño aprobado mientras se recoge evidencia sobre qué señales
ayudan a completar las tareas. H16 sigue pendiente de observación con usuarios.

### Regresión visual del merge a `main`

Ambas revisiones compilaron en modo desarrollo. Se compararon diez pares de
capturas en Edge 159 a 1440 × 900 y 390 × 844, con respuestas HTTP sintéticas
y fuentes de respaldo para mantener la ejecución aislada.

| Escenario | Resultado |
|---|---|
| Login inicial y validación de campos vacíos | Cuatro pares idénticos píxel a píxel. Se comprobó el cambio de visibilidad de la contraseña y el acceso al proceso de prueba. |
| Planificación, asignaciones y vencimiento | Cuatro pares con las mismas dimensiones y tres con diferencias de píxeles. La inspección de los estados visibles y de los estilos calculados confirmó la jerarquía por títulos y divisores, con el campo de vencimiento visible al desplazar el contenido. |
| Listado de evidencias | Dos pares idénticos píxel a píxel. En móvil se comprobó que el desplazamiento horizontal permite llegar al enlace «Cobertura» de la fila. |

El escenario sintético de planificación registró `NG0103` de Angular en ambas
revisiones. Sus capturas y comprobaciones de estilo aportan evidencia visual;
la ejecución con backend y la validación funcional de escrituras quedan fuera
de este recorrido. El registro `resultados.json` acompaña a las capturas.

### Sesión moderada pendiente

Usar cuentas y datos de prueba con personas que desempeñen los perfiles de la
tabla. Incluir escritorio y móvil, y formular las metas sin nombrar las señales
visuales que se quieren evaluar.

| Perfil | Tarea | Observar |
|---|---|---|
| Usuario que inicia sesión | Entrar con una cuenta de prueba y recuperarse de un intento con campos vacíos | Primer foco o toque, tiempo para encontrar «Ingresar», recuperación y si algún elemento del fondo se confunde con un control |
| Coordinador | En un proceso activo, encontrar dónde asignar una responsabilidad y dónde fijar el vencimiento de una actividad | Primera sección elegida, retrocesos y señales que permitieron distinguir ambos grupos |
| Responsable de evidencias | Seleccionar un proceso, localizar una evidencia y abrir su cobertura | Identificación de la fila y de su acción, errores de selección y uso del desplazamiento en móvil |

Registrar finalización al primer intento, tiempo, errores y ayudas por tarea,
perfil y dispositivo. Preguntar después qué ayudó a encontrar cada acción y qué
parecía interactivo. Si se repite una dificultad atribuible a una señal visual,
comparar la versión actual con un ajuste puntual en un prototipo, manteniendo
datos, textos, acciones e identidad. Usar tareas equivalentes y alternar el
orden de las versiones. Adoptar el ajuste si reduce la dificultad observada sin
introducir errores o pérdida de orientación en las demás tareas. Registrar la
decisión y las capturas de regresión en ambas anchuras. La evidencia de
laboratorio de este informe no incluye estas observaciones con usuarios.

## Anexo D. Revalidación de H15

Revisión de `main` (`3c2f5b69`) frente a la base estática `8431b2ae` y al
merge `5f993a49`. Los archivos de sesión del frontend, los interceptores HTTP,
la declaración de fuentes y la plantilla del gateway son iguales entre las
tres revisiones. Después del merge se añadieron guardas de rol y se actualizó
el estado de carga del editor de evidencias. El hallazgo se trata como una
investigación de comportamiento y configuración, sin severidad asignada ni
vulnerabilidad confirmada.

### Expiración y recuperación

- El login devuelve `expiresAt` y un token CSRF. `AccessSessionService` guarda
  el token CSRF en `sessionStorage` de la pestaña y carga `/me`. La identidad
  queda en memoria. `expiresAt` se declara en el tipo de respuesta, pero el
  servicio no lo conserva ni programa un aviso. El token opaco de sesión
  viaja en la cookie `SEC_SESSION`, inaccesible desde JavaScript por `HttpOnly`.
  [Servicio de sesión](frontend/src/app/features/access/data-access/access-session.service.ts)
  · [Controlador de sesión](backend/src/main/java/ec/edu/unl/sec/identityaccess/api/SessionController.java)
  · [Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)
- El backend usa `PT30M` por defecto. Al autenticar una cookie vigente,
  desplaza el vencimiento persistido al momento de esa petición más el
  plazo de inactividad. La cookie recibe un `Max-Age` de 30 minutos al entrar y
  el filtro de autenticación no la vuelve a emitir. El navegador puede perder
  la cookie al alcanzar el plazo inicial aunque haya habido actividad y el
  registro del servidor siga vigente. `expiresAt` del login informa el plazo
  inicial, que puede diferir del vencimiento posterior de ese registro.
  [Configuración](backend/src/main/resources/application.yml)
  · [Validación de sesión](backend/src/main/java/ec/edu/unl/sec/identityaccess/application/SessionService.java)
  · [Filtro de autenticación](backend/src/main/java/ec/edu/unl/sec/identityaccess/infrastructure/SessionAuthenticationFilter.java)
- Angular no tiene un interceptor central de `401`. Si la guarda llega a
  consultar `/me` y falla, redirige al login con `returnUrl`. Si ya tiene una
  identidad en memoria, la guarda puede seguir usando esos datos. Las páginas
  tratan sus propios errores. En el editor de evidencias, el fallo de guardado
  muestra un mensaje genérico y el formulario vive en el componente. Al volver
  a entrar se puede recuperar la URL y abrir el último borrador persistido;
  los cambios sin guardar dependen de que el editor siga montado.
  [Guardas](frontend/src/app/features/access/access.guard.ts)
  · [Editor](frontend/src/app/features/evidence/pages/evidence-editor.page.ts)

### Fuentes y configuración del borde HTTP

- El HTML solicita la hoja de Google Fonts a `fonts.googleapis.com` y abre
  conexiones anticipadas a ese origen y a `fonts.gstatic.com`, que entrega
  las fuentes. Las familias declaradas son Comfortaa, Inter y Poppins. El
  servicio remoto entrega variantes según el navegador y permite conservar la
  tipografía aprobada con poca gestión local, a cambio de dependencia de red
  y de enviar al proveedor los metadatos de la solicitud. Si el recurso falla,
  entran las fuentes de respaldo y pueden cambiar anchos y saltos de línea.
  Alojar los mismos archivos y pesos bajo el origen de la aplicación evita
  ese contacto y permite controlar caché y disponibilidad. Requiere mantener
  licencias, cobertura de caracteres y variantes, y comprobar equivalencia
  visual y peso de descarga antes de cambiar el mecanismo.
  [HTML inicial](frontend/src/index.html)
  · [Entrega de Google Fonts](https://developers.google.com/fonts/docs/technical_considerations)
- La plantilla Nginx distingue el bloque HTTP que exige TLS y el bloque HTTPS
  que reenvía `/api/v1/` con verificación del certificado del backend. La ruta
  general devuelve `404`, por lo que los encabezados del API o de ese gateway
  no describen por sí solos los del HTML que sirve el frontend. Para verificar
  CSP, Permissions Policy y política de referencias del frontend se necesita
  inspeccionar la respuesta del documento en su origen efectivo.
  [Plantilla Nginx](infrastructure/gateway/nginx.conf)
  · [Permissions Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Permissions_Policy)

### Comprobación del 2026-12-15 en loopback

Se ejecutó la compilación de desarrollo de `main` en Edge con un perfil nuevo,
backend en `sqlite-test,d6-mvp-test` y una copia de Nginx 1.28.0 que pasó
`nginx -t`. La copia cambió puertos, rutas y certificados para el laboratorio.
Un servidor estático local independiente sirvió Angular y reenvió `/api/v1/`
al gateway. Se usaron certificados desechables, base SQLite sintética y
`PT15S` para acelerar la prueba. No se consultó un despliegue institucional.

| Comprobación | Observación |
|---|---|
| Plazo de sesión | El login devolvió `201`, `expiresAt` y `SEC_SESSION` con `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=15` y sin atributo `Domain`. Una consulta autenticada devolvió `200` sin un nuevo `Set-Cookie`. Reenviando la cookie sintética con el cliente HTTP del laboratorio, `/me` aún devolvió `200` después del `expiresAt` inicial. Tras un intervalo completo sin actividad devolvió `401 AUTHENTICATION_REQUIRED`. Edge retiró la cookie al vencer su plazo. |
| Reautenticación y borrador | Con el editor abierto, el guardado tras vencer la cookie devolvió `401` aunque la pestaña aún adjuntaba el token CSRF. El texto escrito seguía visible y el aviso pedía revisar datos y permisos. Al recargar, la guarda envió al login con `returnUrl`, incluidos los parámetros. La reautenticación volvió a la pantalla con los campos vacíos. Volver a introducir los datos y guardar dio `201`, y el borrador persistido se pudo reabrir. |
| Controles del API | Una escritura de prueba con sesión vigente y sin token CSRF obtuvo `403 CSRF_TOKEN_INVALID`. El preflight del origen local permitido obtuvo `200` con origen explícito y credenciales habilitadas. Un origen fuera de la lista obtuvo `403 CORS_DENIED`. La comprobación directa de `/users` con el rol Responsable agotó el tiempo al esperar la única conexión del perfil SQLite. Ese intento no permitió concluir el resultado del permiso de ese endpoint. |
| Respuesta del gateway | HTTP devolvió `426` con `Upgrade: TLS/1.2`. En HTTPS, `/me` sin sesión devolvió `401`, con `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` e identificador de correlación. La respuesta incluyó valores duplicados de HSTS, `Cache-Control: no-store` y `X-Content-Type-Options: nosniff` al atravesar ambas capas. El gateway dio `404` al solicitar la ruta HTML directamente. |
| Documento y permisos de Edge | El HTML del servidor estático del laboratorio llegó sin CSP ni `Permissions-Policy` ni `Referrer-Policy` explícitas. La política del documento permitía cámara, micrófono y geolocalización. El estado del navegador para las tres era `prompt` y la aplicación no solicitó esos permisos durante el recorrido. Estos resultados corresponden al servidor estático local. |
| Red de terceros | En el recorrido se observaron tres solicitudes de hoja de estilos a `fonts.googleapis.com` y doce de fuentes a `fonts.gstatic.com`, todas `200`. En esas solicitudes se observó `Referer` y no se observaron cabeceras `Cookie`, `Authorization` ni `X-CSRF-TOKEN`. |

El registro `resultados-h15.json` contiene estados, atributos de cookie y
encabezados seleccionados, sin valores de cookies, tokens ni formularios.
La diferencia entre el plazo del navegador y el del servidor, el aviso
genérico y la pérdida del formulario sin guardar quedan documentados como
comportamiento reproducido. Para una corrección posterior hay que acordar el
plazo efectivo de sesión y cómo ofrecer reautenticación sin destruir el
editor. Una nueva solicitud de guardado debe quedar bajo control del usuario.
La configuración efectiva del origen institucional del frontend, sus
certificados y sus políticas de navegador requieren observación autorizada
en ese entorno.

## Anexo E. Revalidación de H19 — cobertura del lint

**Nota de trazabilidad.** El registro literal `H19` no está presente en este
archivo ni en el historial local disponible: `git log --all -S"H19"` no
devuelve commits y la búsqueda en el árbol solo encuentra coincidencias
accidentales en `package-lock.json`. Se conserva la etiqueta del encargo y se
documenta el hallazgo verificable: el lint no cubría el HTML externo ni los
templates inline. La revisión se hizo sobre `ad687affc2255a2eb3ee156cbc41f1bb0f4da58b`
(2026-12-15), comparando `8431b2ae` (2026-12-08) y el merge `5f993a49`.

### Estado antes de la corrección

- `frontend/package.json` declaraba `"lint": "eslint \"src/**/*.ts\""`.
- `frontend/eslint.config.js` contenía un bloque `files: ['**/*.html']` con
  reglas de accesibilidad, pero el script nunca incluía archivos `.html`.
- No existía un `processor` que extrajera los templates inline de los
  componentes `.ts`.
- `8431b2ae`, `5f993a49` y `ad687aff` conservan el mismo script y la misma
  configuración. El merge no corrigió el hallazgo: **H19 seguía vigente en su
  totalidad** antes de esta corrección.
- Inventario del código: 9 archivos `.html` externos, 8 componentes con
  `templateUrl` y 34 archivos `.ts` con template inline.

### Corrección aplicada

- El comando oficial es ahora
  `npm run lint` → `eslint "src/**/*.ts" "src/**/*.html"`.
- `eslint.config.js` aplica
  `angularTemplate.processors['extract-inline-html']` al bloque `.ts`; los
  bloques virtuales `.html` reciben las reglas de `@angular-eslint/template`.
- No se añadieron dependencias: se usan ESLint 10.13.0 y
  `@angular-eslint/*` 22.6.0 ya instalados.
- No se cambió ningún componente ni estilo; la apariencia visual queda intacta.

### Evidencia de ejecución

Entorno: Windows 11 10.0.26300, Node v24.18.0, npm 11.18.0, ESLint 10.13.0,
`@angular-eslint/eslint-plugin-template` 22.6.0.

| Caso | Comando | Salida | Regla |
|---|---|---|---|
| TypeScript negativo | `npx.cmd eslint "src/lint-fixtures/bad.ts"` | `EXIT_TS=1` | `@typescript-eslint/no-unused-vars` |
| HTML externo negativo | `npx.cmd eslint "src/lint-fixtures/bad.html"` | `EXIT_HTML=1` | `@angular-eslint/template/alt-text` |
| Template inline negativo | `npx.cmd eslint "src/lint-fixtures/bad-inline.ts"` | `EXIT_INLINE=1` | `@angular-eslint/template/alt-text` (5:14) |
| Comando oficial con los 3 fixtures | `npm.cmd run lint` | `EXIT_WITH_FIXTURES=1`; 3 errores | Las tres reglas anteriores |
| Código válido, fixtures eliminados | `npm.cmd run lint` | `EXIT_VALID=0`; sin errores | — |

Los fixtures temporales se eliminaron; antes de documentar, `git status --short`
mostró únicamente `eslint.config.js` y `package.json` modificados,
`git diff --check` no reportó espacios problemáticos y `src/lint-fixtures` ya
no existe. El caso inline
demuestra que la extracción se ejecuta: el error se reportó en la línea 5 del
archivo `.ts`, no en un HTML separado.

### Evaluación de `frontend-ci.yml`

`.github/workflows/frontend-ci.yml` se activa solo con `workflow_dispatch`; no
tiene disparadores `pull_request`, ramas objetivo ni filtros `paths` o
`paths-ignore`. Esto coincide con la constitución vigente, que exige activación
manual de GitHub Actions y prohíbe despliegues automáticos
(`.specify/memory/constitution.md`, líneas 87–88). El paso `Lint` ejecuta
`npm run lint`, por lo que recoge automáticamente la cobertura ampliada. No se
modificó el workflow: no hay discrepancia verificable con la política.

**Resultado:** H19 queda **corregido** en la cobertura del lint. La validación
se ejecutó contra el árbol de trabajo sobre `ad687aff`; los cambios de esta
corrección no se han confirmado en un commit nuevo.

## Anexo F. Revalidación de H10 — entradas manuales en editores

**Nota de trazabilidad.** `frontend-audit.md` no contiene el literal `H10` ni
lo define como hallazgo de este documento. La única coincidencia local del
literal está en un informe backend del 2026-11-06 sobre la rectificación y
`If-Match`, ajena a este encargo. Se conserva la etiqueta del encargo y se
revalida el problema verificable: UUID, JSON, códigos internos y listas
separadas por comas escritos a mano en los editores de modelos, del ciclo del
informe y de asignaciones.

La revisión se hizo el 2026-12-15 sobre la rama `Flores_Emilio`, HEAD
`e613bc1e3335a2289de35ab0c6630b79d39f6333`, con `main` integrado, sin Docker,
sin cambios de contratos backend y sin dependencias nuevas. Los cambios de
este anexo quedaron en el árbol de trabajo sobre ese HEAD.

### Inventario revalidado

| Archivo | Entrada manual encontrada | Sustitución aplicada |
|---|---|---|
| `frontend/src/app/features/models/pages/model-editor.page.ts` | Dos textareas de JSON crudo (`nodesJson`, `configurationJson`) para nodos y configuración completa. | Editores de jerarquía, escalas, opciones, reglas, variables, umbrales, definiciones, fuentes y referencias. El DTO se construye al enviar. |
| `frontend/src/app/features/reports/pages/report-workflow.page.ts` | UUID de regla de agregación, revisión de consolidación, UUID de participantes separados por coma, UUID de versión de corrección, UUID de asignación de autoridad y códigos `APPROVED`/`RETURNED` visibles. | Selector de reglas `VALIDATED` del modelo, selección múltiple de asignaciones, selector de corrección filtrado por fecha, selector de asignación propia y etiquetas legibles. La revisión de consolidación queda como control avanzado colapsable. |
| `frontend/src/app/features/processes/ui/process-assignment-form.component.ts` | No se encontraron UUID, JSON ni listas manuales: indicador, persona y función ya usan selectores legibles. | Sin cambios funcionales. Se añadió cobertura automatizada del DTO y de las validaciones. |
| `frontend/src/app/shared/labels/person-picker.component.ts` | Referencia manual de persona cuando el directorio no está disponible. | Se conserva como modo avanzado colapsable, documentado y condicionado a la ausencia del directorio. |

### Cambios por archivo

- `model-editor.page.ts`: los nodos se editan por nivel (criterio, subcriterio e
  indicador) y las referencias entre nodos, escalas, reglas y fuentes se
  resuelven con los identificadores generados por el propio editor. Las reglas
  cualitativas manuales exigen escala y descartan fórmula, estrategia,
  variables y umbrales; las referencias verificadas exigen emisor, edición,
  disposición, SHA-256 de 64 caracteres, persona y fecha. Se añadió la carga de
  borradores existentes del modelo y el guardado con `replaceConfigured`
  usando la revisión hidratada. Los estados de consulta, vacío y error de la
  lista de borradores no bloquean la creación de uno nuevo.
- `model-api.service.ts`: se añadió la consulta
  `GET /model-versions/{id}/configured` ya existente en el backend, sin cambiar
  contratos ni métodos previos.
- `report-workflow.page.ts`: la regla de agregación se puebla solo con reglas
  `VALIDATED` de la versión de modelo del proceso; si no hay reglas o falla la
  consulta, la consolidación sigue disponible sin regla. Los participantes se
  seleccionan entre las asignaciones propias compatibles con la carrera y el
  proceso; la corrección se elige entre las versiones emitidas no anteriores a
  la observación; la autoridad se elige entre las asignaciones propias. La
  revisión esperada de la cadena se conserva en un bloque avanzado porque la
  API exige la revisión de la última consolidación y no expone un `GET` de
  consolidaciones.
- `person-picker.component.ts`: el fallback solo aparece cuando el directorio
  no está disponible, permanece cerrado y explica que se trata de un
  identificador autorizado que la API validará. No se convierte en la vía
  ordinaria.
- Pruebas: se creó `model-editor.page.spec.ts` (creación, serialización exacta,
  hidratación y reemplazo, reglas de referencias y de reglas manuales), se creó
  `process-assignment-form.component.spec.ts` (selectores legibles, DTO exacto
  y validación local) y se amplió `report-workflow.page.spec.ts` (reglas
  validadas, error de catálogo sin bloqueo, participantes, corrección,
  autoridad y etiquetas). También se amplió `person-picker.component.spec.ts`
  para comprobar la documentación del modo avanzado.

### Entradas avanzadas conservadas y justificación

- **Revisión previa de la consolidación:** es un control numérico de
  concurrencia, no un UUID de negocio. El backend exige `If-Match` con la
  revisión de la última consolidación y no ofrece un endpoint para consultarla
  por proceso; se mantiene colapsado y con explicación.
- **Referencia de persona en `person-picker`:** solo se muestra si el
  directorio de usuarios no está disponible. Se documenta como UUID autorizado
  y la API sigue validando existencia, vigencia y permisos.
- **Identificadores internos generados:** los nodos, reglas, fuentes, escalas,
  opciones y referencias nuevos reciben UUID en el cliente porque el backend
  acepta identificadores nulos, pero el mismo payload necesita referencias
  coherentes entre sí (`source.indicatorNodeId`, `rule.scaleId`,
  `threshold.ratingOptionId`). El usuario no los escribe.
- **Fórmula, estrategia, método y política de datos faltantes:** son texto de
  dominio del modelo, no JSON libre; se conservan como campos guiados con
  validación y ayuda contextual.

### Evidencia de ejecución

| Comando (desde `frontend/`) | Resultado |
|---|---|
| `npm test` | **0** — 47 archivos de prueba, 216 pruebas aprobadas. Incluye los tres componentes y el selector de personas. |
| `npm run lint` | **0** — sin errores en TypeScript, HTML externo ni templates inline. |
| `npm run build` | **0** — compilación de producción completada; salida inicial 397.49 kB (103.71 kB estimados de transferencia), en `frontend/dist/sec-unl-web`. |

**Resultado:** H10 queda **corregido** en `model-editor`, `report-workflow` y
`process-assignment-form`. No quedan UUID, JSON crudo, códigos internos de
decisión ni listas por comas como entradas manuales en los flujos ordinarios.
Las excepciones avanzadas están justificadas, colapsadas y documentadas. Los
cambios permanecen en el árbol de trabajo sobre `e613bc1e`; no se creó un
commit nuevo para este anexo.

## Anexo G. Issue #12 / H04 — bloqueo de mutaciones duplicadas

Revisión y corrección sobre `main`, base
`0cbb4ecd8e5e32cf86ac8708b3e53a10b08950b0`, el 2026-12-15.
Los cambios de este anexo están sin commit. No se cerró ni modificó la issue.

### Alcance y criterio de aceptación

Dos activaciones rápidas de la misma mutación deben generar una única
solicitud mientras la primera está pendiente. Al terminar con éxito o error se
libera el bloqueo; un fallo conserva el formulario y permite reintentar.
Es una protección del cliente, no una garantía de idempotencia del servidor
entre pestañas o clientes distintos.

### Corrección y comprobación de alcance

- `document-review-inbox.page.ts`: reutiliza `deciding` como guardia al entrar
  en `record()`, deshabilita el envío y libera mediante `finalize`. Conserva
  justificación, selección, excepción y resultados por cobertura si falla.
- `model-editor.page.ts`: estados independientes para crear modelo y
  crear/reemplazar borrador; guardia para la decisión de aplicabilidad.
  Los botones correspondientes se deshabilitan durante el envío y los tres
  estados se liberan mediante `finalize`. No se modifican validaciones, DTO,
  revisión optimista ni configuración del modelo.
- `publication-panel.component.ts`: la publicación invocada desde el editor
  ya deshabilitaba su botón y usaba `finalize`; se completa con una guardia en
  el handler para impedir duplicación por invocaciones consecutivas.
- `process-create.page.ts`: estado `creating`, guardia en `create()`, botón
  deshabilitado y liberación con `finalize`; conserva campos y payload.
- Los formularios afectados exponen `aria-busy` y texto de envío en curso;
  se conserva la infraestructura existente de notificaciones. No hay cambios
  de CSS, dependencias, contratos, permisos ni despliegue.

Las pruebas usan `Subject` para mantener la respuesta pendiente y entregar
éxito/error de forma determinista, sin esperas temporales. Se amplían
`model-editor.page.spec.ts` y `document-review-inbox.page.spec.ts`, y se añaden
`process-create.page.spec.ts` y `publication-panel.component.spec.ts`.
La trazabilidad se incorpora a `docs/testing/traceability.md`.

### Validación y límites

- Pruebas unitarias afectadas: no pudieron arrancar, `ng: not found` (127).
- `npm run lint`: no pudo usar la configuración local; ejecutó ESLint global
  6.4.0 y terminó con salida 2. No se instalaron dependencias para resolverlo.
- Queda pendiente ejecutar las cuatro suites afectadas y el lint con las
  dependencias declaradas por el proyecto, y verificar doble clic/Enter con
  backend sintético y respuesta demorada. No se ejecutó build ni navegador.

**Estado:** corrección implementada con pruebas añadidas, validación dinámica
pendiente. No se reutilizan resultados PASS de anexos anteriores.

Revalidación estática adicional (2026-12-15): la corrección ya estaba presente
en el árbol de trabajo al iniciar esta revisión y se preservó. Los tres archivos
solicitados tienen guardia síncrona en el handler, botón de envío deshabilitado
y liberación con `finalize`; sus ramas de error no reinician el formulario.
Se refuerza la prueba de revisión documental para conservar resultados y notas
por cobertura, excepción y motivo, y verificar que el reintento envía el mismo
payload. No se ejecutaron pruebas, lint ni build en esta revisión; requieren
autorización explícita según las instrucciones del proyecto. Esta comprobación
no acredita doble escritura en servidor ni sustituye la validación dinámica.

Intento posterior con autorización explícita del usuario (2026-12-15): se
ejecutó `npm test -- --include=src/app/features/reviews/pages/document-review-inbox.page.spec.ts --include=src/app/features/models/pages/model-editor.page.spec.ts --include=src/app/features/processes/pages/process-create.page.spec.ts --include=src/app/features/models/ui/publication-panel.component.spec.ts`
desde `frontend`. El proceso terminó con código 127 (`sh: 1: ng: not found`),
antes de ejecutar cualquier prueba. No se instalaron dependencias ni se ejecutó
lint o build. La validación dinámica de H04 continúa pendiente.

Validación unitaria posterior autorizada (2026-12-15): Node `v24.17.0` y npm
`11.13.0`; instalación con `npm ci --cache /tmp/opencode/npm-cache`, salida 0,
sin cambios en `package.json` ni `package-lock.json`. Se repitió el comando de
las cuatro suites indicado arriba: **4 archivos PASS, 24 pruebas PASS**, salida
0, Vitest `5.0.5`. Este resultado sustituye el bloqueo de ejecución anterior
para las pruebas unitarias de H04, incluida la conservación del formulario y
el reintento con el mismo payload tras fallo de revisión documental.

La instalación informó 72 vulnerabilidades (3 bajas, 56 moderadas, 8 altas y
5 críticas) y advertencias de dependencias pares/obsoletas; no se ejecutó
`npm audit fix` ni se cambiaron versiones. No se ejecutó lint ni build de
aplicación independiente (el runner compiló los bundles de prueba). Sigue
pendiente la comprobación de doble clic/Enter en navegador; las pruebas no
acreditan doble escritura ni idempotencia en servidor. No se cerró la issue.

## Anexo H. H01 — historial y sucesor de evidencias

Revalidación el 2026-12-15 sobre HEAD `5ccd5fff` (H04). La referencia original
corresponde a la auditoría estática del 2026-12-08 sobre `8431b2a` y cambios
locales, anterior al merge `5f993a4`; no se toma como descripción de la rama
actual. En HEAD ya no había entradas fijas ni enlaces sin versión, y el botón
de sucesor ya tenía manejador. Persistían estas carencias verificadas:

- El recorrido comenzaba en la versión de la URL, omitiendo las versiones
  posteriores si se abría una antigua.
- Se silenciaban fallos al consultar antecesores, mostrando historia parcial.
- Solo se leía el snapshot inicial de ruta; reutilizar la pantalla para otra
  evidencia no actualizaba la consulta.
- La acción de sucesor no comprobaba estado/rol en interfaz y no había entrada
  al historial desde las filas de la bandeja.

### Endpoints, DTO y permisos confirmados

Se reutilizan `EvidenceApi` y los controladores actuales:

- `GET /api/v1/evidence-versions/{versionId}` devuelve `EvidenceView.Version`
  (`EvidenceVersionView` en frontend), incluido `evidenceId`, `predecessorId`,
  `status`, `revisionNumber`, `id` y ETag.
- `GET /api/v1/evidences/{evidenceId}` devuelve `EvidenceView`, con
  `latestVersion.id`; permite comenzar el historial en la última versión.
- `POST /api/v1/evidence-versions/{versionId}/successor` con `{}` devuelve
  201, Location, ETag y `EvidenceView.Version` del nuevo borrador. El cliente
  navega a `/evidence/versions/{idDevuelto}/edit`.
- `/evidences/{evidenceId}/versions` figura en el OpenAPI de D4, pero no tiene
  mapping en los controladores actuales. No se invoca un endpoint inexistente
  ni se añade uno fuera de alcance: se usa la cadena real de versiones.
- La ruta mantiene `roleGuard` para `RESPONSIBLE`. La interfaz comprueba rol,
  cuenta no técnica y última versión `SUBMITTED`, sin sustituir al backend.
  `EvidenceDraftService.getVersion` y `createSuccessorDraft` exigen sesión,
  capacidad `canCollect` y asignación responsable vigente para todos los
  indicadores; la corrección exige además proceso `ACTIVE` y última versión
  remitida. No se infieren permisos de propietario ni se amplían roles.

### Corrección acotada y pruebas

`evidence-history.page.ts` carga desde la última versión de la evidencia,
recarga al cambiar `versionId`, cancela consultas obsoletas y muestra error si
falla cualquier eslabón. Distingue carga, error y vacío; conserva enlaces a
cada versión exacta y aclara el retorno a la versión consultada. El sucesor
parte de la última remitida, bloquea activaciones repetidas, conserva historia
si falla y evita navegación tardía si cambia la evidencia. Tras éxito incorpora
el borrador devuelto para impedir otra creación mientras navega.

`evidence-list.page.ts` añade Historial en cada fila usando las clases visuales
ya existentes y el identificador real de su última versión. No se modifica CSS,
dependencias, DTO, contratos, rutas ni lógica de autorización backend.

Las suites de historial y bandeja cubren dos evidencias distintas, cambio de
ruta con respuesta pendiente, apertura por versión antigua, enlaces exactos,
carga/error/vacío, permisos y estado, sucesor, bloqueo y reintento. Se amplía
solo `EvidenceDraftServiceTest` en backend para comprobar los permisos y estados
del caso de uso real, sin modificar su implementación.

### Validación ejecutada

- `frontend`: `npm test -- --include=src/app/features/evidence/**/*.spec.ts`:
  **6 suites, 32 pruebas PASS**.
- `frontend`: el mismo include de evidencias junto con los cuatro includes
  de H04 registrados en el anexo G: **10 suites, 56 pruebas PASS**.
- `backend`: `./mvnw -B -Dtest=EvidenceDraftServiceTest,CreateEvidenceSuccessorServiceTest,EvidenceHistoryControllerTest test`:
  **3 suites, 19 pruebas PASS**, sin fallos, errores ni omitidas. Se usó el
  wrapper del proyecto, que cumple la versión Maven requerida; Java 21.
- `git diff --check`: sin incidencias. Los artefactos generados versionados
  se restauraron a su contenido previo; no se descartan cambios de usuario.

**Límites:** pruebas unitarias/de controlador con datos sintéticos; no se
ejecutó navegador, lint, build de producción ni despliegue. No se declara
verificación end-to-end con servidor vivo. No se modifica ni cierra una issue.

## Anexo I. Issue #10 / H02 — consulta filtrable y paginada de auditoría

Revalidación el 2026-12-15 sobre HEAD `127cf31e` (H01). La referencia estática
del 2026-12-08 sobre `8431b2a` y cambios locales, anterior a `5f993a4`, no se
asume vigente: la página actual ya usaba `AccessApi.searchAudit`, consultaba
eventos reales y conectaba el filtro por versión. Persistían la página fija
en cero y el mensaje de ausencia de eventos incluso tras un fallo HTTP.

### Contrato y alcance conservados

- `AccessApi.searchAudit` llama a `GET /api/v1/audit-events` con `objectType`,
  `objectId` opcional, `page` y `size`; devuelve `PageView<AuditEventView>` con
  `items`, `page`, `size` y `total`. H02 mantiene `EVIDENCE_VERSION` y tamaño 50.
- `AccessAuditController` aplica límites de paginación y exige sesión;
  `IdentityAdministrationService.auditCareerIds` exige `ACCESS_READ_AUDIT`
  y obtiene las carreras autorizadas para la consulta y el conteo.
- Se conservan `roleGuard` (administrador funcional/coordinador), la tabla
  `AuditEventsTableComponent`, los textos base y las clases aprobadas.
  No se modifican CSS, DTO, servicios compartidos, backend ni permisos.

### Corrección y aceptación

`evidence-audit.page.ts` completa Anterior/Siguiente y el total de páginas
usando los metadatos del servidor. El filtro se aplica mediante formulario
(también envío con teclado); cada búsqueda empieza en cero. La paginación y
el reintento usan el filtro aplicado, no cambios aún sin enviar en el campo.

Carga, error, indisponibilidad y vacío tienen ramas excluyentes. Solo una
respuesta satisfactoria sin elementos produce el mensaje de ausencia. Red
caída y HTTP 404/501/502/503/504 muestran indisponibilidad; otros fallos usan
el mensaje seguro existente, incluidos problemas de sesión/permisos. Ambos
fallos permiten reintentar sin cambiar página ni filtro. Se limpian resultados
anteriores y se cancelan consultas reemplazadas o pendientes al salir.

`evidence-audit.page.spec.ts` usa `AccessApi` y `ApiClient` reales junto con
`HttpTestingController`, sin servidor vivo. Verifica endpoint, método GET,
parámetros y fixtures con/sin eventos; formulario, filtrado y paginación;
respuestas pendientes, errores, indisponibilidad, permisos, reintento y
cancelación. No se sustituye un fallo por una colección vacía.

### Validación ejecutada y límites

- Suite H02 inicial: `npm test -- --include=src/app/features/evidence/pages/evidence-audit.page.spec.ts`:
  **20 pruebas PASS**. Después se añadió el caso de reintento de página filtrada.
- Regresión final: `npm test -- --include=src/app/features/evidence/**/*.spec.ts --include=src/app/features/reviews/pages/document-review-inbox.page.spec.ts --include=src/app/features/models/pages/model-editor.page.spec.ts --include=src/app/features/processes/pages/process-create.page.spec.ts --include=src/app/features/models/ui/publication-panel.component.spec.ts --include=src/app/shared/ui/audit-events-table.component.spec.ts`:
  **11 suites, 77 pruebas PASS**, salida 0, incluida la prueba adicional H02.
- Sin navegador, lint, build de producción ni despliegue. No se declara
  validación end-to-end contra backend vivo ni se cierra la issue en GitHub.

## Anexo J. Issue #13 / H05 — errores asociados a campos y foco de corrección

Revalidación el 2026-12-15 sobre HEAD `ec7cfed7` (H02). El hallazgo estático
del 2026-12-08 sobre `8431b2a` y cambios locales, anterior a `5f993a4`, solo
seguía vigente parcialmente: `identity-admin.page.html` ya relacionaba errores
de creación y revocación; Conflictos y Catálogo conservaban mensajes visibles
sin IDs o sin referencias desde los campos inválidos. El envío inválido no
enfocaba los errores y los botones de catálogo impedían activar su validación.

### Corrección sin rediseño

- Se reutiliza el patrón del login: ID estable del mensaje, asociación mediante
  `aria-describedby` solo cuando corresponde y conservación de ayudas. No se
  cambia el nombre accesible ni se sustituye una etiqueta por el error.
- Conflictos: política, usuario, carrera, fechas y justificación. Los errores
  de dependencia del indicador y orden temporal, ya existentes, se asocian al
  campo afectado mediante el aviso general con ID estable; se limpian al editar.
- Catálogo: código/nombre de carrera y unidad, unidad académica y fecha inicial.
  También se asocian la vigencia final inválida y el mensaje existente de motivo
  corto. Se conserva la guía de unidad, fecha final y motivo de cambio de estado.
- Usuarios: se preservan las asociaciones ya implementadas para creación y
  revocación. El formulario embebido `assignment-form.component.ts` completa
  relaciones de función, motivo y validación entre campos, y el foco de envío.
- Los campos usan `aria-invalid="false"` antes de mostrar errores y tras
  corregirlos, para evitar invalidación anticipada en tecnologías de asistencia.
- El helper compartido `focus-first-invalid-field.ts` actualiza el DOM antes
  de mover el foco; cada llamada se limita al formulario enviado. Así los IDs
  y mensajes ya existen cuando el campo recibe el foco. No se cambia el orden
  de tabulación ni se introducen valores de `tabindex` positivos.
- Catálogo mantiene los botones bloqueados durante el envío, pero permite
  activar un formulario inválido para revelar errores; sus handlers siguen
  validando antes de llamar a la API. No se alteran validadores, DTO, permisos,
  contratos, estilos, identidad visual ni implementación de H03.

### Evidencia ejecutada

- Suites dirigidas de Usuarios, Conflictos, Catálogo y Login: **46 pruebas
  PASS** antes de añadir el caso adicional de asignaciones embebidas.
- Regresión final: las cuatro suites anteriores, evidencias, las cuatro de H04
  y la tabla compartida: **15 suites, 124 pruebas PASS**, salida 0. Se corrigió
  una prueba de `ngModel` para usar eventos de entrada y otra de asignaciones
  para respetar el tipo de control existente; no se cambiaron tipos productivos.
- Navegador: `NODE_PATH="$PWD/node_modules" npx playwright test --config=playwright.field-errors.config.ts --output=/tmp/opencode/h05-playwright`
  desde `frontend`: **5 pruebas PASS** en Chromium `156.0.8078.4`. El runner
  inicia y detiene Angular en loopback, configuración de demostración, con
  HTTP interceptado y fixtures sintéticos; no usa credenciales ni backend vivo.
  Comprueba Enter/Tab, foco, corrección y descripciones accesibles calculadas
  con `toHaveAccessibleDescription`, además de IDs únicos y referencias DOM.
- Se instaló únicamente el navegador Chromium y sus componentes de Playwright
  con `npx playwright install chromium`; no se modificaron dependencias ni
  lockfile. No se ejecutaron lint, build de producción ni despliegue.

### Lector de pantalla: aceptación manual pendiente

No se ejecutó NVDA, JAWS, VoiceOver ni Orca. El cálculo automatizado de la
descripción accesible no acredita el anuncio auditivo real. Para completar la
aceptación, con sesión y catálogos sintéticos autorizados:

1. Activar el lector y recorrer con Tab los formularios de registro de usuario,
   asignación, excepción, carrera y unidad; no debe anunciar errores antes de
   interacción. Las políticas deben ser opciones reales configuradas.
2. Activar el envío vacío con Enter: comprobar que el foco llega al primer
   inválido y se anuncian etiqueta, estado inválido y mensaje correspondiente.
3. Recorrer y corregir cada campo; comprobar que se conserva la ayuda y deja
   de anunciarse el error corregido. Repetir con motivo de revocación y con
   indicador sin proceso / vigencia invertida, sin realizar escrituras reales.
4. Registrar lector, navegador, versiones y resultado por formulario. Hasta esa
   comprobación, no se declara aceptación auditiva ni conformidad WCAG global.

No se cerró ni modificó la issue en GitHub. Las pruebas de navegador de esta
sección son de interfaz con mocks HTTP, no recorridos end-to-end de dominio.

## Anexo K. H03 — revalidación de la navegación lateral móvil

Revalidación ejecutada el 2026-12-17 sobre `main` en HEAD
`85768da9fcc314138aa4cfa67730139fc66eec10` («Merge pull request #30 from
M16artz/odalis_rosillo_»), posterior al merge `5f993a4`. La rama `Flores_Emilio`
está en `0cbb4ecd`, ancestro de `main`; `main` no está integrado en
`Flores_Emilio`.

### Estado revalidado y brecha residual

La nota de `frontend/VISUAL_REVIEW.md` sobre el sidebar siempre visible quedó
superada por el CSS presente en `85768da9`: en `@media (max-width: 1023px)`
`.app-sidebar` ya tenía `visibility: hidden` y `transform: translateX(-100%)`,
y `.app-sidebar--open` recuperaba `visibility: visible` y `translateX(0)`; en
escritorio se mantenían `365px` y `padding-left: 365px`. El diagnóstico real
previo a la corrección confirmó que, cerrado en `320`, `390` y `768 px`, el
panel quedaba fuera de pantalla, no cubría el contenido y `Tab` no entraba en
sus controles. La apertura con teclado, la trampa de foco, `Escape`, `inert` de
`main` y el retorno al disparador ya funcionaban.

Quedaban brechas parciales de H03:

- El disparador conservaba `aria-label="Abrir navegación de módulos"` aun con
  `aria-expanded="true"`.
- Al cerrar por navegación desde un enlace del panel, el foco quedaba en
  `BODY` porque el control enfocado pasaba a `visibility: hidden`.
- `Escape` no respetaba `event.defaultPrevented` de un diálogo de mayor
  prioridad.
- Al redimensionar de escritorio a móvil con `mobileOpen=false` y el foco en
  un enlace del sidebar, el foco podía quedar en un control oculto.
- `pointer-events` computaba `auto` en el sidebar cerrado.
- La prueba Playwright móvil solo cubría `390x844` con backend real y no
  comprobaba el estado cerrado, backdrop, navegación, `320`/`768` ni escritorio.

### Corrección mínima por archivo

- `frontend/src/app/core/layout/app-layout.component.ts`: cierre manual con
  foco explícito en el disparador; cierre en activación de enlaces/módulos y
  `NavigationEnd`; al navegar, foco en `#main-content` solo si el foco estaba
  en el sidebar o en `body` (si la ruta destino ya colocó el foco fuera del
  panel, se conserva); `Escape` ignora eventos ya prevenidos; al entrar a
  móvil con el sidebar cerrado, si el foco venía del sidebar de escritorio, se
  mueve al disparador.
- `frontend/src/app/core/layout/app-layout.component.html`: etiqueta accesible
  dinámica del disparador («Abrir…»/«Cerrar navegación de módulos») y enlaces
  del submenú llaman a `closeMobileForNavigation()`.
- `frontend/src/app/core/layout/app-layout.component.scss`: únicamente
  `pointer-events: none` cerrado y `auto` abierto dentro de
  `@media (max-width: 1023px)`. No se cambiaron colores, tipografías,
  dimensiones, espaciados, bordes ni la transición `transform .25s ease`.
- `frontend/src/app/core/layout/app-layout.component.spec.ts`: pruebas de
  apertura/cierre, botón/backdrop, `Escape` con `defaultPrevented`, retorno de
  foco, cierre por enlace actual, submenú y módulo, navegación programática,
  conservación del foco destino y resize escritorio→móvil.
- `tests/e2e/h03-mobile-navigation.spec.ts` y
  `frontend/playwright.h03.config.ts`: escenarios reales de navegador en
  `320x844`, `390x844`, `768x844` y regresión `1440x844`, con teclado
  (`Enter`/`Space`, `Tab`/`Shift+Tab`, `Escape`, activación de enlace y módulo),
  botón de cierre, backdrop, misma ruta, cierre al navegar, foco final,
  `aria-expanded`/`aria-label`/`aria-controls`, `inert`, `visibility`,
  `pointer-events`, `transform`, rectángulo, hit-testing y ausencia de backdrop
  cerrado. Las respuestas `/api/v1/**` se interceptan en el navegador con
  fixtures sintéticos; no requieren backend vivo ni Docker.
- `tests/e2e/accessibility-complete-workflows.spec.ts`: actualizado el selector
  del disparador para la etiqueta dinámica; no se ejecutó contra backend vivo.
- `frontend/src/app/shared/forms/focus-first-invalid-field.ts`: bloqueo previo
  ajeno a H03. En `85768da9` cuatro pantallas importaban este helper de H05,
  pero el archivo no existía en el árbol y `ng serve`/`ng build` fallaban. Se
  restauró el helper mínimo (renderizar cambios y enfocar el primer
  `[aria-invalid="true"]` dentro del formulario enviado); la suite completa,
  incluidas las pruebas de H05, pasa con él.

### Foco resultante (decisión documentada)

- Cierre manual (botón, backdrop, `Escape`): el foco vuelve siempre al
  disparador visible.
- Navegación desde el panel abierto: si el foco estaba en un enlace/botón del
  sidebar o en `body`, se cierra el panel y el foco pasa a `#main-content`
  (`tabindex="-1"`), sin quedar en un control oculto. Si la navegación ya colocó
  el foco en contenido de la nueva ruta fuera del panel, no se le roba.
- Escritorio: sidebar visible y enfocable; la transición a móvil cerrado con el
  foco dentro del sidebar lo mueve al disparador y nunca deja foco en un
  control con `visibility: hidden`.

### Evidencia ejecutada

Entorno: Windows, Node `24.18.0`, npm `11.18.0`, Angular `22.2.3`, Playwright
`1.64.1`, Microsoft Edge `159.0.4402.55`. Desde `frontend/`:

- Diagnóstico previo y verificación posterior con
  `$env:NODE_PATH = (Join-Path (Get-Location) 'node_modules'); npx playwright test --config=playwright.h03.config.ts`:
  **4 pruebas PASS** (`320`, `390`, `768` y `1440 px`, `16.3 s`). El runner
  inicia `ng serve` en `127.0.0.1:14209` y usa mocks HTTP sintéticos; sin
  backend vivo, Docker, credenciales reales ni dependencias nuevas.
- `npm test -- --watch=false`: **47 archivos, 279 pruebas PASS**, salida `0`.
- `npm run lint`: salida `0`, sin errores (TS, HTML externo e inline).
- `npm run build`: salida `0`; bundle inicial `398.78 kB` (`104.08 kB`
  estimados de transferencia).
- `git diff --check` en la raíz: salida `0`.

### Pendientes y límites

No se ejecutó `npm run test:accessibility` contra backend real porque requiere
el backend/PostgreSQL vivos en `127.0.0.1:14206`. La prueba Playwright de este
anexo es de interfaz en Edge con mocks HTTP, no un recorrido end-to-end de
dominio. La aceptación manual con lector de pantalla (NVDA/JAWS/VoiceOver)
sigue pendiente; no se declara conformidad auditiva ni WCAG global. No se cerró
ni modificó la issue en GitHub.

## Anexo L. Revalidación de H17 en Evidencias y Revisión documental

Revalidación del 2026-12-17 sobre `main` (`068b4934`), con referencia a
`8431b2ae` y al merge `5f993a49`. En ambas páginas, las suscripciones de
consultas anteriores seguían activas después de cambiar de proceso. En
Revisión documental, una respuesta tardía del historial también podía
iniciar una consulta de bandeja con el proceso que estuviera seleccionado
en ese momento. Las pruebas previas a la corrección reprodujeron que una
respuesta tardía sustituía las filas vigentes.

Ambas páginas cancelan la consulta anterior antes de iniciar la siguiente.
El historial y la bandeja comparten una suscripción y el identificador
capturado al iniciar la consulta. Al cambiar o limpiar el proceso se vacían
los datos del contexto anterior y se cierra su formulario de revisión. La
carga y los errores de las consultas se actualizan desde la suscripción
vigente. Si una decisión termina de guardarse tras cambiar de proceso, su
respuesta deja intacto el formulario vigente. Las pruebas usan respuestas
sintéticas y comprueban concurrencia en el estado del cliente.
[Listado de evidencias](frontend/src/app/features/evidence/pages/evidence-list.page.ts)
· [Bandeja de revisión](frontend/src/app/features/reviews/pages/document-review-inbox.page.ts)

En las dos pantallas se entregó primero la respuesta del proceso vigente y
después la del anterior. El DOM mostró solo las filas vigentes. También se
comprobó el descarte de errores tardíos, la limpieza de la selección y que
un historial cancelado no inicia una consulta de bandeja. Pasaron las 285
pruebas del frontend en 47 archivos y el lint de TypeScript y plantillas.

## Anexo M. Revalidación de H08 en Comparar versiones y Auditoría de modelos

Revalidación del 2026-12-17 sobre `main` (`068b4934`), con referencia a
`8431b2ae` y al merge `5f993a49`. La auditoría de la rama actual ya usa la
tabla compartida de eventos, incorporada desde el merge. La tabla muestra
fecha, actividad y resultado. El botón de cada fila permite consultar el
elemento afectado, el motivo y los identificadores técnicos.

Las pruebas previas a la corrección reprodujeron que un `500` dejaba visible
el estado inicial junto al error, que un fallo de conexión tenía el mismo
mensaje genérico y que Comparar versiones listaba filas `UNCHANGED` como
resultados de diferencias.

Ambas páginas distinguen el estado inicial, la consulta en curso, la respuesta
exitosa vacía, el resultado con datos y el error. El botón principal ofrece
«Reintentar» tras un fallo y conserva los valores introducidos. Un problema de
conexión ofrece indicaciones específicas. Comparar versiones muestra las
altas, bajas y modificaciones, y confirma que no hay diferencias cuando la
respuesta exitosa está vacía o solo contiene filas `UNCHANGED`.
[Comparar versiones](frontend/src/app/features/models/pages/model-compare.page.ts)
· [Auditoría de modelos](frontend/src/app/features/models/pages/model-audit.page.ts)

Las pruebas simulan respuestas vacías, `500` y fallos de red con el cliente
HTTP de pruebas de Angular. Tras cada tipo de fallo se comprueba que el botón
envía una nueva consulta con los parámetros introducidos y que el resultado
recuperado sustituye al error. La prueba de auditoría comprueba la etiqueta en
español del evento y la apertura voluntaria del detalle técnico.

Pasaron las 292 pruebas del frontend en 49 archivos y el lint de TypeScript
y plantillas. Las comprobaciones de esta issue usaron datos sintéticos.
