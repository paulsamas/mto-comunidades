'use strict';
const VERSION='0.9';
const ZONAS=['Garaje','Portales y escaleras','Ascensores (solo observar)','Azotea / cubierta','Cuartos técnicos','Zonas exteriores y jardines','Piscina','Otra'];
const GREMIOS=['Albañilería','Pintura','Electricidad','Mecánica','Fontanería','Otro'];
const ESTADOS=['Detectada','Notificada','Esperando material','En curso','Resuelta'];
const PRIOS=['Urgente','Normal','Baja'];
const COLORES=['#0066cc','#0f7a4f','#c26a00','#8b3fc4','#c22b2b'];
let db,idb;

/* ---------- almacenamiento: IndexedDB, nunca se borra al cambiar de versión ---------- */
const req=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const store=(n,m='readonly')=>idb.transaction(n,m).objectStore(n);
const done=t=>new Promise((ok,ko)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>ko(t.error)});
function nuevaDB(){return{esquema:1,ajustes:{oficial:'',empresa:'',ultimaCopia:'',desde:hoy()},
  comunidades:[1,2,3,4,5,6].map(n=>({id:'c'+n,nombre:'Comunidad '+n,direccion:''})),
  incidencias:[],partes:[],horas:[],material:[],rondas:[],notas:[]}}
async function abrir(){
  const o=indexedDB.open('mantenimiento',1);
  o.onupgradeneeded=()=>{o.result.createObjectStore('kv');o.result.createObjectStore('fotos')};
  idb=await req(o);
  db=await req(store('kv').get('db'));
  if(!db){db=nuevaDB();await guardar()}
  db.notas||=[];
}
async function guardar(){
  try{const s=store('kv','readwrite');s.put(db,'db');await done(s.transaction)}
  catch(e){alert('NO SE HA GUARDADO. Libera espacio en el móvil y repite.');throw e}
}
const foto=id=>id?req(store('fotos').get(id)):Promise.resolve(null);
async function ponFoto(data){const id=uid();const s=store('fotos','readwrite');s.put(data,id);await done(s.transaction);return id}
async function quitaFoto(...ids){const s=store('fotos','readwrite');ids.filter(Boolean).forEach(i=>s.delete(i));await done(s.transaction)}

/* ---------- utilidades ---------- */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function hoy(){const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
const ahora=()=>new Date().toTimeString().slice(0,5);
const fecha=f=>f?f.split('-').reverse().join('-'):'';
const com=id=>db.comunidades.find(c=>c.id===id)||{nombre:'(sin comunidad)',color:'#999',direccion:''};
const mins=(ini,fin,desc)=>{if(!ini||!fin)return 0;const m=t=>+t.slice(0,2)*60+ +t.slice(3,5);let d=m(fin)-m(ini);if(d<0)d+=1440;return Math.max(0,d-(+desc||0))};
const hm=m=>Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');
const opts=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
const optsCom=v=>db.comunidades.map(c=>`<option value="${c.id}" ${c.id===v?'selected':''}>${esc(c.nombre)}</option>`).join('');
function toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(e._t);e._t=setTimeout(()=>e.style.display='none',2500)}
const abiertas=c=>db.incidencias.filter(i=>i.estado!=='Resuelta'&&(!c||i.com===c))
  .sort((a,b)=>PRIOS.indexOf(a.prio)-PRIOS.indexOf(b.prio)||a.fecha.localeCompare(b.fecha));
function solapa(h){ // avisa si las horas pisan otro registro del mismo día
  const r=x=>{const a=+x.ini.slice(0,2)*60+ +x.ini.slice(3);let b=+x.fin.slice(0,2)*60+ +x.fin.slice(3);if(b<a)b+=1440;return[a,b]};
  if(!h.ini||!h.fin)return false;const[a,b]=r(h);
  return db.horas.some(o=>o.id!==h.id&&o.fecha===h.fecha&&o.ini&&o.fin&&r(o)[0]<b&&r(o)[1]>a);
}

