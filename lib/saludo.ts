/**
 * Saludo cercano y dinámico según la hora de Venezuela (estilo Claude:
 * "Hola, ¿trasnochando?"), para dar calidez sin sobrecargar la pantalla.
 */
export function saludoCercano(nombreCompleto?: string | null): string {
  const nombre = (nombreCompleto ?? '').trim().split(/\s+/)[0] || ''
  const sufijo = nombre ? `, ${nombre}` : ''

  const ahora = new Date()
  const horaVE = Number(
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'America/Caracas',
    }).format(ahora),
  )
  const dia = ahora.getDate()

  if (horaVE >= 0 && horaVE < 6) {
    const opciones = [
      `¿Trasnochando${sufijo}?`,
      `A esta hora también se avanza${sufijo}`,
    ]
    return opciones[dia % opciones.length]
  }
  if (horaVE < 12) {
    const opciones = [
      `¡Buenos días${sufijo}!`,
      `¿Con todo hoy${sufijo}?`,
      `Arrancamos el día${sufijo}`,
    ]
    return opciones[dia % opciones.length]
  }
  if (horaVE < 19) {
    const opciones = [
      `¡Buenas tardes${sufijo}!`,
      `¿Qué avanzamos hoy${sufijo}?`,
      `Qué bueno verte por aquí${sufijo}`,
    ]
    return opciones[dia % opciones.length]
  }
  const opciones = [
    `¡Buenas noches${sufijo}!`,
    `¿Un último empujón hoy${sufijo}?`,
    `Buenas noches${sufijo}, seguimos sumando`,
  ]
  return opciones[dia % opciones.length]
}
