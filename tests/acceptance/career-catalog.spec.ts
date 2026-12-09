import {unwrapApiResponse} from '../../scripts/api-response.mjs';
import {expect,test} from '@playwright/test';
test('D1 API: ámbitos, CSRF, duplicados, concurrencia e historial referenciado',async({playwright,baseURL})=>{
  const admin=await playwright.request.newContext({baseURL});const reader=await playwright.request.newContext({baseURL});
  try {
    const preflight=await admin.fetch((globalThis.process.env['SEC_API_BASE_URL']??'http://127.0.0.1:8080/api/v1')+'/careers',{method:'OPTIONS',headers:{Origin:'http://127.0.0.1:4200','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,x-csrf-token'}});
    expect(preflight.status()).toBe(200);expect(preflight.headers()['access-control-allow-origin']).toBe('http://127.0.0.1:4200');expect(preflight.headers()['access-control-allow-credentials']).toBe('true');
    expect((await reader.get('/api/v1/careers')).status()).toBe(401);
    const session=await admin.post('/api/v1/sessions',{data:{username:'admin',password:'Synthetic-Admin-2026'}});expect(session.status()).toBe(201);const identity=await session.json().then(unwrapApiResponse);const headers={'X-CSRF-TOKEN':identity.csrfToken};
    const suffix=`API-${Date.now()}`;const unitResponse=await admin.post('/api/v1/academic-units',{headers,data:{code:suffix,name:'Unidad sintética API'}});expect(unitResponse.status()).toBe(201);const unit=await unitResponse.json().then(unwrapApiResponse);
    const input={code:suffix,name:'Carrera sintética API',academicUnitId:unit.id,validFrom:'2020-01-01',validUntil:null};
    expect((await admin.post('/api/v1/careers',{data:input})).status()).toBe(403);
    const created=await admin.post('/api/v1/careers',{headers,data:input});expect(created.status()).toBe(201);expect(created.headers()['etag']).toBe('"1"');const career=await created.json().then(unwrapApiResponse);
    expect((await admin.post('/api/v1/careers',{headers,data:{...input,code:` ${suffix.toLowerCase()} `}})).status()).toBe(409);
    const url=`/api/v1/careers/${career.id}`;
    expect((await admin.patch(url,{headers,data:input})).status()).toBe(428);
    const changed=await admin.patch(url,{headers:{...headers,'If-Match':'"1"'},data:{...input,name:'Carrera sintética actualizada'}});expect(changed.status()).toBe(200);
    expect((await admin.patch(url,{headers:{...headers,'If-Match':'"1"'},data:input})).status()).toBe(412);
    expect((await admin.delete(url,{headers})).status()).toBe(405);
    const history=await admin.get(`${url}/history`);const rows=await history.json().then(unwrapApiResponse);expect(rows.totalElements).toBe(2);expect(rows.items[0].data.name).toBe(input.name);
    expect((await admin.post(`${url}/state-decisions`,{headers:{...headers,'If-Match':'"2"'},data:{status:'DISABLED',reason:'Desactivación sintética API'}})).status()).toBe(201);
    expect((await admin.post(`/api/v1/users/${identity.userId}/assignments`,{headers,data:{roleCode:'COORDINATOR',careerId:career.id,processId:null,indicatorId:null,validFrom:'2020-01-01T00:00:00Z',validUntil:'9999-12-31T00:00:00Z',exceptionReason:null}})).status()).toBe(201);
    const process=await admin.post('/api/v1/processes',{headers,data:{careerId:career.id,code:suffix,name:'Proceso sintético bloqueado',periodStart:'2026-01-01',periodEnd:'2026-12-31',modelVersionId:'60000000-0000-0000-0000-000000000002'}});expect(process.status()).toBe(409);expect((await process.json().then(unwrapApiResponse)).code).toBe('CAREER_INACTIVE');
    expect((await reader.post('/api/v1/sessions',{data:{username:'responsable',password:'Synthetic-User-2026'}})).status()).toBe(201);
    const foreign=await reader.get(url);const missing=await reader.get('/api/v1/careers/ffffffff-ffff-ffff-ffff-ffffffffffff');expect(foreign.status()).toBe(404);expect(missing.status()).toBe(404);expect((await foreign.json().then(unwrapApiResponse)).code).toBe((await missing.json().then(unwrapApiResponse)).code);
    expect((await (await reader.get('/api/v1/careers',{params:{q:suffix}})).json().then(unwrapApiResponse)).totalElements).toBe(0);
    expect((await (await reader.get('/api/v1/academic-units',{params:{q:suffix}})).json().then(unwrapApiResponse)).totalElements).toBe(0);
  } finally {await admin.dispose();await reader.dispose();}
});
test('D1: unidad, carrera, actualización, desactivación e historial',async({page})=>{
  await page.goto('/access/login');await page.getByLabel('Usuario',{exact:true}).fill('admin');await page.getByLabel(/Contrase/).fill('Synthetic-Admin-2026');await page.getByRole('button',{name:'Ingresar'}).click();
  await page.getByRole('button',{name:'Carreras',exact:true}).click();await page.getByRole('link',{name:'Catálogo de carreras',exact:true}).click();await expect(page.getByRole('heading',{name:'Catálogo de carreras'})).toBeVisible();
  const code=`D1-${Date.now()}`;
  await page.getByLabel('Código de unidad').fill(code);await page.getByLabel('Nombre de unidad').fill('Unidad sintética D1');await page.getByRole('button',{name:'Registrar unidad',exact:true}).click();await expect(page.getByRole('status')).toContainText('Unidad guardada');
  await page.getByLabel('Código de carrera').fill(code);await page.getByLabel('Nombre de carrera').fill('Carrera sintética D1');await page.getByRole('combobox',{name:'Unidad académica'}).selectOption({label:`${code} · Unidad sintética D1`});await page.getByLabel('Vigente desde').fill('2020-01-01');
  const createdResponse=page.waitForResponse(response=>response.url().endsWith('/api/v1/careers') && response.request().method()==='POST');
  await page.getByRole('button',{name:'Registrar carrera',exact:true}).click();
  const created=await createdResponse;expect(created.status()).toBe(201);const envelope=await created.json();expect(envelope.success).toBe(true);expect(envelope.data.data.code).toBe(code);expect(created.headers()['etag']).toBe('"1"');expect(created.headers()['location']).toContain(`/careers/${envelope.data.id}`);
  await expect(page.getByRole('status')).toContainText('Carrera guardada');
  await page.getByLabel('Buscar carrera',{exact:true}).fill(code);await page.getByRole('button',{name:'Buscar carreras',exact:true}).click();
  await page.getByRole('button',{name:`Editar carrera ${code}`,exact:true}).click();await page.getByLabel('Nombre de carrera').fill('Carrera sintética D1 actualizada');await page.getByRole('region',{name:'Editar carrera',exact:true}).getByRole('button',{name:'Guardar cambios',exact:true}).click();await expect(page.getByRole('row').filter({has:page.getByRole('button',{name:`Editar carrera ${code}`,exact:true})}).getByRole('cell',{name:'Carrera sintética D1 actualizada',exact:true})).toBeVisible();
  await page.getByLabel('Motivo de desactivación o reactivación').fill('Desactivación de prueba sintética D1');await page.getByRole('button',{name:`Desactivar carrera ${code}`,exact:true}).click();await expect(page.getByRole('status')).toContainText('Estado de carrera actualizado');
  await page.getByRole('button',{name:`Consultar historial de ${code}`,exact:true}).click();await expect(page.getByRole('region',{name:'Historial conservado'})).toContainText('Revisión 1');await expect(page.getByRole('region',{name:'Historial conservado'})).toContainText('Revisión 3');
  await page.getByLabel('Buscar carrera',{exact:true}).fill(`INEXISTENTE-${code}`);await page.getByRole('button',{name:'Buscar carreras',exact:true}).click();await expect(page.getByText('No hay carreras visibles.',{exact:true})).toBeVisible();
  await page.screenshot({path:'../tests/acceptance/results/d1-careers-integration.png',fullPage:true});
});