/* ---------- vistas ---------- */
let comActual=null;
const ahoraTexto=()=>{const d=new Date(),t=d.toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short',year:'numeric'});return t[0].toUpperCase()+t.slice(1)+' · '+ahora()};
function cabecera(t,atras){$('#head').innerHTML=`<div class="h">${atras?`<a class="volver" href="${atras}">Volver</a>`:''}<h1>${esc(t)}</h1>${atras?'':'<a class="ico" href="#ajustes" aria-label="Ajustes">Ajustes</a>'}</div><div id="reloj">${ahoraTexto()}</div>`}
setInterval(()=>{const r=$('#reloj');if(r)r.textContent=ahoraTexto()},10000);
async function tarjetaInc(i){
  const f=await foto(i.antes),u=i.prio==='Urgente'&&i.estado!=='Resuelta';
  return `<button class="card ${u?'urg':''}" data-inc="${i.id}"><div class="row">
   <div class="grow"><div><b>${esc(i.desc)}</b></div><div class="muted" style="margin:2px 0 6px">${esc(i.zona)} · ${esc(i.gremio)} · ${fecha(i.fecha)}</div>
   ${i.prio!=='Baja'?`<span class="tag ${u?'bad':''}">${esc(i.prio)}</span>`:'<span class="tag">Baja</span>'}<span class="tag ${i.estado==='Resuelta'?'ok':i.estado==='Esperando material'?'warn':''}">${esc(i.estado)}</span></div>
   ${f?`<img class="mini" src="${f}" alt="Foto">`:''}</div></button>`;
}
const lista=async(a,vacio)=>a.length?(await Promise.all(a.map(tarjetaInc))).join(''):`<p class="muted">${vacio}</p>`;
const enMarcha=()=>db.horas.find(h=>h.ini&&!h.fin);

let usuario='';
try{usuario=sessionStorage.getItem('mto-usuario')||''}catch{}
function vLogin(){
  $('#head').innerHTML='';
  return `<form id="login"><div class="cab"><div class="logo"></div><h1>Mantenimiento</h1><p>Comunidades de vecinos</p></div>
  <label for="lUsu">Usuario</label><input id="lUsu" autocomplete="off" autocapitalize="none" required>
  <label for="lCla">Contraseña</label><input id="lCla" type="password" autocomplete="off" required>
  <button type="submit" class="pri wide" style="margin-top:18px">Entrar</button><p class="muted">Acceso no activo por el momento: vale cualquier usuario y contraseña.</p></form>`;
}
const porRecibir=m=>m.tipo==='pedir'&&m.pedido;
const pie=tab=>`<nav class="pie">${[['comunidades','Comunidades'],['partes','Partes de trabajo'],['control','Control de Trabajo'],['material','Material']].map(([k,n])=>`<a class="${k===tab?'on':''}" href="#${k}">${n}</a>`).join('')}</nav>`;
const TITULOS={comunidades:'Comunidades',partes:'Partes de trabajo',control:'Control de Trabajo',material:'Material'};
function entorno(tab){
  if(tab!=='hoy'){cabecera(TITULOS[tab],'#hoy');return pie(tab)}
  const d=new Date().toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
  $('#head').innerHTML=`<div class="barra"><a class="ico" href="#horas">${enMarcha()?'Salida':'Fichar'}</a><div class="quien"><h1>${esc(db.ajustes.oficial||usuario)}</h1><div class="fec">${d[0].toUpperCase()+d.slice(1)}</div></div><a class="ico der" href="#ajustes">Ajustes</a></div>`;
  return pie(tab);
}
function vHoy(){
  const ab=abiertas(),en=enMarcha(),notas=db.notas.slice().reverse();
  const linea=n=>`<button class="nota" data-nota="${n.id}">${esc(n.texto)}</button>`;
  const dato=(ruta,n,t,c)=>`<a class="${c||''}" href="#${ruta}"><b>${n}</b><span>${t}</span></a>`;
  return entorno('hoy')+`<div class="tres">${dato('urgentes',ab.filter(i=>i.prio==='Urgente').length,'Urgente','urg')}${dato('pendientes',ab.filter(i=>i.prio!=='Urgente').length,'Pendiente')}${dato('pedido',db.material.filter(porRecibir).length,'Material')}</div>
  <section class="notas"><div class="cab"><b>Notas</b><button class="link" data-a="nota">Añadir</button></div>
  ${notas.slice(0,2).map(linea).join('')||'<p class="muted">Sin notas.</p>'}
  ${notas.length>2?`<details><summary>Ver ${notas.length-2} más</summary>${notas.slice(2).map(linea).join('')}</details>`:''}</section>
  ${ab.some(i=>i.prio==='Urgente')?'<h2>Para hoy</h2>'+ab.filter(i=>i.prio==='Urgente').slice(0,3).map(i=>`<button class="card" data-inc="${i.id}"><div class="row"><div class="grow"><b>${esc(i.desc)}</b><div class="muted">${esc(com(i.com).nombre)}</div></div><span class="tag bad">Urgente</span></div></button>`).join(''):''}
  <button class="pri wide nueva" data-a="nueva">Nueva entrada</button>
  ${en?`<p class="muted">Entrada fichada a las ${en.ini}.</p>`:''}`;
}
function vPartes(){
  const a=db.partes.slice().sort((x,y)=>y.fecha.localeCompare(x.fecha));
  return entorno('partes')+`<label for="paCom">Comunidad</label><select id="paCom">${optsCom()}</select><button class="pri wide" data-a="parteGen" style="margin-top:10px">Rellenar parte de trabajo</button><h2>Partes guardados</h2>`
   +(a.map(p=>`<button class="card" data-parte="${p.id}"><div class="row"><b class="grow">Nº ${esc(p.num)} · ${fecha(p.fecha)}</b><span class="muted">${hm(mins(p.ini,p.fin,p.desc))}</span></div><div class="muted">${esc(com(p.com).nombre)}</div></button>`).join('')||'<p class="muted">Sin partes.</p>');
}
const vComunidades=()=>entorno('comunidades')+'<div class="coms">'+db.comunidades.map(c=>{const a=abiertas(c.id),n=a.filter(i=>i.prio==='Urgente').length,p=a.length-n;
    return `<a href="#c/${c.id}/defectos"><div class="grow"><b>${esc(c.nombre)}</b><small>${esc(c.direccion)}</small></div><div class="est">${n?`<span class="rojo">${n} urgente${n>1?'s':''}</span>`:''}${p?`<span>${p} pendiente${p>1?'s':''}</span>`:''}${a.length?'':'<span class="verde">Al día</span>'}</div></a>`}).join('')+'</div><button class="wide" data-a="nuevaCom">Nueva comunidad</button>';
async function vLista(solo){
  const u=solo==='urgentes';cabecera(u?'Urgentes':'Pendientes','#hoy');
  let h='';
  for(const c of db.comunidades){const a=abiertas(c.id).filter(i=>(i.prio==='Urgente')===u);
    if(a.length)h+=`<a class="lugar" href="#c/${c.id}/defectos"><b>${esc(c.nombre)}</b><span>Abrir</span></a>`+(await Promise.all(a.map(tarjetaInc))).join('')}
  return h||'<p class="muted">Nada por aquí.</p>';
}
const materialDe=(tp,t,filtro)=>(t?`<h2>${t}</h2>`:'')+(db.comunidades.map(c=>{const l=db.material.filter(m=>m.com===c.id&&m.tipo===tp&&(!filtro||filtro(m)));
  return l.length?`<div class="card"><a class="lugar" href="#c/${c.id}/material"><b>${esc(c.nombre)}</b><span>Abrir</span></a>${l.map(m=>`<button class="fila" data-mat="${m.id}"><span class="grow">${esc(m.nombre)}${tp==='pedir'&&!filtro?` <span class="tag ${m.pedido?'warn':'bad'}">${m.pedido?'Pedido':'Sin pedir'}</span>`:''}</span><span class="cant">${esc(m.cant)} <small>${esc(m.unidad)}</small></span></button>`).join('')}</div>`:''}).join('')||'<p class="muted">Nada anotado.</p>');
function vPedido(){cabecera('Material pendiente','#hoy');return materialDe('pedir','',porRecibir)}
async function vControl(){
  const a=abiertas(),u=a.filter(i=>i.prio==='Urgente'),r=a.filter(i=>i.prio!=='Urgente'),p=db.partes.slice().sort((x,y)=>y.fecha.localeCompare(x.fecha)).slice(0,5);
  const t=async l=>(await Promise.all(l.map(async i=>`<div class="muted" style="margin:8px 2px 2px">${esc(com(i.com).nombre)}</div>`+await tarjetaInc(i)))).join('');
  return entorno('control')+`<h2 style="color:var(--bad)">Urgentes (${u.length})</h2>${await t(u)||'<p class="muted">Ninguno.</p>'}<h2>Pendientes (${r.length})</h2>${await t(r)||'<p class="muted">Ninguno.</p>'}
  <h2>Últimos partes</h2>${p.map(x=>`<button class="card" data-parte="${x.id}"><b>Nº ${esc(x.num)} · ${fecha(x.fecha)}</b><div class="muted">${esc(com(x.com).nombre)}</div></button>`).join('')||'<p class="muted">Sin partes.</p>'}
  <p class="muted">Para enviar el informe de una comunidad, entra en ella y abre Partes.</p>`;
}
const vMaterial=()=>entorno('material')+materialDe('pedir','Pedido o solicitado')+materialDe('stock','En el lugar de trabajo');
function formNueva(){
  abrirModal('Nueva entrada',`<label>Comunidad</label><select id="neCom">${optsCom(comActual||enMarcha()?.com)}</select>
  <div class="grid" style="margin-top:14px">${[['camara','Foto de un daño'],['inc','Defecto'],['parte','Parte de trabajo'],['matPedir','Solicitar material'],['matStock','Material en obra'],['hora','Horas a mano'],['nota','Nota']].map(([a,n])=>`<button type="button" data-ne="${a}">${n}</button>`).join('')}</div>`);
  $$('#box [data-ne]').forEach(b=>b.onclick=()=>{comActual=$('#neCom').value;cerrar();acciones[b.dataset.ne]()});
}
async function vCom(id,tab){
  const c=db.comunidades.find(x=>x.id===id);if(!c){location.hash='#comunidades';return''}
  comActual=id;cabecera(c.nombre,'#comunidades');
  $('#head .h h1').insertAdjacentHTML('afterend','<button class="check" data-a="ronda">Check</button>');
  $('#head').insertAdjacentHTML('beforeend',`<div class="sub">${esc(c.direccion)}</div>`);
  const t=[['defectos','Defectos'],['material','Material'],['partes','Partes'],['fichaje','Fichaje']];
  if(!t.some(x=>x[0]===tab))tab='defectos';
  let h=`<div class="tabs">${t.map(([k,n])=>`<a class="${k===tab?'on':''}" href="#c/${id}/${k}">${n}</a>`).join('')}</div>`;
  if(tab==='defectos'){
    const a=abiertas(id),u=a.filter(i=>i.prio==='Urgente'),r=a.filter(i=>i.prio!=='Urgente'),res=db.incidencias.filter(i=>i.com===id&&i.estado==='Resuelta').reverse();
    const ronda=db.rondas.filter(x=>x.com===id).map(x=>x.fecha).sort().pop();
    h+=`<div class="two"><button class="pri wide" data-a="camara">Sacar foto</button><button class="wide" data-a="inc">+ Anotar defecto</button></div>
    ${u.length?`<h2 style="color:var(--bad)">Urgentes (${u.length})</h2>${await lista(u,'')}`:''}
    <h2>Pendientes (${r.length})</h2>${await lista(r,'Nada más pendiente.')}
    <p class="muted">Último check: ${ronda?fecha(ronda):'ninguno'}</p>
    <details><summary>Resueltos (${res.length})</summary>${await lista(res,'Todavía ninguno.')}</details>
    <button class="wide" data-a="editCom">Editar nombre y dirección</button>`;
  }else if(tab==='material'){
    const de=tp=>db.material.filter(m=>m.com===id&&m.tipo===tp);
    const fila=m=>`<button class="card" data-mat="${m.id}"><div class="row"><div class="grow"><b>${esc(m.nombre)}</b>${m.tipo==='pedir'?`<div><span class="tag ${m.pedido?'warn':'bad'}">${m.pedido?'Pedido':'Solicitado, sin pedir'}</span></div>`:''}</div><span class="cant">${esc(m.cant)} <small>${esc(m.unidad)}</small></span></div></button>`;
    h+=`<h2>En el lugar de trabajo</h2>${de('stock').map(fila).join('')||'<p class="muted">Sin material anotado.</p>'}
    <button class="wide" data-a="matStock">+ Añadir material actual</button>
    <h2>Pedido o solicitado</h2>${de('pedir').map(fila).join('')||'<p class="muted">Nada.</p>'}
    <button class="pri wide" data-a="matPedir">+ Solicitar material</button>
    ${de('pedir').some(m=>!m.pedido)?'<button class="wide" data-a="enviarPedido">Enviar solicitud (WhatsApp, correo…)</button>':''}`;
  }else if(tab==='partes'){
    const a=db.partes.filter(p=>p.com===id).sort((x,y)=>y.fecha.localeCompare(x.fecha));
    h+='<button class="pri wide" data-a="parte">+ Rellenar parte de trabajo</button>'+(abiertas(id).length?'<button class="wide" data-a="informe">Enviar informe de defectos</button>':'')+'<h2>Partes guardados</h2>'
     +(a.map(p=>`<button class="card" data-parte="${p.id}"><div class="row"><b class="grow">Nº ${esc(p.num)} · ${fecha(p.fecha)}</b><span class="muted">${hm(mins(p.ini,p.fin,p.desc))}</span></div><div class="muted">${esc(p.conceptos.map(x=>x.texto).join(' · '))}</div></button>`).join('')||'<p class="muted">Sin partes.</p>');
  }else{
    const en=enMarcha();
    h+=`<div class="card"><div class="hora">${en&&en.com===id?en.ini:'--:--'}</div><p class="muted" style="text-align:center;margin-bottom:10px">${en&&en.com===id?'Entrada fichada. Falta la salida.':'Sin fichaje abierto aquí.'}</p>
    ${en&&en.com===id?'<button class="pri wide" data-a="salida">Fichar SALIDA</button>':en?`<p class="muted">Tienes un fichaje abierto en ${esc(com(en.com).nombre)}.</p>`:'<button class="pri wide" data-a="entrada">Fichar ENTRADA</button>'}
    <button class="wide" data-a="hora">+ Añadir horas a mano</button></div>`+resumenHoras(id);
  }
  return h;
}
function resumenHoras(id,mes){
  const a=db.horas.filter(h=>(!id||h.com===id)&&(!mes||h.fecha.startsWith(mes))).sort((x,y)=>(y.fecha+y.ini).localeCompare(x.fecha+x.ini));
  if(!a.length)return'<p class="muted">Sin horas registradas.</p>';
  const meses=[...new Set(a.map(h=>h.fecha.slice(0,7)))];
  return meses.map(m=>{const l=a.filter(h=>h.fecha.startsWith(m));
    return `<h2>${m.split('-').reverse().join('-')} · ${hm(l.reduce((s,h)=>s+mins(h.ini,h.fin,h.desc),0))}</h2>`+l.map(h=>`<button class="card" data-hora="${h.id}"><div class="row"><div class="grow"><b>${fecha(h.fecha)}</b> ${h.ini}–${h.fin||'…'}<div class="muted">${id?'':esc(com(h.com).nombre)+' · '}${h.parte?'Del parte':esc(h.nota||'')}</div></div><b>${h.fin?hm(mins(h.ini,h.fin,h.desc)):'abierta'}</b></div></button>`).join('')}).join('');
}
function vHoras(){
  const m=hoy().slice(0,7),en=enMarcha();
  const tot=db.comunidades.map(c=>{const t=db.horas.filter(h=>h.com===c.id&&h.fecha.startsWith(m)).reduce((s,h)=>s+mins(h.ini,h.fin,h.desc),0);
    return `<a class="card" href="#c/${c.id}/fichaje"><div class="row"><span class="grow">${esc(c.nombre)}</span><b>${hm(t)}</b></div></a>`}).join('');
  cabecera('Fichaje','#hoy');
  return `<div class="card" style="margin-top:12px">${en?`<div class="hora">${en.ini}</div><p class="muted" style="text-align:center;margin-bottom:10px">Entrada en ${esc(com(en.com).nombre)}</p><button class="pri wide" data-a="salida">Fichar SALIDA</button>`
    :`<label style="margin-top:0">Comunidad</label><select id="fiCom">${optsCom()}</select><button class="pri wide" data-a="entradaGen" style="margin-top:10px">Fichar ENTRADA</button>`}</div>
  <h2>Horas mensuales por comunidad</h2>${tot}<h2>Detalle</h2>${resumenHoras(null)}`;
}
function vAjustes(){
  cabecera('Ajustes','#hoy');const a=db.ajustes;
  return `<label for="aOf">Tu nombre (sale en los partes)</label><input id="aOf" value="${esc(a.oficial)}">
  <label for="aEm">Empresa (opcional)</label><input id="aEm" value="${esc(a.empresa)}">
  <button class="pri wide" data-a="ajustes" style="margin-top:12px">Guardar</button>
  <button class="wide" data-a="salirSesion">Salir</button>
  <h2>Copia de seguridad</h2><p class="muted">Los datos están solo en este móvil. Última copia: ${a.ultimaCopia?fecha(a.ultimaCopia):'nunca'}.</p>
  <button class="pri wide" data-a="exportar">Guardar copia (con fotos)</button>
  <label for="imp">Restaurar una copia</label><input type="file" id="imp" accept=".json,application/json">
  <p class="muted" style="margin-top:20px">Versión ${VERSION}</p>`;
}

async function pintar(){
  const [v,id,tab]=(location.hash.slice(1)||'hoy').split('/');
  comActual=null;
  if(!usuario){$('#main').innerHTML=vLogin();$('#login').onsubmit=e=>{e.preventDefault();usuario=$('#lUsu').value.trim();if(!usuario)return;try{sessionStorage.setItem('mto-usuario',usuario)}catch{}location.hash='#hoy';pintar()};return}
  const h=v==='c'?await vCom(id,tab):v==='horas'?vHoras():v==='control'?await vControl():v==='material'?vMaterial():v==='comunidades'?vComunidades():v==='partes'?vPartes():v==='urgentes'||v==='pendientes'?await vLista(v):v==='pedido'?vPedido():v==='ajustes'?vAjustes():vHoy();
  $('#main').innerHTML=h;
  const i=$('#imp');if(i)i.onchange=()=>importar(i.files[0]);
}

/* ---------- formularios ---------- */
function abrirModal(titulo,cuerpo){
  $('#box').innerHTML=`<div class="row" style="margin-bottom:6px"><h2 class="grow" style="margin:0">${esc(titulo)}</h2><button type="button" class="volver" data-a="cerrar">Volver</button></div>${cuerpo}`;
  $('#modal').style.display='block';$('#modal').scrollTop=0;
}
const cerrar=()=>{$('#modal').style.display='none';$('#box').innerHTML=''};
const botones=(borrar)=>`<button type="submit" class="pri wide" style="margin-top:16px">Guardar</button>${borrar?'<button type="button" class="wide danger" id="borrar">Borrar</button>':''}`;
function alGuardar(fn,borrar){
  $('#box form').onsubmit=async e=>{e.preventDefault();const b=$('[type=submit]',e.target);b.disabled=true;
    try{if(await fn()===false){b.disabled=false;return}await guardar();cerrar();await pintar();toast('Guardado')}catch(err){b.disabled=false;console.error(err)}};
  if($('#borrar'))$('#borrar').onclick=async()=>{if(!confirm('¿Borrar definitivamente?'))return;await borrar();await guardar();cerrar();pintar()};
}
function comprimir(file){return new Promise((ok,ko)=>{const u=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const k=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.72))};
  im.onerror=()=>{URL.revokeObjectURL(u);ko()};im.src=u})}

