# Informe de integración frontend–backend

Fecha: 26 de noviembre de 2026. Proyecto: SIGEAC, Universidad Nacional de Loja.

## 1. Objetivo y alcance

Aplicar la metodología de la práctica a la feature **F-01: Alta y consulta de carreras**, seleccionada previamente en la ACD 6 y descrita en `main.tex`. Se reutilizó el proyecto Angular y su servicio HTTP existentes para completar y verificar un flujo con el backend Spring Boot real. No fue necesario crear otro frontend ni agregar dependencias.

## 2. Relación entre feature, endpoint y componente

| Elemento | Implementación |
|---|---|
| Feature | Alta y consulta de carreras |
| Interfaz | `/careers`, componente `CareerCatalogPage` |
| Componente | `frontend/src/app/features/careers/pages/career-catalog.page.ts` y su plantilla HTML |
| Servicio de datos | `frontend/src/app/features/careers/data-access/career-api.service.ts`, clase `CareerApi` |
| Alta | `saveCareer(datos, null)` → `POST /api/v1/careers` |
| Consulta | `careers(page, q, status, size)` → `GET /api/v1/careers` |
| Backend | `backend/src/main/java/ec/edu/unl/sec/selfassessment/api/CareerController.java` |
| Contrato principal | `docs/technical/contracts/openapi.yaml`, que referencia las operaciones de carreras |
| Contrato de carreras | `specs/005-complete-evaluation-workflows/contracts/openapi.yaml`, operaciones `createCareer` y `listCareers` |

Aunque el contrato de procesos completos declara `/api/v2` como servidor general, las rutas del catálogo de carreras lo sobrescriben con **`/api/v1`**. El frontend consume esa ruta implementada.

## 3. Inicio: selección y verificación del endpoint

Se contrastaron el análisis de la ACD 6, el controlador, el servicio Angular y el contrato OpenAPI. El alta utiliza sesión de administración funcional y cabecera `X-CSRF-TOKEN`; no requiere `If-Match`. Su cuerpo tiene esta estructura:

```json
{
  "code": "DEMO-2026",
  "name": "Carrera de demostración",
  "academicUnitId": "UUID de una unidad activa existente",
  "validFrom": "2026-01-01",
  "validUntil": null
}
```

El UUID se obtiene del catálogo real de unidades; el texto del ejemplo debe reemplazarse. El backend devuelve `201 Created`, `Location`, `ETag` y el sobre `success/message/data/errors/meta`. El registro está en `data`; dentro del registro, sus campos editables están también en `data`. Por ello el código de carrera se obtiene de `respuesta.data.data.code` en la respuesta HTTP original.

La consulta envía `page`, `size`, `q` y, opcionalmente, `status`; devuelve los registros en `data.items` y la paginación en `meta`. El interceptor `responseEnvelopeInterceptor` extrae los datos y reúne la paginación para entregar el modelo `CatalogPage<Career>` al componente.

Se actualizó OpenAPI con la relación entre el alta y el frontend y con la cabecera `Location` que el controlador ya devuelve. Se conservaron el método, cuerpo, seguridad y esquema de respuesta existentes.

## 4. Desarrollo y cambios realizados

| Paso de la metodología | Aplicación y evidencia |
|---|---|
| 1. Preparar frontend | Se conservó Angular existente. El servidor local compiló y atendió en `http://127.0.0.1:4200`. |
| 2. Comunicación con API | `ApiClient` usa `/api/v1`; `app.config.ts` habilita `HttpClient` e interceptores; `frontend/proxy.conf.json` reenvía `/api` a `http://localhost:8080`. Se verificó CORS directamente contra el backend. |
| 3. Servicio de datos | Se verificó `CareerApi` contra el contrato: POST con datos de carrera, GET con filtros y paginación, cookies de sesión y CSRF para mutaciones. |
| 4. Interfaz mínima | Se reutilizaron el formulario de alta, listado, búsqueda y acciones del catálogo. La prueba usa los controles actuales de la interfaz. |
| 5. Estados | Se reforzaron la carga, el reintento y los errores; se verificaron éxito, vacío, validación y sesión vencida. |
| 6. Integración | Tres pruebas Playwright contra Angular y Spring Boot reales, usando Edge y datos sintéticos SQLite. |
| 7. Versionado y documentación | Este informe, las pruebas, el contrato y la captura se incluyen en el registro Git de la entrega. |

