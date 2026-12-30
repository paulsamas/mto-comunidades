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
    await pg.goto('http://127.0.0.1:8765/');await pg.wait_for_selector('.stats')
    # incidencia con fotos
    await pg.click('#add');await pg.fill('#fDesc','Humedad en pared <b>garaje</b>');await pg.select_option('#fPri','Urgente')
    await pg.set_input_files('[data-k=antes]',JPG);await pg.wait_for_selector('#p-antes img');await save()
    s=await state();assert len(s['incidencias'])==1 and s['incidencias'][0]['antes']
    assert 'Humedad en pared <b>garaje</b>' in await pg.inner_text('#main')
    await pg.screenshot(path='/home/claude/mc/test/hoy.png')
    await pg.click('[data-inc]');await pg.set_input_files('[data-k=despues]',JPG);await pg.wait_for_selector('#p-despues img');await pg.select_option('#fEst','Resuelta');await save()
    assert (await state())['incidencias'][0]['despues']
    # ronda: defecto y vuelta
    await pg.goto('http://127.0.0.1:8765/#c/c1/pendientes');await pg.click('[data-a=ronda]');await pg.click('[data-ok="0"]');await pg.click('[data-def="1"]')
    await pg.fill('#fDesc','Luz fundida');await pg.click('#box [type=submit]');await pg.wait_for_selector('#finR')
    await pg.screenshot(path='/home/claude/mc/test/ronda.png');await pg.click('#finR');await pg.wait_for_selector('#modal',state='hidden')
    s=await state();assert len(s['rondas'])==1 and len(s['rondas'][0]['zonas'])==2 and s['incidencias'][1]['zona']=='Portales y escaleras'
    # parte -> horas
    await pg.goto('http://127.0.0.1:8765/#c/c1/partes');await pg.click('[data-a=parte]');await pg.fill('.concepto textarea','En garaje pintar en la última planta las entradas del ascensor, 4 entradas')
    box=await pg.locator('#s1').bounding_box();await pg.locator('#s1').scroll_into_view_if_needed();box=await pg.locator('#s1').bounding_box()
    await pg.mouse.move(box['x']+30,box['y']+60);await pg.mouse.down();await pg.mouse.move(box['x']+200,box['y']+90,steps=6);await pg.mouse.up();await save()
    s=await state();assert s['partes'][0]['num']=='000001' and s['partes'][0]['f1'] and s['horas'][0]['parte']==s['partes'][0]['id']
    url=await pg.evaluate("imagenParte(db.partes[0]).then(f=>new Promise(r=>{const x=new FileReader;x.onload=()=>r(x.result);x.readAsDataURL(f)}))")
    import base64;open('/home/claude/mc/test/parte.jpg','wb').write(base64.b64decode(url.split(',')[1]))
    await pg.click('[data-parte]');await pg.fill('#pDes','30');await save()
    s=await state();assert len(s['horas'])==1 and s['horas'][0]['desc']==30
    await pg.goto('http://127.0.0.1:8765/#c/c1/horas');await pg.wait_for_selector('text=7 h 30')
    await pg.click('[data-a=entrada]');await pg.wait_for_selector('[data-a=salida]');await pg.click('[data-a=salida]');await pg.wait_for_selector('[data-a=entrada]')
    # material
    await pg.goto('http://127.0.0.1:8765/#c/c1/material');await pg.click('[data-a=matPedir]');await pg.fill('#mNom','Pintura blanca');await pg.fill('#mCan','2');await save()
    await pg.screenshot(path='/home/claude/mc/test/material.png')
    await pg.click('[data-mat]');await pg.click('#recibido');await pg.wait_for_selector('#modal',state='hidden')
    assert (await state())['material'][0]['tipo']=='stock'
    # persistencia, copia y restauración
    await pg.reload();await pg.wait_for_selector('.tabs');assert len((await state())['incidencias'])==2
    await pg.goto('http://127.0.0.1:8765/#ajustes');await pg.evaluate('navigator.canShare=undefined')
    await pg.click('[data-a=exportar]');await pg.wait_for_selector('text=Copia preparada')
    async with pg.expect_download() as d: await pg.click('[data-a=exportar]')
    path=await (await d.value).path();data=json.load(open(path));assert len(data['fotos'])==2
    await pg.evaluate("(async()=>{db.incidencias=[];await guardar()})()")
    await pg.set_input_files('#imp',{'name':'c.json','mimeType':'application/json','buffer':json.dumps(data).encode()});await pg.wait_for_selector('.stats')
    assert len((await state())['incidencias'])==2
    # sin conexión
    await pg.evaluate('navigator.serviceWorker.ready.then(()=>1)');await pg.reload();await ctx.set_offline(True);await pg.reload();await pg.wait_for_selector('.stats')
    assert not err,err;print('TODO OK')
    await br.close()
asyncio.run(main())