async function formInc(id,pre={}){
  const o=db.incidencias.find(x=>x.id===id);
  const i=o||{com:comActual||db.comunidades[0].id,zona:ZONAS[0],gremio:GREMIOS[0],prio:'Normal',estado:'Detectada',desc:'',notas:'',fecha:hoy(),...pre};
  const nuevas={antes:pre.foto||null,despues:null};delete i.foto;
  const caja=async(k,n)=>{const f=nuevas[k]||await foto(i[k]);return `<div><label>Foto ${n}</label><div class="foto" id="p-${k}">${f?`<img src="${f}" alt="Foto ${n}">`:'Sin foto'}</div>
    <div class="pick"><label>Cámara<input type="file" accept="image/*" capture="environment" data-k="${k}"></label><label>Galería<input type="file" accept="image/*" data-k="${k}"></label></div></div>`};
  abrirModal(o?'Incidencia':'Nueva incidencia',`<form>
  <label>Comunidad</label><select id="fCom">${optsCom(i.com)}</select>
  <label>Qué hay que hacer</label><textarea id="fDesc" required>${esc(i.desc)}</textarea>
  <div class="two"><div><label>Zona</label><select id="fZona">${opts(ZONAS,i.zona)}</select></div><div><label>Gremio</label><select id="fGre">${opts(GREMIOS,i.gremio)}</select></div>
  <div><label>Prioridad</label><select id="fPri">${opts(PRIOS,i.prio)}</select></div><div><label>Estado</label><select id="fEst">${opts(ESTADOS,i.estado)}</select></div></div>
  <div class="two">${await caja('antes','antes')}${await caja('despues','después')}</div>
  <label>Notas</label><textarea id="fNot">${esc(i.notas)}</textarea>
  ${o?'<button type="button" class="wide" id="enviar" style="margin-top:12px">Enviar aviso con fotos</button>':''}
  ${botones(!!o)}</form>`);
  $$('#box input[type=file]').forEach(inp=>inp.onchange=async()=>{if(!inp.files[0])return;
    try{const d=await comprimir(inp.files[0]);const k=inp.dataset.k;nuevas[k]=d;$('#p-'+k).innerHTML=`<img src="${d}" alt="Foto">`}catch{alert('No se ha podido leer la foto.')}});
  alGuardar(async()=>{
    const d={...i,id:i.id||uid(),com:$('#fCom').value,desc:$('#fDesc').value.trim(),zona:$('#fZona').value,gremio:$('#fGre').value,prio:$('#fPri').value,estado:$('#fEst').value,notas:$('#fNot').value.trim()};
    if(!d.desc){alert('Escribe qué hay que hacer.');return false}
    for(const k of['antes','despues'])if(nuevas[k]){await quitaFoto(d[k]);d[k]=await ponFoto(nuevas[k])}
    if(o)Object.assign(o,d);else db.incidencias.push(d);
  },async()=>{await quitaFoto(o.antes,o.despues);db.incidencias=db.incidencias.filter(x=>x!==o)});
  if(o){const listas=[];for(const [k,n] of[['antes','antes'],['despues','despues']]){const f=await foto(o[k]);if(f)listas.push(aArchivo(f,n+'.jpg'))}
    if($('#enviar'))$('#enviar').onclick=()=>compartir(`${com(o.com).nombre} · ${o.zona}\n${o.gremio} · ${o.prio} · ${o.estado}\n${o.desc}${o.notas?'\n'+o.notas:''}`,listas)}
}

