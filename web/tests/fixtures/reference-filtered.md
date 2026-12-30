# LogLens · Informe

Las plantillas y los filtros pueden contener texto sensible. Revisa el informe antes de compartirlo.

Formato: Texto plano

## Filtros aplicados

- Nivel: ERROR
- Servicio: api
- Contiene: —
- Desde UTC (incluido): —
- Hasta UTC (excluido): —

## Resumen

- Aceptados: 6
- Descartados: 0
- Avisos: 0
- Coincidencias: 2
- Sin fecha entre las coincidencias: 0

- Repeticiones adicionales: 0

## Hallazgos prioritarios

- ERROR · api · 1 registros: Pedido 123
- ERROR · api · 1 registros: Pedido 456

Periodo observado (UTC): 2026-01-01T10:01:05Z – 2026-01-01T10:01:45Z.

## Correlación de incidencias

- Grupos vinculados: 0
- Registros con ID sin pareja: 0
- Registros sin identificador: 2
- Grupos con recuperación registrada: 0

Recuentos de grupos, no incidentes físicos independientes. La recuperación se basa en una señal positiva explícita posterior a la última incidencia de la selección.

Las frecuencias cuentan registros, no operaciones únicas ni causas raíz demostradas.

## Niveles

| Nivel | Coincidencias |
| --- | --- |
| TRACE | 0 |
| DEBUG | 0 |
| INFO | 0 |
| WARN | 0 |
| ERROR | 2 |
| FATAL | 0 |
| UNKNOWN | 0 |

## Servicios

| Servicio | Coincidencias |
| --- | --- |
| api | 2 |
| cola | 0 |
| &#40;sin servicio&#41; | 0 |

## Grupos · 2 de 2

| Nivel | Servicio | Plantilla | Coincidencias | Línea | Primera UTC | Última UTC |
| --- | --- | --- | --- | --- | --- | --- |
| ERROR | api | Pedido 123 | 1 | 2 | 2026-01-01T10:01:45Z | 2026-01-01T10:01:45Z |
| ERROR | api | Pedido 456 | 1 | 3 | 2026-01-01T10:01:05Z | 2026-01-01T10:01:05Z |

## Cronología UTC · intervalos de 1 min

| Inicio UTC | Registros | WARN | ERROR | FATAL |
| --- | --- | --- | --- | --- |
| 2026-01-01T10:01:00Z | 2 | 0 | 2 | 0 |
