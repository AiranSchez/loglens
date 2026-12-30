# LogLens · Informe

Las plantillas y los filtros pueden contener texto sensible. Revisa el informe antes de compartirlo.

Formato: Texto plano

## Filtros aplicados

- Nivel: —
- Servicio: —
- Contiene: —
- Desde UTC (incluido): —
- Hasta UTC (excluido): —

## Resumen

- Aceptados: 6
- Descartados: 0
- Avisos: 0
- Coincidencias: 6
- Sin fecha entre las coincidencias: 2

- Repeticiones adicionales: 0

## Hallazgos prioritarios

- ERROR · api · 1 registros: Pedido 123
- ERROR · api · 1 registros: Pedido 456
- ERROR · cola · 1 registros: Falló envío
- WARN · cola · 1 registros: Reintento 東京 🚀

Periodo observado (UTC): 2026-01-01T10:00:00Z – 2026-01-01T10:02:00Z.

## Correlación de incidencias

- Grupos vinculados: 0
- Registros con ID sin pareja: 0
- Registros sin identificador: 4
- Grupos con recuperación registrada: 0

Recuentos de grupos, no incidentes físicos independientes. La recuperación se basa en una señal positiva explícita posterior a la última incidencia de la selección.

Las frecuencias cuentan registros, no operaciones únicas ni causas raíz demostradas.

## Niveles

| Nivel | Coincidencias |
| --- | --- |
| TRACE | 0 |
| DEBUG | 0 |
| INFO | 1 |
| WARN | 1 |
| ERROR | 3 |
| FATAL | 0 |
| UNKNOWN | 1 |

## Servicios

| Servicio | Coincidencias |
| --- | --- |
| api | 3 |
| cola | 2 |
| &#40;sin servicio&#41; | 1 |

## Grupos · 6 de 6

| Nivel | Servicio | Plantilla | Coincidencias | Línea | Primera UTC | Última UTC |
| --- | --- | --- | --- | --- | --- | --- |
| INFO | api | Inicio | 1 | 1 | 2026-01-01T10:00:00Z | 2026-01-01T10:00:00Z |
| WARN | cola | Reintento 東京 🚀 | 1 | 4 | 2026-01-01T10:02:00Z | 2026-01-01T10:02:00Z |
| ERROR | api | Pedido 123 | 1 | 2 | 2026-01-01T10:01:45Z | 2026-01-01T10:01:45Z |
| ERROR | api | Pedido 456 | 1 | 3 | 2026-01-01T10:01:05Z | 2026-01-01T10:01:05Z |
| ERROR | cola | Falló envío | 1 | 5 | — | — |
| UNKNOWN | &#40;sin servicio&#41; | Texto libre | 1 | 6 | — | — |

## Cronología UTC · intervalos de 1 min

| Inicio UTC | Registros | WARN | ERROR | FATAL |
| --- | --- | --- | --- | --- |
| 2026-01-01T10:00:00Z | 1 | 0 | 0 | 0 |
| 2026-01-01T10:01:00Z | 2 | 0 | 2 | 0 |
| 2026-01-01T10:02:00Z | 1 | 1 | 0 | 0 |
