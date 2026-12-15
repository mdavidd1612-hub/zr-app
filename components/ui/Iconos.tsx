/**
 * Iconos propios. Silueta, un solo trazo, sin color: heredan `currentColor`
 * del contenedor, así que el mismo icono sirve en azul cuando está activo y en
 * gris cuando no.
 *
 * Por qué no emojis: se dibujan distinto en cada teléfono (Android los pinta
 * con otro set), meten color donde el manual de identidad no lo permite, y a
 * 20 px un 📋 y un 📄 no se distinguen. Un trazo de 1.75 px sí.
 *
 * Regla: si una pantalla necesita un icono, se agrega aquí. No se pega un
 * emoji en el JSX.
 */

interface IconoProps {
  /** Tamaño en píxeles. 24 para navegación, 20 dentro de texto. */
  size?: number
  className?: string
}

function Base({ size = 24, className, children }: IconoProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/* --------------------------------------------------------------------------
   Navegación
   -------------------------------------------------------------------------- */

export function IconoInicio(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </Base>
  )
}

export function IconoExamen(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M6 3h8l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v4h4" />
      <path d="m8.5 14 2 2 4-4" />
    </Base>
  )
}

/** Mapa de dominio: una lista donde lo primero ya está cumplido. */
export function IconoProgreso(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="m3 6.5 1.5 1.5L7.5 5" />
      <path d="M11 7h10" />
      <path d="M4 12.5h3M11 12.5h10" />
      <path d="M4 18h3M11 18h10" />
    </Base>
  )
}

/** Dudas: un globo de conversación. */
export function IconoDuda(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M4 5.5h16v11H9.5L5.5 20v-3.5H4v-11Z" />
      <path d="M8.5 10h7M8.5 13h4.5" />
    </Base>
  )
}

export function IconoPerfil(p: IconoProps) {
  return (
    <Base {...p}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
    </Base>
  )
}

/* --------------------------------------------------------------------------
   Panel del profesor y administración
   -------------------------------------------------------------------------- */

export function IconoCalendario(p: IconoProps) {
  return (
    <Base {...p}>
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path d="M3.5 10h17" />
      <path d="M8 3v4M16 3v4" />
    </Base>
  )
}

/** Escanear: las cuatro esquinas de un visor con la línea de lectura. */
export function IconoEscanear(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M4 8.5V6a2 2 0 0 1 2-2h2.5" />
      <path d="M15.5 4H18a2 2 0 0 1 2 2v2.5" />
      <path d="M20 15.5V18a2 2 0 0 1-2 2h-2.5" />
      <path d="M8.5 20H6a2 2 0 0 1-2-2v-2.5" />
      <path d="M4 12h16" />
    </Base>
  )
}

/** Calificar: un documento con un lápiz encima. */
export function IconoCalificar(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M18 12V6l-3-3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h5" />
      <path d="M15 3v3.5h3" />
      <path d="M20.5 15.5 15 21l-2.5.5.5-2.5 5.5-5.5a1.4 1.4 0 0 1 2 2Z" />
    </Base>
  )
}

export function IconoPanel(p: IconoProps) {
  return (
    <Base {...p}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </Base>
  )
}

export function IconoAjustes(p: IconoProps) {
  return (
    <Base {...p}>
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="17" x2="20" y2="17" />
      <circle cx="9" cy="7" r="2.5" fill="var(--zr-bg, #0b1220)" />
      <circle cx="15" cy="17" r="2.5" fill="var(--zr-bg, #0b1220)" />
    </Base>
  )
}

export function IconoEstudiantes(p: IconoProps) {
  return (
    <Base {...p}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 5.2a3.5 3.5 0 0 1 0 5.6" />
      <path d="M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
    </Base>
  )
}