function firma(id,previa){
  const c=$('#'+id),x=c.getContext('2d');c.width=600;c.height=260;let d=false;c.dataset.v=previa||'';
  if(previa){const im=new Image();im.onload=()=>x.drawImage(im,0,0);im.src=previa}
  x.lineWidth=3;x.lineCap='round';x.strokeStyle='#10246b';
  const p=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*260/r.height]};
  c.onpointerdown=e=>{d=true;c.setPointerCapture(e.pointerId);x.beginPath();x.moveTo(...p(e))};
  c.onpointermove=e=>{if(d){x.lineTo(...p(e));x.stroke()}};
  c.onpointerup=c.onpointercancel=()=>{if(d){d=false;c.dataset.v=c.toDataURL()}};
  $(`[data-limpia="${id}"]`).onclick=()=>{x.clearRect(0,0,600,260);c.dataset.v=''};
}
function formParte(id){
  const o=db.partes.find(x=>x.id===id);const c=o?o.com:comActual;
  const sig=String(db.partes.reduce((m,p)=>Math.max(m,parseInt(p.num,10)||0),0)+1).padStart(6,'0');
  const p=o||{num:sig,com:c,direccion:com(c).direccion,oficial:db.ajustes.oficial,ayudante:'',fecha:hoy(),ini:'08:00',fin:'16:00',desc:0,conceptos:[{cant:'',texto:''}],obs:'',f1:'',f2:''};
  const linea=k=>`<div class="concepto"><input value="${esc(k.cant)}" aria-label="Cantidad"><textarea placeholder="Concepto de trabajo" aria-label="Concepto">${esc(k.texto)}</textarea></div>`;
  abrirModal('Parte de trabajo',`<form><div class="hoja">
  <div class="tit"><span>PARTE DE TRABAJO</span><span class="row">Nº <input id="pNum" value="${esc(p.num)}" required aria-label="Número"></span></div>
  <div class="sec"><label>Cliente</label><select id="pCom">${optsCom(p.com)}</select>
  <label>Dirección de trabajo</label><input id="pDir" value="${esc(p.direccion)}">
  <div class="two"><div><label>Oficial</label><input id="pOfi" value="${esc(p.oficial)}"></div><div><label>Ayudante</label><input id="pAyu" value="${esc(p.ayudante)}"></div></div></div>
  <div class="sec"><div class="two"><div><label>Fecha</label><input type="date" id="pFec" value="${p.fecha}" required></div><div><label>Descanso (min)</label><input type="number" min="0" id="pDes" value="${+p.desc||0}"></div>
  <div><label>Hora comienzo</label><input type="time" id="pIni" value="${p.ini}"></div><div><label>Hora final</label><input type="time" id="pFin" value="${p.fin}"></div></div></div>
  <div class="sec"><div class="concepto"><label>Cantidad</label><label>Conceptos de trabajo</label></div><div id="lineas">${p.conceptos.map(linea).join('')}</div><button type="button" id="mas">+ Línea</button></div>
  <div class="sec"><label>Observaciones</label><textarea id="pObs">${esc(p.obs)}</textarea></div>
  <div class="sec"><label>Firma personal <button type="button" data-limpia="s1">Borrar</button></label><canvas class="firma" id="s1"></canvas>
  <label>Firma cliente <button type="button" data-limpia="s2">Borrar</button></label><canvas class="firma" id="s2"></canvas></div></div>
  ${o?'<button type="button" class="wide" id="enviar">Enviar parte como imagen</button>':''}
  ${botones(!!o)}</form>`);
  $('#mas').onclick=()=>$('#lineas').insertAdjacentHTML('beforeend',linea({cant:'',texto:''}));
  firma('s1',p.f1);firma('s2',p.f2);
  if(o)$('#enviar').onclick=async()=>compartir('Parte de trabajo '+o.num,[await imagenParte(o)]);
  alGuardar(()=>{
    const d={...p,id:p.id||uid(),num:$('#pNum').value.trim(),fecha:$('#pFec').value,com:$('#pCom').value,direccion:$('#pDir').value,oficial:$('#pOfi').value,ayudante:$('#pAyu').value,ini:$('#pIni').value,fin:$('#pFin').value,desc:+$('#pDes').value||0,obs:$('#pObs').value,f1:$('#s1').dataset.v,f2:$('#s2').dataset.v,
      conceptos:$$('#lineas .concepto').map(l=>({cant:$('input',l).value.trim(),texto:$('textarea',l).value.trim()})).filter(k=>k.texto||k.cant)};
    if(!d.conceptos.length){alert('Añade al menos un concepto de trabajo.');return false}
    let h=db.horas.find(x=>x.parte===d.id);
    if(d.ini&&d.fin){const n={id:h?h.id:uid(),parte:d.id,com:d.com,fecha:d.fecha,ini:d.ini,fin:d.fin,desc:d.desc,nota:''};
      if(solapa(n)&&!confirm('Estas horas pisan otro registro del mismo día. ¿Guardar igualmente y contarlas las dos veces?'))return false;
      if(h)Object.assign(h,n);else db.horas.push(n)}
    else if(h)db.horas=db.horas.filter(x=>x!==h);
    if(o)Object.assign(o,d);else db.partes.push(d);
  },()=>{db.partes=db.partes.filter(x=>x!==o);db.horas=db.horas.filter(x=>x.parte!==o.id)});
}
function formHora(id){
  const o=db.horas.find(x=>x.id===id);
  if(o&&o.parte)return formParte(o.parte);
  const h=o||{com:comActual,fecha:hoy(),ini:'08:00',fin:'16:00',desc:0,nota:''};
  abrirModal('Registro de horas',`<form><label>Comunidad</label><select id="hCom">${optsCom(h.com)}</select>
  <label>Fecha</label><input type="date" id="hFec" value="${h.fecha}" required>
  <div class="two"><div><label>Entrada</label><input type="time" id="hIni" value="${h.ini}" required></div><div><label>Salida</label><input type="time" id="hFin" value="${h.fin}" required></div></div>
  <label>Descanso (minutos)</label><input type="number" min="0" id="hDes" value="${+h.desc||0}"><label>Nota</label><input id="hNot" value="${esc(h.nota)}">${botones(!!o)}</form>`);
  alGuardar(()=>{const d={...h,id:h.id||uid(),com:$('#hCom').value,fecha:$('#hFec').value,ini:$('#hIni').value,fin:$('#hFin').value,desc:+$('#hDes').value||0,nota:$('#hNot').value};
    if(solapa(d)&&!confirm('Estas horas pisan otro registro del mismo día. ¿Guardar igualmente?'))return false;
    if(o)Object.assign(o,d);else db.horas.push(d)},()=>{db.horas=db.horas.filter(x=>x!==o)});
}
function formMat(id,tipo){
  const o=db.material.find(x=>x.id===id);const m=o||{com:comActual,tipo,nombre:'',cant:1,unidad:'ud',pedido:false};
  abrirModal(m.tipo==='pedir'?'Material a pedir':'Material existente',`<form><label>Material</label><input id="mNom" value="${esc(m.nombre)}" required>
  <div class="two"><div><label>Cantidad</label><input type="number" min="0" step="any" id="mCan" value="${esc(m.cant)}" required></div><div><label>Unidad</label><select id="mUni">${opts(['ud','m','m²','l','kg','caja','saco','rollo','bote'],m.unidad)}</select></div></div>
  ${m.tipo==='pedir'?`<label>Situación</label><select id="mSit"><option value="">Sin pedir</option><option value="1" ${m.pedido?'selected':''}>Pedido</option></select>${o?'<button type="button" class="wide" id="recibido" style="margin-top:12px">Recibido: pasar a existente</button>':''}`:''}
  ${botones(!!o)}</form>`);
  const leer=()=>({...m,id:m.id||uid(),nombre:$('#mNom').value.trim(),cant:$('#mCan').value,unidad:$('#mUni').value,pedido:!!$('#mSit')?.value});
  alGuardar(()=>{const d=leer();if(!d.nombre){alert('Escribe el material.');return false}if(o)Object.assign(o,d);else db.material.push(d)},()=>{db.material=db.material.filter(x=>x!==o)});
  if($('#recibido'))$('#recibido').onclick=async()=>{Object.assign(o,leer(),{tipo:'stock',pedido:false});await guardar();cerrar();pintar();toast('Pasado a existente')};
}
function formRonda(){
  const c=comActual,res={};
  abrirModal('Check · '+com(c).nombre,ZONAS.slice(0,-1).map((z,n)=>`<div class="card"><b>${esc(z)}</b><div class="two" style="margin-top:8px"><button type="button" data-ok="${n}">Revisado, OK</button><button type="button" data-def="${n}">Defecto + foto</button></div></div>`).join('')
   +'<p class="muted">Las zonas que no existan en esta comunidad, déjalas sin marcar.</p><button type="button" class="pri wide" id="finR">Terminar check</button>');
  $$('#box [data-ok]').forEach(b=>b.onclick=()=>{res[b.dataset.ok]='ok';b.classList.add('pri')});
  $('#finR').onclick=async()=>{if(!Object.keys(res).length){alert('Marca al menos una zona.');return}db.rondas.push({id:uid(),com:c,fecha:hoy(),zonas:Object.keys(res).map(n=>ZONAS[n])});await guardar();cerrar();pintar();toast('Check guardado')};
  $$('#box [data-def]').forEach(b=>b.onclick=async()=>{
    // el defecto se abre encima y al guardarlo o cerrarlo se vuelve a la ronda
    const box=$('#box'),previo=document.createDocumentFragment();previo.append(...box.childNodes);
    volver=()=>{box.replaceChildren(previo);$('#modal').style.display='block';volver=null};
    res[b.dataset.def]='def';b.classList.add('pri');
    await formInc(null,{com:c,zona:ZONAS[b.dataset.def]});
  });
}
let volver=null;
function formCom(id){
  const o=db.comunidades.find(x=>x.id===id);
  abrirModal(o?'Editar comunidad':'Nueva comunidad',`<form><label>Nombre</label><input id="cNom" value="${esc(o?.nombre)}" required><label>Dirección</label><input id="cDir" value="${esc(o?.direccion)}">${botones(false)}</form>`);
  alGuardar(()=>{const d={nombre:$('#cNom').value.trim(),direccion:$('#cDir').value.trim()};if(!d.nombre)return false;
    if(o)Object.assign(o,d);else db.comunidades.push({id:uid(),color:COLORES[db.comunidades.length%5],...d})});
}