test('D1: carga, error de conexión, recuperación y sesión vencida',async({page,context})=>{
  await page.goto('/access/login');await page.getByLabel('Usuario',{exact:true}).fill('admin');await page.getByLabel(/Contrase/).fill('Synthetic-Admin-2026');await page.getByRole('button',{name:'Ingresar'}).click();
  await page.getByRole('button',{name:'Carreras',exact:true}).click();await page.getByRole('link',{name:'Catálogo de carreras',exact:true}).click();
  const search=page.getByRole('button',{name:'Buscar carreras',exact:true});await expect(search).toBeEnabled();
  let release!:()=>void;const pending=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/v1/careers?*',async route=>{await pending;await route.continue();});
  try {
    await search.click();await expect(page.getByText('Cargando carreras…',{exact:true})).toBeVisible();await expect(search).toBeDisabled();
  } finally {release();}
  await expect(search).toBeEnabled();await page.unroute('**/api/v1/careers?*');
  await page.route('**/api/v1/careers?*',route=>route.abort());await search.click();await expect(page.getByRole('alert')).toContainText('No se pudo conectar con la API');
  await page.unroute('**/api/v1/careers?*');await search.click();await expect(search).toBeEnabled();await expect(page.getByRole('alert')).toHaveCount(0);
  await context.clearCookies();await search.click();await expect(page.getByRole('alert')).toContainText('Inicie sesión nuevamente');
});