export function IconoPersonal(p: IconoProps) {
  return (
    <Base {...p}>
      <circle cx="10" cy="8" r="3.5" />
      <path d="M3 20a7 7 0 0 1 14 0" />
      <path d="M18 8v6" />
      <path d="M15 11h6" />
    </Base>
  )
}

/* --------------------------------------------------------------------------
   Contenido y estados
   -------------------------------------------------------------------------- */

export function IconoDocumento(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M6 3h8l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v4h4" />
      <path d="M8.5 13h7M8.5 17h4" />
    </Base>
  )
}

export function IconoVideo(p: IconoProps) {
  return (
    <Base {...p}>
      <rect x="3" y="5.5" width="13" height="13" rx="2" />
      <path d="m16 10.5 5-3v9l-5-3" />
    </Base>
  )
}

export function IconoImagen(p: IconoProps) {
  return (
    <Base {...p}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m4 17 5-5 3 3 4-5 4 5" />
    </Base>
  )
}

export function IconoAudio(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M9 17V5l10-2v12" />
      <circle cx="6.5" cy="17" r="2.5" />
      <circle cx="16.5" cy="15" r="2.5" />
    </Base>
  )
}

export function IconoCarnet(p: IconoProps) {
  return (
    <Base {...p}>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <circle cx="8" cy="11" r="2" />
      <path d="M4.8 16a3.6 3.6 0 0 1 6.4 0" />
      <path d="M14.5 10h4M14.5 13.5h4" />
    </Base>
  )
}

export function IconoNotas(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M4 20V10M9.33 20V4M14.67 20v-7M20 20v-4" />
    </Base>
  )
}

export function IconoSalir(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M14 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="M9.5 8 5.5 12l4 4" />
      <path d="M5.5 12H14" />
    </Base>
  )
}

export function IconoReloj(p: IconoProps) {
  return (
    <Base {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.75" />
    </Base>
  )
}

export function IconoCheck(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Base>
  )
}

export function IconoCampana(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M6 10a6 6 0 0 1 12 0c0 3.2 1 4.6 1.8 5.4H4.2C5 14.6 6 13.2 6 10Z" />
      <path d="M10 18.5a2 2 0 0 0 4 0" />
    </Base>
  )
}

export function IconoAviso(p: IconoProps) {
  return (
    <Base {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5.5" />
      <path d="M12 16.3h.01" />
    </Base>
  )
}

/** Carpeta: para el explorador de material, tipo Classroom. */
export function IconoCarpeta(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18V7Z" />
    </Base>
  )
}

export function IconoCandado(p: IconoProps) {
  return (
    <Base {...p}>
      <rect x="4.5" y="10" width="15" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </Base>
  )
}

/** Tres rayas: el menú con todas las secciones, no solo las cuatro visibles. */
export function IconoMenu(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M4 6.5h16M4 12h16M4 17.5h16" />
    </Base>
  )
}

export function IconoFlechaAtras(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </Base>
  )
}

/** Chevron hacia abajo. Gira 180° por CSS cuando la sección que acompaña está abierta. */
export function IconoChevron(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="m6 9 6 6 6-6" />
    </Base>
  )
}

/** Asa de arrastrar (6 puntos) -- pedido explícito del coordinador, 8-nov-2026. */
export function IconoArrastrar(p: IconoProps) {
  return (
    <Base {...p}>
      <circle cx="9" cy="6" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.4" fill="currentColor" stroke="none" />
    </Base>
  )
}

/** Taza — ZR Coffee, la cantina. */
export function IconoTaza(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M4 8h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z" />
      <path d="M16 9.5h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M7 4.5c0 1-1 1-1 2" />
      <path d="M11 4.5c0 1-1 1-1 2" />
    </Base>
  )
}

export function IconoCerrar(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Base>
  )
}

// Mostrar/ocultar contraseña. Dos iconos separados (no uno con `strike`
// dibujado en CSS) porque a 20px una diagonal superpuesta se ve como una
// mancha, no como un trazo — más fácil de leer como dos siluetas distintas.
export function IconoOjo(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </Base>
  )
}

