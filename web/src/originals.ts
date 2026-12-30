import { t, locale } from './i18n'
import { element } from './dashboard'
import { action, muted, type Select } from './report-ui'
import type { Report } from './protocol'

function detail(report: Report, select: Select): HTMLElement {
  const detail = report.detail!
  const panel = element('div')
  panel.className = 'log-detail original-detail'
  panel.tabIndex = -1
  const heading = element('div')
  heading.className = 'original-detail-head'
  heading.append(element('h4', t('Detalle · línea ','Detail · line ') + detail.line),action(t('Cerrar detalle','Close detail'),()=>select({detail:0})))
  const preview = element('details')
  preview.append(element('summary',t('Mensaje interpretado','Interpreted message')),element('pre',detail.message+(detail.truncated?t(' … (recortado)',' … (truncated)'):'')))
  const raw = report.detailRaw
  const copy = element('button',t('Copiar original','Copy original'))
  copy.type = 'button'
  copy.disabled = raw === null
  const copyState = element('small')
  copyState.setAttribute('aria-live','polite')
  copy.addEventListener('click',async()=>{
    if(raw===null) return
    try {
      await navigator.clipboard.writeText(raw)
      copyState.textContent = t('Copiado.','Copied.')
    } catch {
      copyState.textContent = t('No se pudo copiar. Selecciónalo manualmente.','Could not copy. Select it manually.')
    }
  })
  const rawTitle = element('div')
  rawTitle.className = 'original-detail-head'
  rawTitle.append(element('h4', t('Registro original','Original record')),copy,copyState)
  panel.append(heading,preview,rawTitle,element('pre',(raw??'—')+(report.detailRawTruncated?t(' … (recortado)',' … (truncated)'):'')))
  if (report.detailRawTruncated) panel.append(muted(t('Registro original recortado al límite de 32 KiB.','Original record truncated to the 32 KiB limit.')))
  return panel
}

export function originals(report: Report, storyDetail: boolean, select: Select): HTMLElement {
  const section = element('section')
  section.className = 'table-panel originals-view'
  section.id = 'explorer-panel'
  const explorer = element('div')
  explorer.id = 'log-explorer'
  const heading = element('div')
  heading.className = 'originals-heading'
  heading.append(element('h3',t('Registros originales','Original records')))
  const filters = element('button',t('Buscar y filtrar','Search and filter'))
  filters.type = 'button'
  filters.addEventListener('click',()=>{
    const panel = document.querySelector<HTMLDetailsElement>('#filters-panel')
    if(panel) { panel.open = true; panel.scrollIntoView({block:'start'}); document.querySelector<HTMLInputElement>('#contains')?.focus({preventScroll:true}) }
  })
  heading.append(filters)
  explorer.append(heading,muted(t('Pulsa Detalle para ver y copiar el registro original. La lista muestra el mensaje interpretado.','Choose Detail to view and copy the original record. The list shows the interpreted message.')))
  if (report.groupLine) {
    const group = element('div')
    group.className = 'original-scope'
    const label = report.groupByTrace ? t('Traza de la línea ','Trace of line ') : report.groupByCorrelation ? t('Identificador correlacionado de la línea ','Correlated identifier of line ') : t('Grupo de la línea ','Group of line ')
    group.append(element('strong', label + report.groupLine),action(t('Todos los grupos','All groups'),()=>select({group:0})))
    explorer.append(group)
  }
  const controls = element('div')
  controls.className = 'originals-toolbar'
  const start = report.page * 20
  const position = element('strong', report.rowCount ? t('Registros ','Records ')+(start+1)+'–'+Math.min(start+20,report.rowCount)+t(' de ',' of ')+report.rowCount : t('No hay registros.','No records.'))
  const pager = element('div')
  pager.className = 'original-pager'
  pager.append(action(t('Anterior','Previous'),()=>select({page:report.page-1}),report.page===0),
    element('small',report.rowCount ? (report.page+1)+' / '+Math.ceil(report.rowCount/20) : '—'),
    action(t('Siguiente','Next'),()=>select({page:report.page+1}),start+20>=report.rowCount))
  controls.append(position,pager)
  explorer.append(controls)
  if (report.rows.length) {
    const grid = element('table')
    grid.className = 'original-table'
    grid.setAttribute('aria-label',t('Registros','Records'))
    grid.setAttribute('role','table')
    const header = grid.createTHead().insertRow()
    header.setAttribute('role','row')
    for (const title of [t('Fecha UTC / línea','UTC time / line'),t('Nivel','Level'),t('Servicio','Service'),t('Mensaje interpretado','Interpreted message'),t('Acción','Action')]) {
      const th = element('th',title)
      th.scope = 'col'; th.setAttribute('role','columnheader')
      header.append(th)
    }
    const body = grid.createTBody()
    body.setAttribute('role','rowgroup')
    for (const record of report.rows) {
      const row = body.insertRow()
      row.setAttribute('role','row')
      row.className = 'original-row'
      const opened = !storyDetail && report.detail?.line === record.line
      row.dataset.open = String(opened)
      const cell = (className: string, text?: string) => {
        const td = row.insertCell(); td.setAttribute('role','cell'); td.className = className
        if(text!==undefined)td.textContent=text
        return td
      }
      const time = cell('original-when')
      time.append(element('time',record.timeUtc?.replace('T',' ').replace('Z','')??t('Sin fecha','No date')),element('small',t('Línea ','Line ')+record.line))
      const badge=element('span',record.level)
      badge.dataset.level=record.level;badge.className='original-level'
      cell('original-severity').append(badge)
      cell('original-service',record.service)
      const message=element('span',record.message+(record.truncated?' …':''))
      message.className='original-message-preview'
      cell('original-message').append(message)
      const trigger=action(opened?t('Cerrar','Close'):t('Detalle','Detail'),()=>select({detail:opened?0:record.line}))
      trigger.setAttribute('aria-expanded',String(opened))
      cell('original-action').append(trigger)
      if(opened) {
        const extra=body.insertRow(); extra.className='original-detail-row'; extra.setAttribute('role','row')
        const td=extra.insertCell(); td.colSpan=5; td.setAttribute('role','cell'); td.append(detail(report,select))
      }
    }
    explorer.append(grid)
  }
  section.append(explorer)
  return section
}
