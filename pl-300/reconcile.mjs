export function parseCsv(text, intColumns = []) {
  const [header, ...lines] = text.trim().split(/\r?\n/)
  const columns = header.split(',').map((c) => c.trim())
  return lines
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const values = line.split(',').map((v) => v.trim())
      if (values.length !== columns.length) {
        throw new Error(`Número de columnas inesperado en ${line}`)
      }
      const row = {}
      columns.forEach((column, i) => {
        if (intColumns.includes(column)) {
          if (!/^-?\d+$/.test(values[i])) {
            throw new Error(`Valor no entero en ${column} ${values[i]}`)
          }
          row[column] = Number(values[i])
        } else {
          row[column] = values[i]
        }
      })
      return row
    })
}

export function leftJoin(ventas, devoluciones) {
  return ventas.flatMap((venta) => {
    const matches = devoluciones.filter((d) => d.venta === venta.venta)
    if (matches.length === 0) {
      return [{ ...venta, devolucion: null, reembolso: null }]
    }
    return matches.map((d) => ({ ...venta, devolucion: d.devolucion, reembolso: d.reembolso }))
  })
}

export function sumImporte(rows) {
  return rows.reduce((total, row) => total + row.importe, 0)
}

export function reconcile(ventas, devoluciones) {
  const reembolsoPorVenta = new Map()
  for (const d of devoluciones) {
    reembolsoPorVenta.set(d.venta, (reembolsoPorVenta.get(d.venta) ?? 0) + d.reembolso)
  }
  const ids = new Set(ventas.map((v) => v.venta))
  for (const id of reembolsoPorVenta.keys()) {
    if (!ids.has(id)) {
      throw new Error(`Devolución sin venta ${id}`)
    }
  }
  const porProducto = {}
  const total = { ventas: 0, reembolsos: 0, neto: 0 }
  for (const v of ventas) {
    const reembolso = reembolsoPorVenta.get(v.venta) ?? 0
    const p = (porProducto[v.producto] ??= { ventas: 0, reembolsos: 0, neto: 0 })
    p.ventas += v.importe
    p.reembolsos += reembolso
    p.neto += v.importe - reembolso
    total.ventas += v.importe
    total.reembolsos += reembolso
    total.neto += v.importe - reembolso
  }
  return { porProducto, total }
}
