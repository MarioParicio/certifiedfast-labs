// Enunciado del reto con un defecto intencionado.
// Este archivo debe seguir fallando en el repositorio.
export function totalCents(lines) {
  let total = 0
  for (const line of lines) {
    total += line.priceCents
  }
  return total
}
