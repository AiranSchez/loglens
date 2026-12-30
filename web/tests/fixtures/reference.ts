const rows = [
  ['2026-01-01T10:00:00Z', 'INFO', 'api', 'Inicio'],
  ['2026-01-01T10:01:45Z', 'ERROR', 'api', 'Pedido 123'],
  ['2026-01-01T11:01:05+01:00', 'ERR', 'api', 'Pedido 456'],
  ['2026-01-01T10:02:00Z', 'WARNING', 'cola', 'Reintento 東京 🚀'],
  ['', 'ERROR', 'cola', 'Falló envío'],
  ['', '', '', 'Texto libre'],
]

export const reference = {
  text: rows.map(([date, level, service, message]) =>
    [date, level, service && `[${service}]`, message].filter(Boolean).join(' '),
  ).join('\n'),
  csv: ['timestamp,level,service,message', ...rows.map(row => row.join(','))].join('\r\n'),
  jsonl: rows.map(([timestamp, level, service, message]) =>
    JSON.stringify({ timestamp, level, service, message }),
  ).join('\n'),
}

export const referenceNames = { text: 'sintético.log', csv: 'sintético.csv', jsonl: 'sintético.jsonl' }
