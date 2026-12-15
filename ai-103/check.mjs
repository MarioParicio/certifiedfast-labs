import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const CAMPOS = ['subtotalCents', 'taxCents', 'totalCents']

export function validar(factura) {
  const motivos = []
  if (factura.currency !== 'EUR') {
    motivos.push({ codigo: 'moneda', esperado: 'EUR', recibido: factura.currency ?? null })
  }
  let importesValidos = true
  for (const campo of CAMPOS) {
    const valor = factura[campo]
    if (valor === null || valor === undefined) {
      motivos.push({ codigo: 'falta', campo })
      importesValidos = false
    } else if (!Number.isSafeInteger(valor) || valor < 0) {
      motivos.push({ codigo: 'no_centimos', campo, recibido: valor })
      importesValidos = false
    }
  }
  if (importesValidos) {
    const esperado = factura.subtotalCents + factura.taxCents
    const recibido = factura.totalCents
    if (esperado !== recibido) {
      motivos.push({ codigo: 'descuadre', campo: 'totalCents', esperado, recibido, diferencia: recibido - esperado })
    }
  }
  return { id: factura.id ?? null, estado: motivos.length === 0 ? 'ok' : 'revisar', motivos }
}

export function validarLote(facturas) {
  return facturas.map(validar)
}

export function formatEur(cents) {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError('Se esperan céntimos enteros')
  }
  const signo = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  const euros = Math.trunc(abs / 100)
  const resto = String(abs % 100).padStart(2, '0')
  return `${signo}${euros},${resto} EUR`
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) {
  const facturas = JSON.parse(readFileSync(new URL('./facturas.json', import.meta.url), 'utf8'))
  for (const resultado of validarLote(facturas)) {
    console.log(JSON.stringify(resultado))
  }
}
