import asyncio,json,functools,threading,http.server,io
from playwright.async_api import async_playwright
from PIL import Image
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='/home/claude/mc/app')
H.log_message=lambda *a:None
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
b=io.BytesIO();Image.new('RGB',(2000,1500),'#888').save(b,'JPEG');JPG={'name':'f.jpg','mimeType':'image/jpeg','buffer':b.getvalue()}
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch();ctx=await br.new_context(viewport={'width':390,'height':844},has_touch=True,accept_downloads=True)
    pg=await ctx.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:m.type=='error' and err.append(m.text))
    pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    async def save(): await pg.click('#box [type=submit]');await pg.wait_for_selector('#modal',state='hidden')
    async def state(): return await pg.evaluate('db')
    base='http://127.0.0.1:8765/'
    await pg.goto(base);await pg.wait_for_selector('#login')
    await pg.fill('#lUsu','prueba');await pg.fill('#lCla','x');await pg.click('#login [type=submit]');await pg.wait_for_selector('.tres')
    # datos guardados por la v0.1 (sin notas): no se pierden
    await pg.evaluate("(async()=>{delete db.notas;db.comunidades[0].nombre='Conservada';await guardar()})()")
    await pg.reload();await pg.wait_for_selector('.tres');assert (await state())['comunidades'][0]['nombre']=='Conservada'
    # incidencia urgente con foto
    await pg.goto(base+'#c/c1/defectos');await pg.click('[data-a=inc]');await pg.fill('#fDesc','Fuga <b>garaje</b>');await pg.select_option('#fPri','Urgente')
    await pg.set_input_files('[data-k=antes]',JPG);await pg.wait_for_selector('#p-antes img');await save()
    await pg.goto(base+'#hoy');await pg.wait_for_selector('text=Para hoy');assert 'Fuga <b>garaje</b>' in await pg.inner_text('#main')
    await pg.screenshot(path='/home/claude/mc/test/hoy.png')
    await pg.click('button.card[data-inc]');await pg.set_input_files('[data-k=despues]',JPG);await pg.wait_for_selector('#p-despues img');await pg.select_option('#fEst','Resuelta');await save()
    assert (await state())['incidencias'][0]['despues']
    # check
    await pg.goto(base+'#c/c1/defectos');await pg.click('header button.check');await pg.click('[data-ok="0"]');await pg.click('[data-def="1"]')
    await pg.fill('#fDesc','Luz fundida');await pg.click('#box [type=submit]');await pg.wait_for_selector('#finR');await pg.click('#finR');await pg.wait_for_selector('#modal',state='hidden')
    assert len((await state())['rondas'])==1
    # parte con firma e imagen
    await pg.goto(base+'#c/c1/partes');await pg.click('[data-a=parte]');await pg.fill('.concepto textarea','Pintar entradas de ascensor')
    await pg.locator('#s1').scroll_into_view_if_needed();box=await pg.locator('#s1').bounding_box()
    await pg.mouse.move(box['x']+30,box['y']+40);await pg.mouse.down();await pg.mouse.move(box['x']+150,box['y']+60,steps=6);await pg.mouse.up();await save()
    s=await state();assert s['partes'][0]['num']=='000001' and s['partes'][0]['f1']
    assert (await pg.evaluate("imagenParte(db.partes[0]).then(f=>f.size)"))>1000
    # fichaje
    await pg.goto(base+'#c/c1/fichaje');await pg.click('[data-a=entrada]');await pg.click('[data-a=salida]');await pg.wait_for_selector('[data-a=entrada]')
    # material
    await pg.goto(base+'#c/c1/material');await pg.click('[data-a=matPedir]');await pg.fill('#mNom','Pintura');await pg.fill('#mCan','2');await save()
    await pg.click('[data-mat]');await pg.click('#recibido');await pg.wait_for_selector('#modal',state='hidden')
    assert (await state())['material'][0]['tipo']=='stock'
    # menu y volver
    for h in ('comunidades','partes','control','material','urgentes','pendientes','pedido','horas','ajustes'):
        await pg.goto(base+'#'+h);await pg.wait_for_selector('a.volver');assert (await pg.locator('a.volver').bounding_box())['y']>600,h
    # copia y restauración
    await pg.goto(base+'#ajustes');await pg.evaluate('navigator.canShare=undefined')
    await pg.click('[data-a=exportar]');await pg.wait_for_selector('text=Copia preparada')
    async with pg.expect_download() as d: await pg.click('[data-a=exportar]')
    data=json.load(open(await (await d.value).path()));n=len(data['db']['incidencias'])
    await pg.evaluate("(async()=>{db.incidencias=[];await guardar()})()")
    await pg.set_input_files('#imp',{'name':'c.json','mimeType':'application/json','buffer':json.dumps(data).encode()});await pg.wait_for_selector('.tres')
    assert len((await state())['incidencias'])==n
    # sin conexión
    await pg.evaluate('navigator.serviceWorker.ready.then(()=>1)');await pg.reload();await ctx.set_offline(True);await pg.reload();await pg.wait_for_selector('.tres')
    assert await pg.evaluate("document.fonts.check('800 16px Man')")
    assert not err,err;print('TODO OK')
    await br.close()
asyncio.run(main())
