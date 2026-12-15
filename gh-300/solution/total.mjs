// Versión corregida que multiplica precio por cantidad.
export function totalCents(lines) {
  let total = 0
  for (const { priceCents, qty } of lines) {
    total += priceCents * qty
  }
  return total
}