Cambios específicos:

- La búsqueda bloquea consultas repetidas mientras existe una petición pendiente.
- Al iniciar un reintento se limpia el error anterior; al fallar se retiran resultados antiguos para no presentarlos como respuesta de la nueva consulta.
- Se muestran mensajes diferenciados para falta de conexión, sesión vencida (`401`) y falta de autorización (`403`). Ante `401` se ocultan las opciones de gestión.
- La recomendación de recargar por concurrencia se limita al error `412`; los demás problemas conservan el detalle enviado por la API.
- Se añadieron casos unitarios para carga, vacío, reintento, conexión y autorización.
- Se actualizaron los selectores obsoletos de la prueba de aceptación y se añadieron comprobaciones del cuerpo real de alta, `Location`, `ETag`, vacío y estados de comunicación.
- Se resolvieron marcadores de conflicto preexistentes en `.gitignore` y se excluyeron trazas y reportes temporales de Playwright. La captura de evidencia se conserva.

## 5. Ejecución local reproducible

Requisitos usados: Java 25, Node 24.15.0, dependencias instaladas y Microsoft Edge. El perfil SQLite es exclusivamente para pruebas; producción sigue usando PostgreSQL.

Primera terminal, desde la raíz:

```powershell
Set-Location backend
$env:SEC_CORS_ALLOWED_ORIGINS='http://localhost:4200,http://127.0.0.1:4200'
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=sqlite-test" "-Dspring-boot.run.useTestClasspath=true"
```

Segunda terminal, desde la raíz:

```powershell
Set-Location frontend
# Si todavía no existen node_modules, ejecutar primero npm.cmd ci.
npm.cmd start -- --host 127.0.0.1 --port 4200
```

Abrir `http://127.0.0.1:4200/access/login`. Para el entorno sintético: usuario `admin`, contraseña inicial `Synthetic-Admin-2026`. Abrir el módulo **Carreras** y luego **Catálogo de carreras**. Las claves iniciales no sobrescriben contraseñas que se hayan cambiado.

El proxy mantiene las llamadas del navegador en el origen del frontend. El backend permite explícitamente los orígenes locales indicados; no se habilitan comodines. La prueba CORS envía OPTIONS directamente a `http://127.0.0.1:8080/api/v1/careers`, porque el servidor de desarrollo Angular puede atender OPTIONS por su cuenta.

Tercera terminal, desde la raíz, con ambos servidores activos:

```powershell
Set-Location frontend
$env:SEC_WEB_BASE_URL='http://127.0.0.1:4200'
$env:SEC_API_BASE_URL='http://127.0.0.1:8080/api/v1'
npm.cmd run test:d1
npm.cmd run contracts
```

Las pruebas crean unidades y carreras sintéticas con códigos únicos en la base local del perfil de pruebas. No eliminan registros. La prueba de estados interrumpe una petición de forma controlada para simular falta de conexión; después retoma el backend real. La sesión vencida se reproduce eliminando las cookies del navegador de prueba.

## 6. Resultados y evidencia

Ejecución final de la integración: **3 pruebas aprobadas, 8,3 segundos**.

| Prueba | Comprobaciones |
|---|---|
| API D1 | Preflight CORS `200`, origen explícito y credenciales; consulta anónima `401`; sesión; CSRF `403`; alta `201`; duplicado `409`; actualización sin revisión `428`; revisión obsoleta `412`; historial y restricciones por ámbito. |
| Interfaz D1 | Login real; navegación; alta de unidad y carrera; cuerpo HTTP `success=true`; código recibido; `ETag` y `Location`; búsqueda; actualización; desactivación; tres revisiones conservadas; consulta vacía. |
| Estados D1 | Indicador de carga visible, búsqueda deshabilitada durante la petición, error de conexión, recuperación sin error residual y aviso de sesión vencida con respuesta real `401`. |

Captura generada por la prueba, inspeccionada visualmente: [catálogo vacío e historial conservado](tests/acceptance/results/d1-careers-integration.png).