export function IconoOjoTachado(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M3 3l18 18" />
      <path d="M10.6 5.2A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a15.6 15.6 0 0 1-3.4 4.3M6.5 6.5C3.7 8.3 2 12 2 12s3.5 7 10 7c1.4 0 2.6-.3 3.7-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </Base>
  )
}

export function IconoCamara(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M4 8h3l1.6-2.4A2 2 0 0 1 10.3 4.6h3.4a2 2 0 0 1 1.7 1L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="14" r="3.5" />
    </Base>
  )
}

export function IconoLapiz(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M4 20l1-4L16.5 4.5a1.5 1.5 0 0 1 2 0l1 1a1.5 1.5 0 0 1 0 2L8 19l-4 1Z" />
      <path d="M14 6.5l3.5 3.5" />
    </Base>
  )
}

export function IconoDescargar(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M4 19h16" />
    </Base>
  )
}

/* --------------------------------------------------------------------------
   Marca
   -------------------------------------------------------------------------- */

/**
 * Marca ZR reducida a un trazo: una llave de tuercas. No es el logo oficial
 * —ese no se redibuja— sino la marca de agua que la app usa donde antes
 * había un emoji.
 */
export function MarcaZR({ size = 24, className }: IconoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M15.8 4.4a4.8 4.8 0 0 0-6.2 6.1L4 16.1a2 2 0 0 0 0 2.8l1.1 1.1a2 2 0 0 0 2.8 0l5.6-5.6a4.8 4.8 0 0 0 6.1-6.2l-2.8 2.8-2.8-.7-.7-2.8Z" />
    </svg>
  )
}

/** Birrete académico: para Unidades / Aula Virtual / Mi módulo. */
export function IconoBirrete(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="m2 9.5 10-5 10 5-10 5-10-5Z" />
      <path d="M6 11.5v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5" />
      <path d="M22 9.5v5.5" />
    </Base>
  )
}

/** Libro abierto: para Biblioteca de módulos y material de estudio. */
export function IconoLibro(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M2.5 5.5A2.5 2.5 0 0 1 5 3h5.5a2 2 0 0 1 1.5.7A2 2 0 0 1 13.5 3H19a2.5 2.5 0 0 1 2.5 2.5v13a1.5 1.5 0 0 1-1.5 1.5h-6.5a1.5 1.5 0 0 0-1.5 1.5A1.5 1.5 0 0 0 10.5 20H4a1.5 1.5 0 0 1-1.5-1.5v-13Z" />
      <path d="M12 4v16" />
    </Base>
  )
}

/** Descarga / Sin conexión: flecha hacia bandeja. */
export function IconoDescarga(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M4.5 18.5h15" />
    </Base>
  )
}

/** Billete / Finanzas: para pagos y solvencia. */
export function IconoFinanzas(p: IconoProps) {
  return (
    <Base {...p}>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.75" />
      <path d="M6.5 9.5h.01M17.5 14.5h.01" />
    </Base>
  )
}

/** Pulso / Salud del sistema: para Monitoreo. */
export function IconoMonitoreo(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M3 12h4l2.5-6 4 12 2.5-6h5" />
    </Base>
  )
}

/** Megáfono / Comunicados: para avisos oficiales. */
export function IconoComunicado(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M4 11v2a1 1 0 0 0 1 1h2l6 3.5V6.5L7 10H5a1 1 0 0 0-1 1Z" />
      <path d="M17.5 9a4.5 4.5 0 0 1 0 6" />
      <path d="M7.5 14 9 19" />
    </Base>
  )
}

/** Salón / Puerta: para gestión de salones. */
export function IconoSalon(p: IconoProps) {
  return (
    <Base {...p}>
      <path d="M5 20V5.5A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5V20" />
      <path d="M3 20h18" />
      <path d="M15 12h.01" />
    </Base>
  )
}