function formNota(id){
  const o=db.notas.find(x=>x.id===id);
  abrirModal(o?'Nota':'Nueva nota',`<form><label>Texto</label><textarea id="nTxt" required>${esc(o?.texto)}</textarea>${botones(!!o)}</form>`);
  alGuardar(()=>{const texto=$('#nTxt').value.trim();if(!texto)return false;if(o)o.texto=texto;else db.notas.push({id:uid(),texto,fecha:hoy()})},()=>{db.notas=db.notas.filter(x=>x!==o)});
}
function sacarFoto(){
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.capture='environment';const c=comActual;
  inp.onchange=async()=>{if(!inp.files[0])return;try{await formInc(null,{com:c,foto:await comprimir(inp.files[0])})}catch{alert('No se ha podido leer la foto.')}};
  inp.click();
}
async function informe(){
  const a=abiertas(comActual),files=[];
  for(const[n,i]of a.entries()){const f=await foto(i.antes);if(f)files.push(aArchivo(f,`defecto-${n+1}.jpg`))}
  compartir(`Informe de defectos · ${com(comActual).nombre} · ${fecha(hoy())}\n`+a.map((i,n)=>`${n+1}. [${i.prio}] ${i.desc} (${i.zona}, ${i.gremio}) - ${i.estado}`).join('\n'),files);
}

