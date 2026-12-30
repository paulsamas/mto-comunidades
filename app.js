'use strict';
const VERSION='0.1';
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
  comunidades:COLORES.map((c,i)=>({id:'c'+(i+1),nombre:'Comunidad '+(i+1),direccion:'',color:c})),
  incidencias:[],partes:[],horas:[],material:[],rondas:[]}}
async function abrir(){
  const o=indexedDB.open('mantenimiento',1);
  o.onupgradeneeded=()=>{o.result.createObjectStore('kv');o.result.createObjectStore('fotos')};
  idb=await req(o);
  db=await req(store('kv').get('db'));
  if(!db){db=nuevaDB();await guardar()}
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
function cabecera(t,atras){$('#head').innerHTML=(atras?`<a href="${atras}" aria-label="Atrás">‹</a>`:'')+`<h1>${esc(t)}</h1>`}
async function tarjetaInc(i,conCom){
  const f=await foto(i.antes);const c=com(i.com);
  return `<button class="card" style="--c:${c.color}" data-inc="${i.id}"><div class="row">
   <div class="grow"><span class="tag ${i.prio==='Urgente'?'bad':''}">${esc(i.prio)}</span><span class="tag ${i.estado==='Resuelta'?'ok':i.estado==='Esperando material'?'warn':''}">${esc(i.estado)}</span>
   <div><b>${esc(i.desc)}</b></div><div class="muted">${conCom?esc(c.nombre)+' · ':''}${esc(i.zona)} · ${esc(i.gremio)} · ${fecha(i.fecha)}</div></div>
   ${f?`<img class="mini" src="${f}" alt="">`:''}</div></button>`;
}
const lista=async(a,conCom,vacio)=>a.length?(await Promise.all(a.map(i=>tarjetaInc(i,conCom)))).join(''):`<p class="muted">${vacio}</p>`;

async function vHoy(){
  cabecera('Hoy · '+fecha(hoy()));
  const ab=abiertas(),urg=ab.filter(i=>i.prio==='Urgente').length;
  const pedir=db.material.filter(m=>m.tipo==='pedir'&&!m.pedido).length;
  const min=db.horas.filter(h=>h.fecha===hoy()).reduce((s,h)=>s+mins(h.ini,h.fin,h.desc),0);
  const u=db.ajustes.ultimaCopia||db.ajustes.desde;
  const vieja=(Date.parse(hoy())-Date.parse(u))/864e5>=7;
  const enMarcha=db.horas.find(h=>h.ini&&!h.fin);
  return `${vieja?'<a class="card" style="--c:#c22b2b" href="#ajustes"><b>Haz una copia de seguridad</b><div class="muted">Hace 7 días o más que no guardas una.</div></a>':''}
  ${enMarcha?`<a class="card" style="--c:#ffd60a" href="#c/${enMarcha.com}/horas"><b>Jornada en marcha: ${esc(com(enMarcha.com).nombre)}</b><div class="muted">Entrada ${enMarcha.ini} · ${fecha(enMarcha.fecha)}</div></a>`:''}
  <div class="stats"><div class="stat"><b style="color:var(--bad)">${urg}</b>Urgentes</div><div class="stat"><b>${ab.length}</b>Pendientes</div><div class="stat"><b>${pedir}</b>Por pedir</div></div>
  <p class="muted" style="margin-top:8px">Horas registradas hoy: <b>${hm(min)}</b></p>
  <h2>Comunidades</h2>${tarjetasCom()}
  <h2>Pendiente, por prioridad</h2>${await lista(ab,true,'Nada pendiente. Usa + para anotar un defecto.')}`;
}
function tarjetasCom(){return db.comunidades.map(c=>{const a=abiertas(c.id),u=a.filter(i=>i.prio==='Urgente').length;
  return `<a class="card" style="--c:${c.color}" href="#c/${c.id}/pendientes"><div class="row"><div class="grow"><b>${esc(c.nombre)}</b><div class="muted">${esc(c.direccion)}</div></div>
  <span class="tag ${u?'bad':a.length?'warn':'ok'}">${u?u+' urgente'+(u>1?'s':''):a.length?a.length+' pend.':'Al día'}</span></div></a>`}).join('')}
function vComunidades(){cabecera('Comunidades');return tarjetasCom()+'<button class="wide" data-a="nuevaCom">+ Nueva comunidad</button>'}

async function vCom(id,tab){
  const c=db.comunidades.find(x=>x.id===id);if(!c){location.hash='#comunidades';return''}
  comActual=id;cabecera(c.nombre,'#comunidades');
  const t=[['pendientes','Pendientes'],['partes','Partes'],['horas','Horas'],['material','Material']];
  let h=`<div class="tabs">${t.map(([k,n])=>`<a class="${k===tab?'on':''}" href="#c/${id}/${k}">${n}</a>`).join('')}</div>`;
  if(tab==='pendientes'){
    const r=db.rondas.filter(x=>x.com===id).map(x=>x.fecha).sort().pop();
    h+=`<button class="pri wide" data-a="ronda">Hacer ronda de revisión</button><p class="muted">Última ronda: ${r?fecha(r):'ninguna'}</p>
    <button class="wide" data-a="inc">+ Anotar defecto o reparación</button>
    <h2>Pendientes</h2>${await lista(abiertas(id),false,'Sin pendientes.')}
    <h2>Resueltas</h2>${await lista(db.incidencias.filter(i=>i.com===id&&i.estado==='Resuelta').reverse(),false,'Todavía ninguna.')}
    <button class="wide" data-a="editCom">Editar nombre y dirección</button>`;
  }else if(tab==='partes'){
    const a=db.partes.filter(p=>p.com===id).sort((x,y)=>y.fecha.localeCompare(x.fecha));
    h+='<button class="pri wide" data-a="parte">+ Nuevo parte de trabajo</button>'+(a.map(p=>`<button class="card" style="--c:${c.color}" data-parte="${p.id}"><b>Nº ${esc(p.num)} · ${fecha(p.fecha)}</b> <span class="muted">${hm(mins(p.ini,p.fin,p.desc))}</span><div class="muted">${esc(p.conceptos.map(x=>x.texto).join(' · '))}</div></button>`).join('')||'<p class="muted">Sin partes.</p>');
  }else if(tab==='horas'){
    const en=db.horas.find(x=>x.ini&&!x.fin);
    h+=en&&en.com===id?`<button class="pri wide" data-a="salida">Marcar SALIDA (entrada ${en.ini})</button>`
      :en?`<p class="muted">Tienes una jornada abierta en ${esc(com(en.com).nombre)}.</p>`:'<button class="pri wide" data-a="entrada">Marcar ENTRADA ahora</button>';
    h+='<button class="wide" data-a="hora">+ Añadir horas a mano</button>'+resumenHoras(id);
  }else{
    const s=db.material.filter(m=>m.com===id&&m.tipo==='stock'),p=db.material.filter(m=>m.com===id&&m.tipo==='pedir');
    const fila=m=>`<button class="card" style="--c:${c.color}" data-mat="${m.id}"><div class="row"><div class="grow"><b>${esc(m.nombre)}</b></div>${m.tipo==='pedir'?`<span class="tag ${m.pedido?'warn':'bad'}">${m.pedido?'Pedido':'Sin pedir'}</span>`:''}<span class="tag">${esc(m.cant)} ${esc(m.unidad)}</span></div></button>`;
    h+=`<h2>Hace falta pedir</h2>${p.map(fila).join('')||'<p class="muted">Nada.</p>'}
    <button class="pri wide" data-a="matPedir">+ Añadir a pedir</button>
    ${p.some(m=>!m.pedido)?'<button class="wide" data-a="enviarPedido">Enviar pedido (WhatsApp, correo…)</button>':''}
    <h2>Material que ya hay</h2>${s.map(fila).join('')||'<p class="muted">Sin inventario.</p>'}
    <button class="wide" data-a="matStock">+ Añadir existente</button>`;
  }
  return h;
}
function resumenHoras(id,mes){
  const a=db.horas.filter(h=>(!id||h.com===id)&&(!mes||h.fecha.startsWith(mes))).sort((x,y)=>(y.fecha+y.ini).localeCompare(x.fecha+x.ini));
  if(!a.length)return'<p class="muted">Sin horas registradas.</p>';
  const meses=[...new Set(a.map(h=>h.fecha.slice(0,7)))];
  return meses.map(m=>{const l=a.filter(h=>h.fecha.startsWith(m));
    return `<h2>${m.split('-').reverse().join('-')} · ${hm(l.reduce((s,h)=>s+mins(h.ini,h.fin,h.desc),0))}</h2>`+l.map(h=>`<button class="card" style="--c:${com(h.com).color}" data-hora="${h.id}"><div class="row"><div class="grow"><b>${fecha(h.fecha)}</b> ${h.ini}–${h.fin||'…'}<div class="muted">${id?'':esc(com(h.com).nombre)+' · '}${h.parte?'Del parte':esc(h.nota||'')}</div></div><b>${h.fin?hm(mins(h.ini,h.fin,h.desc)):'abierta'}</b></div></button>`).join('')}).join('');
}
function vHoras(){
  cabecera('Horas');const m=hoy().slice(0,7);
  const tot=db.comunidades.map(c=>{const t=db.horas.filter(h=>h.com===c.id&&h.fecha.startsWith(m)).reduce((s,h)=>s+mins(h.ini,h.fin,h.desc),0);
    return `<a class="card" style="--c:${c.color}" href="#c/${c.id}/horas"><div class="row"><span class="grow">${esc(c.nombre)}</span><b>${hm(t)}</b></div></a>`}).join('');
  return '<h2>Este mes por comunidad</h2>'+tot+resumenHoras(null);
}
function vAjustes(){
  cabecera('Ajustes');const a=db.ajustes;
  return `<label for="aOf">Tu nombre (sale en los partes)</label><input id="aOf" value="${esc(a.oficial)}">
  <label for="aEm">Empresa (opcional)</label><input id="aEm" value="${esc(a.empresa)}">
  <button class="pri wide" data-a="ajustes" style="margin-top:12px">Guardar</button>
  <h2>Copia de seguridad</h2><p class="muted">Los datos están solo en este móvil. Última copia: ${a.ultimaCopia?fecha(a.ultimaCopia):'nunca'}.</p>
  <button class="pri wide" data-a="exportar">Guardar copia (con fotos)</button>
  <label for="imp">Restaurar una copia</label><input type="file" id="imp" accept=".json,application/json">
  <p class="muted" style="margin-top:20px">Versión ${VERSION}</p>`;
}

async function pintar(){
  const [v,id,tab]=(location.hash.slice(1)||'hoy').split('/');
  comActual=null;
  const h=v==='c'?await vCom(id,tab||'pendientes'):v==='comunidades'?vComunidades():v==='horas'?vHoras():v==='ajustes'?vAjustes():await vHoy();
  $('#main').innerHTML=h;
  $$('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===(v==='c'?'comunidades':v)));
  const i=$('#imp');if(i)i.onchange=()=>importar(i.files[0]);
}

/* ---------- formularios ---------- */
function abrirModal(titulo,cuerpo){
  $('#box').innerHTML=`<div class="row" style="margin-bottom:6px"><h2 class="grow" style="margin:0">${esc(titulo)}</h2><button type="button" data-a="cerrar">Cerrar</button></div>${cuerpo}`;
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
  const nuevas={antes:null,despues:null};
  const caja=async(k,n)=>{const f=await foto(i[k]);return `<div><label>Foto ${n}</label><div class="foto" id="p-${k}">${f?`<img src="${f}" alt="Foto ${n}">`:'<span>Tocar para<br>añadir foto</span>'}<input type="file" accept="image/*" data-k="${k}" aria-label="Foto ${n}"></div></div>`};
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
    try{const d=await comprimir(inp.files[0]);const k=inp.dataset.k;nuevas[k]=d;const z=$('#p-'+k);$('img,span',z)?.remove();z.insertAdjacentHTML('afterbegin',`<img src="${d}" alt="">`)}catch{alert('No se ha podido leer la foto.')}});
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
  const linea=k=>`<div class="concepto"><input placeholder="Cant." value="${esc(k.cant)}" aria-label="Cantidad"><textarea placeholder="Concepto de trabajo" aria-label="Concepto">${esc(k.texto)}</textarea></div>`;
  abrirModal('Parte de trabajo',`<form>
  <div class="two"><div><label>Nº</label><input id="pNum" value="${esc(p.num)}" required></div><div><label>Fecha</label><input type="date" id="pFec" value="${p.fecha}" required></div></div>
  <label>Cliente</label><select id="pCom">${optsCom(p.com)}</select>
  <label>Dirección de trabajo</label><input id="pDir" value="${esc(p.direccion)}">
  <div class="two"><div><label>Oficial</label><input id="pOfi" value="${esc(p.oficial)}"></div><div><label>Ayudante</label><input id="pAyu" value="${esc(p.ayudante)}"></div>
  <div><label>Hora comienzo</label><input type="time" id="pIni" value="${p.ini}"></div><div><label>Hora final</label><input type="time" id="pFin" value="${p.fin}"></div></div>
  <label>Descanso (minutos)</label><input type="number" min="0" id="pDes" value="${+p.desc||0}">
  <label>Conceptos de trabajo</label><div id="lineas">${p.conceptos.map(linea).join('')}</div>
  <button type="button" id="mas">+ Línea</button>
  <label>Observaciones</label><textarea id="pObs">${esc(p.obs)}</textarea>
  <label>Firma personal <button type="button" data-limpia="s1">Borrar firma</button></label><canvas class="firma" id="s1"></canvas>
  <label>Firma cliente <button type="button" data-limpia="s2">Borrar firma</button></label><canvas class="firma" id="s2"></canvas>
  ${o?'<button type="button" class="wide" id="enviar" style="margin-top:12px">Enviar parte como imagen</button>':''}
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
  abrirModal('Ronda · '+com(c).nombre,ZONAS.slice(0,-1).map((z,n)=>`<div class="card"><b>${esc(z)}</b><div class="two" style="margin-top:8px"><button type="button" data-ok="${n}">✓ Revisado, OK</button><button type="button" data-def="${n}">Defecto + foto</button></div></div>`).join('')
   +'<p class="muted">Las zonas que no existan en esta comunidad, déjalas sin marcar.</p><button type="button" class="pri wide" id="finR">Terminar ronda</button>');
  $$('#box [data-ok]').forEach(b=>b.onclick=()=>{res[b.dataset.ok]='ok';b.classList.add('pri')});
  $('#finR').onclick=async()=>{if(!Object.keys(res).length){alert('Marca al menos una zona.');return}db.rondas.push({id:uid(),com:c,fecha:hoy(),zonas:Object.keys(res).map(n=>ZONAS[n])});await guardar();cerrar();pintar();toast('Ronda guardada')};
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
    t.objectStore('kv').put(d.db,'db');await done(t);db=d.db;location.hash='#hoy';pintar();toast('Copia restaurada');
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
  exportar
};
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a],[data-inc],[data-parte],[data-hora],[data-mat],#add');if(!b)return;
  if(b.id==='add'){volver=null;return formInc()}
  const d=b.dataset;
  if(d.a)return acciones[d.a]();
  if(d.inc)formInc(d.inc);else if(d.parte)formParte(d.parte);else if(d.hora)formHora(d.hora);else if(d.mat)formMat(d.mat);
});
// al guardar un defecto abierto desde la ronda se recupera la ronda
new MutationObserver(()=>{if(volver&&$('#modal').style.display==='none')volver()}).observe($('#modal'),{attributes:true,attributeFilter:['style']});
window.addEventListener('hashchange',()=>{volver=null;copiaLista=null;cerrar();pintar()});
abrir().then(pintar).then(()=>{
  navigator.storage?.persist?.();
  if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');
}).catch(e=>{console.error(e);$('#main').innerHTML='<p>No se puede abrir el almacenamiento del navegador. No uses el modo incógnito.</p>'});
