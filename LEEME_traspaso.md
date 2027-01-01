# Mantenimiento (PWA) - traspaso
Versión actual: 0.9

## Qué es
PWA personal para el mantenimiento de unas 5 comunidades. Android y iPhone, sin conexión, datos solo en el móvil (IndexedDB `mantenimiento`).
Esqueleto de vistas, formularios y avisos tomado de ASL; guardado nuevo.

## Archivos
index.html (estilos, tema oscuro y lima), app.js (lógica), sw.js, manifest.json, iconos, fuentes Manrope (man-*.woff2, licencia en LICENCIA-fuente.txt), test/run.py

## Reglas
- Cada cambio es una versión nueva: VERSION en app.js, CACHE en sw.js, changelog y zip versionado.
- Probar antes de entregar: `python3 test/run.py` (Playwright; ajustar la ruta `directory=`).
- No cambiar la estructura de datos sin migrar lo ya guardado (campo `esquema`).

## Changelog
- 0.9: diseño elegido "oscuro y lima"; cabecera con Fichar y Ajustes; lista "Para hoy" con lo urgente; iconos nuevos.
- 0.8: botón Check junto al nombre de la comunidad (antes "Hacer ronda de revisión").
- 0.7: "Volver" abajo en todas las ventanas.
- 0.6: estructura por fases (Urgente, Pendiente, Material, Notas; menú inferior; pantalla Partes de trabajo).
- 0.2 a 0.5: pantalla de acceso (sin protección real), notas y pruebas de diseño.
- 0.1: Hoy, comunidades, ronda, incidencias con foto antes/después, partes con firma (imagen compartible), horas, material (existente / a pedir), copia y restauración.

## Pendiente
Probar en móviles reales (cámara, compartir, instalación, lectura al sol). Definir si "Material" incluye lo pendiente de pedir. Aviso "salir sin guardar" en formularios. Acceso real (requiere servidor).