/* ---------- enviar, copia y restaurar ---------- */
function aArchivo(dataUrl,nombre){const[h,b]=dataUrl.split(','),bin=atob(b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new File([u],nombre,{type:h.slice(5,h.indexOf(';'))})}
function descargar(f){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function compartir(texto,files=[]){
  try{
    if(files.length&&navigator.canShare?.({files}))await navigator.share({text:texto,files});
    else if(!files.length&&navigator.share)await navigator.share({text:texto});
    else if(files.length){files.forEach(descargar);toast('Descargado. Adjúntalo a mano.')}
    else{await navigator.clipboard.writeText(texto);toast('Texto copiado')}
    return true;
  }catch(e){if(e.name!=='AbortError')alert('No se ha podido compartir.');return false}
}
const cargaImg=s=>new Promise(ok=>{if(!s)return ok(null);const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=s});
async function imagenParte(p){
  const W=1240,c=document.createElement('canvas'),x=c.getContext('2d');
  const corta=(t,max)=>{const out=[];for(const par of String(t).split('\n')){let l='';for(let w of par.split(' ')){
      while(x.measureText(w).width>max){let n=w.length;while(n>1&&x.measureText(w.slice(0,n)).width>max)n--;if(l){out.push(l);l=''}out.push(w.slice(0,n));w=w.slice(n)}
      const s=l?l+' '+w:w;if(x.measureText(s).width>max){out.push(l);l=w}else l=s}out.push(l)}return out};
  x.font='28px sans-serif';
  const filas=p.conceptos.flatMap(k=>corta(k.texto,940).map((t,n)=>[n?'':k.cant,t])),obs=corta(p.obs||'',1100);
  const nF=Math.max(14,filas.length),nO=Math.max(3,obs.length),yT=470,yO=yT+50+nF*46,yS=yO+60+nO*40;
  c.width=W;c.height=yS+260;x.fillStyle='#fff';x.fillRect(0,0,W,c.height);x.strokeStyle='#222';x.lineWidth=2;x.fillStyle='#111';
  const t=(s,a,b,f='28px',m=1100)=>{x.font=f+' sans-serif';x.fillText(s,a,b,m)},caja=(a,b,w,h)=>x.strokeRect(a,b,w,h);
  caja(40,40,1160,110);t(db.ajustes.empresa,60,108,'bold 30px',340);t('PARTE DE TRABAJO',440,110,'bold 42px',450);t('Nº '+p.num,930,110,'bold 38px',255);
  caja(40,150,1160,270);
  [['Cliente',com(p.com).nombre],['Dirección',p.direccion],['Oficial',p.oficial],['Ayudante',p.ayudante]].forEach(([k,v],n)=>t(k+': '+(v||''),60,205+n*62,'28px',760));
  [['Fecha',fecha(p.fecha)],['Comienzo',p.ini],['Final',p.fin],['Descanso',(p.desc||0)+' min']].forEach(([k,v],n)=>t(k+': '+v,880,205+n*62,'28px',300));
  caja(40,yT-30,1160,nF*46+80);t('CANTIDAD',52,yT+10,'bold 22px');t('CONCEPTOS DE TRABAJO',500,yT+10,'bold 24px');
  for(let n=0;n<=nF;n++){x.beginPath();x.moveTo(40,yT+30+n*46);x.lineTo(1200,yT+30+n*46);x.stroke()}
  x.beginPath();x.moveTo(200,yT-30);x.lineTo(200,yT+50+nF*46);x.stroke();
  filas.forEach(([k,v],n)=>{t(k,60,yT+64+n*46,'28px',130);t(v,220,yT+64+n*46,'28px',960)});
  t('OBSERVACIONES:',52,yO+36,'bold 22px');obs.forEach((l,n)=>t(l,60,yO+80+n*40));
  caja(40,yS,580,220);caja(620,yS,580,220);t('Firma personal:',52,yS+32,'bold 22px');t('Firma cliente:',632,yS+32,'bold 22px');
  const[a,b]=await Promise.all([cargaImg(p.f1),cargaImg(p.f2)]);
  if(a)x.drawImage(a,110,yS+35,415,180);if(b)x.drawImage(b,690,yS+35,415,180);
  return aArchivo(c.toDataURL('image/jpeg',.9),'parte-'+String(p.num).replace(/\W/g,'')+'.jpg');
}
let copiaLista=null;
async function exportar(){
  // primer toque prepara el archivo y el segundo lo envía (iPhone exige un toque reciente)
  if(!copiaLista){const fotos={};for(const i of db.incidencias)for(const id of[i.antes,i.despues])if(id)fotos[id]=await foto(id);
    copiaLista=new File([JSON.stringify({app:'mantenimiento',db,fotos})],`copia-mantenimiento-${hoy()}.json`,{type:'application/json'});
    const b=$('[data-a=exportar]');b.textContent='Copia preparada: tocar para guardarla';return}
  const f=copiaLista;
  if(navigator.canShare?.({files:[f]})){if(!await compartir('Copia de seguridad',[f]))return}else descargar(f);
  copiaLista=null;db.ajustes.ultimaCopia=hoy();await guardar();pintar();
}
async function importar(file){
  if(!file)return;
  try{const d=JSON.parse(await file.text());
    if(d.app!=='mantenimiento'||!['comunidades','incidencias','partes','horas','material','rondas'].every(k=>Array.isArray(d.db?.[k])))throw 0;
    if(!confirm('Se sustituirán TODOS los datos de este móvil por los de la copia. ¿Continuar?'))return;
    const t=idb.transaction(['kv','fotos'],'readwrite');t.objectStore('fotos').clear();
    for(const[k,v]of Object.entries(d.fotos||{}))if(String(v).startsWith('data:image/jpeg;base64,'))t.objectStore('fotos').put(v,k);
    d.db.notas||=[];t.objectStore('kv').put(d.db,'db');await done(t);db=d.db;location.hash='#hoy';pintar();toast('Copia restaurada');
  }catch{alert('El archivo no es una copia válida. No se ha cambiado nada.')}
}

/* ---------- eventos ---------- */
const acciones={
  cerrar:()=>{if(volver)volver();else cerrar()},
  inc:()=>formInc(),ronda:formRonda,parte:()=>formParte(),hora:()=>formHora(),
  matPedir:()=>formMat(null,'pedir'),matStock:()=>formMat(null,'stock'),
  nuevaCom:()=>formCom(),editCom:()=>formCom(comActual),
  entrada:async()=>{db.horas.push({id:uid(),com:comActual,fecha:hoy(),ini:ahora(),fin:'',desc:0,nota:''});await guardar();pintar()},
  salida:async()=>{const h=db.horas.find(x=>x.ini&&!x.fin);h.fin=ahora();await guardar();pintar();toast('Salida registrada: '+hm(mins(h.ini,h.fin,h.desc)))},
  enviarPedido:()=>compartir(`Pedido de material · ${com(comActual).nombre} · ${fecha(hoy())}\n`+db.material.filter(m=>m.com===comActual&&m.tipo==='pedir'&&!m.pedido).map(m=>`- ${m.cant} ${m.unidad} ${m.nombre}`).join('\n')),
  ajustes:async()=>{db.ajustes.oficial=$('#aOf').value.trim();db.ajustes.empresa=$('#aEm').value.trim();await guardar();toast('Guardado')},
  exportar,nota:()=>formNota(),nueva:formNueva,salirSesion:()=>{usuario='';try{sessionStorage.removeItem('mto-usuario')}catch{}pintar()},
  parteGen:()=>{comActual=$('#paCom').value;formParte()},
  entradaGen:async()=>{comActual=$('#fiCom').value;await acciones.entrada()},camara:sacarFoto,informe
};
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a],[data-inc],[data-parte],[data-hora],[data-mat],[data-nota]');if(!b)return;
  const d=b.dataset;
  if(d.a)return acciones[d.a]();
  if(d.inc)formInc(d.inc);else if(d.parte)formParte(d.parte);else if(d.hora)formHora(d.hora);else if(d.mat)formMat(d.mat);else if(d.nota)formNota(d.nota);
});
// al guardar un defecto abierto desde la ronda se recupera la ronda
new MutationObserver(()=>{if(volver&&$('#modal').style.display==='none')volver()}).observe($('#modal'),{attributes:true,attributeFilter:['style']});
window.addEventListener('hashchange',()=>{volver=null;copiaLista=null;cerrar();pintar()});
abrir().then(pintar).then(()=>{
  navigator.storage?.persist?.();
  if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');
}).catch(e=>{console.error(e);$('#main').innerHTML='<p>No se puede abrir el almacenamiento del navegador. No uses el modo incógnito.</p>'});
