# Mantenimiento (PWA) - traspaso
Versión actual: 0.1

## Qué es
PWA personal para el mantenimiento de unas 5 comunidades. Android y iPhone, sin conexión, datos solo en el móvil (IndexedDB `mantenimiento`).
Esqueleto de vistas, formularios y avisos tomado de ASL; guardado nuevo.

## Archivos
index.html (estilos y estructura), app.js (lógica), sw.js, manifest.json, iconos, test/run.py

## Reglas
- Cada cambio es una versión nueva: VERSION en app.js, CACHE en sw.js, changelog y zip versionado.
- Probar antes de entregar: `python3 test/run.py` (Playwright; ajustar la ruta `directory=`).
- No cambiar la estructura de datos sin migrar lo ya guardado (campo `esquema`).

## Changelog
- 0.1: Hoy, comunidades, ronda, incidencias con foto antes/después, partes con firma (imagen compartible), horas, material (existente / a pedir), copia y restauración.

## Pendiente
Probar en móviles reales (cámara, compartir, instalación). Informe por comunidad. Revisiones periódicas.