Código de las comprobaciones: [career-catalog.spec.ts](tests/acceptance/career-catalog.spec.ts). La captura documenta una ejecución; las aserciones comprueban además el alta, la respuesta y los estados que no aparecen simultáneamente en una imagen.

Los validadores OpenAPI aceptaron los contratos y la comprobación de compatibilidad reportó `incompatible: []`. La ejecución directa `node ../scripts/validate-contracts.mjs`, desde `frontend`, terminó con código **0**, incluyendo AsyncAPI. Persisten advertencias de componentes sin uso ajenas a esta integración. Se usó la ejecución directa para evitar que PowerShell tratara mensajes de diagnóstico redirigidos como errores del comando npm.

**Limitación de pruebas unitarias:** `npm.cmd test -- --include src/app/features/careers/**/*.spec.ts` compiló las pruebas, pero Angular/Vitest finalizó con `No test files found` en este entorno Windows. Los casos añadidos no se presentan como aprobados. La evidencia funcional ejecutada corresponde a las tres pruebas de integración anteriores. No se ejecutó la suite completa PostgreSQL ni se afirma equivalencia de SQLite en concurrencia y migraciones.

## 7. Guion de demostración y observaciones

1. Iniciar ambos servidores e ingresar como administrador sintético.
2. Abrir Carreras → Catálogo de carreras y registrar una unidad activa con código único.
3. Completar el formulario de carrera, seleccionar la unidad y registrar. Mostrar el mensaje de éxito y, en Red del navegador, POST `/api/v1/careers`, estado `201`, cuerpo y cabeceras.
4. Buscar el código registrado; modificar el nombre y comprobar el resultado e historial.
5. Buscar un código inexistente para mostrar el estado vacío.
6. Ejecutar `npm.cmd run test:d1` para demostrar también carga, error, recuperación y sesión vencida.
7. Registrar las observaciones del docente y las correcciones solicitadas.

| Observación técnica | Corrección aplicada |
|---|---|
| Selectores de aceptación anteriores ya no coincidían con el diseño actual | Se actualizaron navegación, botones, selector de unidad y encabezado del historial. |
| Error anterior permanecía después de reintentar | Se limpia al iniciar la nueva consulta. |
| Un fallo podía dejar visible el listado anterior | Se retiran los datos al fallar la nueva consulta. |
| Errores de sesión y permisos eran genéricos | Se añadieron mensajes por estado y se deshabilita gestión tras `401`. |
| OpenAPI omitía Location en el alta | Se documentó y comprobó contra la respuesta real. |

La demostración al docente y su aceptación quedan **pendientes de realizar en clase**. No se atribuyen observaciones o aprobaciones al docente sin que hayan ocurrido.

## 8. Contribución individual y cierre

Los nombres siguientes constan en la ACD 6 (`main.tex`). Su presencia en ese documento no demuestra autoría de estos cambios. Cada integrante debe completar su aporte y asociar una evidencia verificable antes de la entrega:

| Integrante | Aporte realizado | Evidencia y confirmación |
|---|---|---|
| Miguel Armas | Pendiente de confirmar por el integrante | Commit, prueba o revisión y confirmación individual |
| Soledad Buri | Pendiente de confirmar por el integrante | Commit, prueba o revisión y confirmación individual |
| Richard Chamba | Pendiente de confirmar por el integrante | Commit, prueba o revisión y confirmación individual |
| Odalis Rosillo | Pendiente de confirmar por el integrante | Commit, prueba o revisión y confirmación individual |
| Emilio Flores | Pendiente de confirmar por el integrante | Commit, prueba o revisión y confirmación individual |

Para localizar el registro de esta entrega: `git log -1 --stat -- informe.md`. Para revisar sus diferencias: `git show --stat HEAD`. El commit técnico no sustituye la confirmación de los aportes individuales.

Se entregan el frontend ejecutable, el servicio conectado al endpoint real, el componente de la feature, los estados básicos y adicionales, pruebas de integración, captura y documentación. Permanecen pendientes únicamente los actos académicos de demostración, observaciones del docente y confirmación individual, además de la limitación unitaria indicada.
