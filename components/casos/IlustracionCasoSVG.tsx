'use client'

/**
 * Ilustraciones vectoriales cohesivas estilo Blueprint Técnico ZR Mecademy.
 *
 * Todas comparten exactamente el mismo lenguaje visual (fondo técnico oscuro
 * con retícula sutil, trazos geométricos limpios en --zr-blue / --zr-blue-mid /
 * --zr-blue-light y acentos puntuales de estado) para que el estudiante
 * entienda de un vistazo qué sistema está diagnosticando sin ruido ni estilos
 * mezclados.
 */

export type TemaVisualCaso =
  | 'intro'
  | 'instrumentacion'
  | 'fluidos'
  | 'motor'
  | 'transmision'
  | 'estructura'
  | 'fabricacion'
  | 'electricidad'
  | 'diagnostico'
  | 'aire'
  | 'performance'
  | 'gestion'
  | 'proyecto'
  | 'ingles'

export function detectarTemaVisual(moduloNombre?: string | null, tituloCaso?: string | null): TemaVisualCaso {
  const txt = `${moduloNombre ?? ''} ${tituloCaso ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  if (txt.includes('ingles') || txt.includes('english') || txt.includes('manual oem') || txt.includes('wiring')) return 'ingles'
  if (txt.includes('instrumentacion') || txt.includes('vernier') || txt.includes('micrometro') || txt.includes('torquimetro') || txt.includes('alexometro')) return 'instrumentacion'
  if (txt.includes('fluido') || txt.includes('lubrican') || txt.includes('viscosidad') || txt.includes('tribolog') || txt.includes('aceite')) return 'fluidos'
  if (txt.includes('transmision') || txt.includes('embrague') || txt.includes('sincronizador') || txt.includes('engranaje')) return 'transmision'
  if (txt.includes('estructural') || txt.includes('suspension') || txt.includes('macpherson') || txt.includes('amortiguador') || txt.includes('chasis')) return 'estructura'
  if (txt.includes('fabricacion') || txt.includes('soldadura') || txt.includes('forja') || txt.includes('acotacion') || txt.includes('plano')) return 'fabricacion'
  if (txt.includes('aire acondicionado') || txt.includes('compresor') || txt.includes('evaporador') || txt.includes('condensador')) return 'aire'
  if (txt.includes('performance') || txt.includes('ring gap') || txt.includes('stroker') || txt.includes('dinamometro') || txt.includes('turbo')) return 'performance'
  if (txt.includes('gestion') || txt.includes('5s') || txt.includes('seiri') || txt.includes('liderazgo') || txt.includes('cliente')) return 'gestion'
  if (txt.includes('proyecto') || txt.includes('ultrasonido') || txt.includes('probeta') || txt.includes('mosfet')) return 'proyecto'
  if (txt.includes('diagnostico') || txt.includes('multimetro') || txt.includes('ley de ohm') || txt.includes('sensor') || txt.includes('obd')) return 'diagnostico'
  if (txt.includes('electricidad') || txt.includes('bateria') || txt.includes('alternador') || txt.includes('electron')) return 'electricidad'
  if (txt.includes('combust') || txt.includes('camisa') || txt.includes('piston') || txt.includes('ciguenal') || txt.includes('otto')) return 'motor'
  return 'intro'
}

const ETIQUETA_SISTEMA: Record<TemaVisualCaso, string> = {
  intro: 'Vehículo como sistema',
  instrumentacion: 'Metrología y precisión',
  fluidos: 'Tribología y fluidos',
  motor: 'Conjunto móvil · 4 tiempos',
  transmision: 'Par y relación de transmisión',
  estructura: 'Suspensión, frenos y chasis',
  fabricacion: 'Planos, forja y unión',
  electricidad: ' Energía y circuito 12V',
  diagnostico: 'Medición electrónica y sensores',
  aire: 'Ciclo térmico y presiones A/A',
  performance: 'Eficiencia volumétrica y térmica',
  gestion: 'Operación 5S y calidad de taller',
  proyecto: 'Banco de prueba e inyección',
  ingles: 'OEM Service Manual & Specs',
}

export function IlustracionCasoSVG({
  moduloNombre,
  tituloCaso,
  codigoOT,
  compacta = false,
}: {
  moduloNombre?: string | null
  tituloCaso?: string | null
  codigoOT?: string
  compacta?: boolean
}) {
  const tema = detectarTemaVisual(moduloNombre, tituloCaso)

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-zr-border bg-[#121824] ${
        compacta ? 'h-28' : 'h-40 sm:h-44'
      }`}
    >
      {/* Luz radial suave institucional */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 78% 35%, rgba(56,105,177,0.28), transparent 62%), radial-gradient(circle at 18% 85%, rgba(101,144,203,0.14), transparent 55%)',
        }}
      />

      <svg
        viewBox="0 0 360 148"
        className="h-full w-full"
        role="img"
        aria-label={ETIQUETA_SISTEMA[tema]}
      >
        <defs>
          <pattern id={`zr-grid-${tema}`} width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M 18 0 L 0 0 0 18" fill="none" stroke="#2A3347" strokeWidth="0.5" strokeOpacity="0.45" />
          </pattern>
        </defs>
        <rect width="360" height="148" fill={`url(#zr-grid-${tema})`} />

        {/* Líneas guía de cota estilo plano técnico */}
        <line x1="16" y1="128" x2="344" y2="128" stroke="#2A3347" strokeWidth="1" strokeDasharray="3 3" />

        {tema === 'intro' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Silueta limpia vehículo + motor + flujo de sistemas */}
            <path d="M68 96 L84 96 M120 96 L226 96 M262 96 L286 96 C294 96 298 90 298 83 L296 70 C295 64 288 60 278 58 L244 52 L214 34 C207 30 198 28 188 28 L136 28 C124 28 114 33 106 43 L88 58 L70 63 C63 65 60 71 60 78 L60 88 C60 93 63 96 68 96 Z" fill="#1A2436" stroke="#6590CB" />
            <circle cx="102" cy="96" r="16" fill="#0F1419" stroke="#98BAE3" strokeWidth="2" />
            <circle cx="102" cy="96" r="6" stroke="#3869B1" />
            <circle cx="244" cy="96" r="16" fill="#0F1419" stroke="#98BAE3" strokeWidth="2" />
            <circle cx="244" cy="96" r="6" stroke="#3869B1" />
            {/* Nodos de subsistemas conectados: motor -> transmisión -> frenos */}
            <rect x="236" y="65" width="26" height="16" rx="3" fill="#3869B1" fillOpacity="0.35" stroke="#98BAE3" />
            <path d="M120 74 L236 74" stroke="#6590CB" strokeDasharray="4 3" />
            <circle cx="168" cy="74" r="4" fill="#4ADE80" stroke="none" />
            <path d="M124 54 L224 54" stroke="#2A3347" strokeWidth="1.2" />
          </g>
        )}

        {tema === 'instrumentacion' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Pie de rey / Vernier de precisión */}
            <rect x="52" y="54" width="248" height="16" rx="2" fill="#1A2436" stroke="#6590CB" />
            {/* Marcas milimétricas */}
            {[70, 86, 102, 118, 134, 150, 166, 182, 198, 214, 230, 246, 262, 278].map((x, idx) => (
              <line key={x} x1={x} y1="54" x2={x} y2={idx % 2 === 0 ? 63 : 59} stroke="#98BAE3" strokeWidth="1.2" />
            ))}
            {/* Mordaza fija */}
            <path d="M52 30 L68 30 L68 108 L56 108 L52 94 Z" fill="#1E4D96" fillOpacity="0.4" stroke="#98BAE3" />
            {/* Cursor móvil del nonio */}
            <path d="M126 30 L142 30 L142 54 L182 54 L182 74 L142 74 L142 108 L130 108 L126 94 Z" fill="#3869B1" fillOpacity="0.45" stroke="#FFFFFF" strokeWidth="1.5" />
            {/* Pieza cilíndrica medida (muñón 50.00 mm) */}
            <circle cx="97" cy="90" r="18" fill="#3869B1" fillOpacity="0.22" stroke="#4ADE80" strokeDasharray="3 2" />
            <line x1="70" y1="90" x2="124" y2="90" stroke="#4ADE80" strokeWidth="1.2" />
            <text x="206" y="96" fill="#98BAE3" fontSize="11" fontFamily="monospace" stroke="none">50.00 mm · N·m</text>
          </g>
        )}

        {tema === 'fluidos' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Película lubricante entre dos superficies metálicas + gota SAE */}
            <rect x="54" y="42" width="136" height="14" rx="3" fill="#1A2436" stroke="#6590CB" />
            <rect x="54" y="88" width="136" height="14" rx="3" fill="#1A2436" stroke="#6590CB" />
            <path d="M58 66 Q82 58 106 66 T154 66 T186 66" stroke="#FACC15" strokeWidth="2.2" />
            <path d="M58 76 Q82 68 106 76 T154 76 T186 76" stroke="#FACC15" strokeWidth="1.5" strokeOpacity="0.7" />
            {/* Gota / probeta de análisis */}
            <path d="M258 34 C258 34 286 66 286 84 C286 100 273 112 258 112 C243 112 230 100 230 84 C230 66 258 34 258 34 Z" fill="#3869B1" fillOpacity="0.32" stroke="#98BAE3" strokeWidth="2" />
            <text x="241" y="89" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="monospace" stroke="none">5W-40</text>
          </g>
        )}

        {tema === 'motor' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Cilindro en corte + pistón con 3 anillos + biela + cigüeñal */}
            <line x1="138" y1="24" x2="138" y2="108" stroke="#6590CB" strokeWidth="2.5" />
            <line x1="222" y1="24" x2="222" y2="108" stroke="#6590CB" strokeWidth="2.5" />
            <line x1="132" y1="24" x2="228" y2="24" stroke="#98BAE3" strokeWidth="2" />
            {/* Bujía / chispa */}
            <line x1="180" y1="16" x2="180" y2="29" stroke="#FACC15" strokeWidth="2.2" />
            <path d="M174 33 L180 29 L186 33" stroke="#FACC15" strokeWidth="1.4" />
            {/* Pistón */}
            <rect x="144" y="42" width="72" height="34" rx="4" fill="#3869B1" fillOpacity="0.35" stroke="#FFFFFF" strokeWidth="1.6" />
            <line x1="144" y1="49" x2="216" y2="49" stroke="#98BAE3" strokeWidth="1.2" />
            <line x1="144" y1="54" x2="216" y2="54" stroke="#98BAE3" strokeWidth="1.2" />
            <circle cx="180" cy="62" r="5" fill="#0F1419" stroke="#98BAE3" />
            {/* Biela y muñón de cigüeñal */}
            <path d="M176 67 L168 104 L192 104 L184 67 Z" fill="#1A2436" stroke="#98BAE3" />
            <circle cx="180" cy="108" r="13" fill="#0F1419" stroke="#6590CB" strokeWidth="2" />
            <circle cx="180" cy="108" r="4" fill="#98BAE3" stroke="none" />
          </g>
        )}

        {tema === 'transmision' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Engranaje conductor Z1 y conducido Z2 en contacto */}
            <circle cx="128" cy="76" r="24" fill="#1A2436" stroke="#98BAE3" strokeWidth="2" />
            <circle cx="128" cy="76" r="29" stroke="#6590CB" strokeWidth="3" strokeDasharray="5 5" />
            <circle cx="128" cy="76" r="8" fill="#0F1419" stroke="#98BAE3" />
            <circle cx="206" cy="76" r="40" fill="#3869B1" fillOpacity="0.26" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="206" cy="76" r="46" stroke="#98BAE3" strokeWidth="3.2" strokeDasharray="6 5" />
            <circle cx="206" cy="76" r="11" fill="#0F1419" stroke="#98BAE3" />
            <text x="60" y="42" fill="#98BAE3" fontSize="10.5" fontFamily="monospace" stroke="none">i = Z2 / Z1</text>
          </g>
        )}

        {tema === 'estructura' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Columna MacPherson (espiral + vástago) + disco y mordaza de freno */}
            <line x1="124" y1="24" x2="124" y2="114" stroke="#6590CB" strokeWidth="3" />
            <rect x="114" y="76" width="20" height="34" rx="3" fill="#3869B1" fillOpacity="0.4" stroke="#98BAE3" />
            <path d="M108 34 L140 41 L108 48 L140 55 L108 62 L140 69 L112 74" stroke="#FFFFFF" strokeWidth="2" />
            {/* Disco ventilado + cáliper */}
            <circle cx="236" cy="76" r="34" fill="#1A2436" stroke="#6590CB" strokeWidth="2" />
            <circle cx="236" cy="76" r="14" fill="#0F1419" stroke="#98BAE3" />
            <path d="M254 48 C268 56 274 70 270 86 L256 82 C258 72 255 63 247 58 Z" fill="#3869B1" stroke="#FFFFFF" strokeWidth="1.5" />
          </g>
        )}

        {tema === 'fabricacion' && (
          <g stroke="#98BAE3" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Pieza mecánica acotada desde un mismo datum (acotación paralela) */}
            <path d="M84 96 L84 52 L156 52 L156 68 L236 68 L236 96 Z" fill="#3869B1" fillOpacity="0.28" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="120" cy="74" r="9" fill="#0F1419" stroke="#98BAE3" />
            {/* Líneas de cota paralelas desde referencia izquierda */}
            <line x1="84" y1="36" x2="156" y2="36" stroke="#6590CB" />
            <line x1="84" y1="24" x2="236" y2="24" stroke="#98BAE3" />
            <line x1="84" y1="20" x2="84" y2="50" stroke="#2A3347" />
            <line x1="156" y1="32" x2="156" y2="50" stroke="#2A3347" />
            <line x1="236" y1="20" x2="236" y2="64" stroke="#2A3347" />
            <text x="252" y="84" fill="#98BAE3" fontSize="10.5" fontFamily="monospace" stroke="none">ISO · DATUM</text>
          </g>
        )}

        {tema === 'electricidad' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Batería 12.6V + lazo de circuito con carga */}
            <rect x="64" y="48" width="76" height="54" rx="5" fill="#1A2436" stroke="#98BAE3" strokeWidth="2" />
            <rect x="76" y="41" width="12" height="7" fill="#F87171" stroke="none" />
            <rect x="116" y="41" width="12" height="7" fill="#6590CB" stroke="none" />
            <text x="80" y="80" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="monospace" stroke="none">12.6V</text>
            {/* Circuito cerrado */}
            <path d="M140 62 L274 62 L274 90 L140 90" stroke="#6590CB" />
            <circle cx="274" cy="76" r="14" fill="#3869B1" fillOpacity="0.35" stroke="#FACC15" strokeWidth="1.8" />
            <path d="M268 76 L272 70 L276 82 L280 76" stroke="#FACC15" strokeWidth="1.5" />
          </g>
        )}

        {tema === 'diagnostico' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Multímetro digital + señal cuadrada/analógica de sensor */}
            <rect x="68" y="28" width="70" height="92" rx="8" fill="#1A2436" stroke="#98BAE3" strokeWidth="2" />
            <rect x="78" y="38" width="50" height="24" rx="3" fill="#0F1419" stroke="#6590CB" />
            <text x="84" y="54" fill="#4ADE80" fontSize="11" fontWeight="700" fontFamily="monospace" stroke="none">4.85V</text>
            <circle cx="103" cy="86" r="15" fill="#0F1419" stroke="#6590CB" />
            <line x1="103" y1="86" x2="112" y2="77" stroke="#FFFFFF" strokeWidth="2" />
            {/* Onda de sensor en osciloscopio */}
            <rect x="166" y="38" width="132" height="72" rx="6" fill="#0F1419" stroke="#2A3347" />
            <path d="M178 84 L196 84 L196 54 L216 54 L216 84 L236 84 L236 54 L256 54 L256 84 L286 84" stroke="#4ADE80" strokeWidth="2" />
          </g>
        )}

        {tema === 'aire' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Árbol de manómetros Baja (azul) y Alta (rojo) + puente */}
            <circle cx="122" cy="72" r="28" fill="#1A2436" stroke="#6590CB" strokeWidth="2.2" />
            <line x1="122" y1="72" x2="108" y2="56" stroke="#98BAE3" strokeWidth="2" />
            <text x="108" y="90" fill="#98BAE3" fontSize="9.5" fontFamily="monospace" stroke="none">LOW</text>

            <circle cx="238" cy="72" r="28" fill="#1A2436" stroke="#F87171" strokeWidth="2.2" />
            <line x1="238" y1="72" x2="254" y2="56" stroke="#F87171" strokeWidth="2" />
            <text x="223" y="90" fill="#F87171" fontSize="9.5" fontFamily="monospace" stroke="none">HIGH</text>

            <path d="M150 72 L210 72 M180 72 L180 112" stroke="#98BAE3" strokeWidth="2" />
            <rect x="166" y="64" width="28" height="16" rx="3" fill="#3869B1" stroke="#FFFFFF" />
          </g>
        )}

        {tema === 'performance' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Caracola de turbo + curva de potencia/torque en dinamómetro */}
            <circle cx="114" cy="76" r="30" fill="#1A2436" stroke="#98BAE3" strokeWidth="2" />
            <circle cx="114" cy="76" r="13" fill="#3869B1" fillOpacity="0.4" stroke="#FFFFFF" />
            <path d="M114 46 L152 46 L152 60 L142 60" stroke="#98BAE3" strokeWidth="2" />
            {/* Gráfica Dyno */}
            <polyline points="184,104 184,38" stroke="#2A3347" />
            <polyline points="184,104 298,104" stroke="#2A3347" />
            <path d="M188 98 C212 92 236 62 292 44" stroke="#4ADE80" strokeWidth="2.2" />
            <path d="M188 92 C214 64 246 58 292 68" stroke="#6590CB" strokeWidth="1.8" strokeDasharray="4 3" />
          </g>
        )}

        {tema === 'gestion' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Tablero sombra 5S ordenado + lista de control de calidad */}
            <rect x="64" y="34" width="114" height="78" rx="6" fill="#1A2436" stroke="#6590CB" strokeWidth="2" />
            <line x1="88" y1="50" x2="88" y2="96" stroke="#98BAE3" strokeWidth="3" />
            <line x1="118" y1="54" x2="118" y2="96" stroke="#98BAE3" strokeWidth="2.5" />
            <line x1="148" y1="58" x2="148" y2="96" stroke="#98BAE3" strokeWidth="2" />
            {/* Tarjeta checklist 5S */}
            <rect x="202" y="34" width="94" height="78" rx="6" fill="#0F1419" stroke="#98BAE3" />
            <path d="M216 54 L222 60 L232 48" stroke="#4ADE80" strokeWidth="2" />
            <line x1="240" y1="55" x2="282" y2="55" stroke="#6590CB" />
            <path d="M216 78 L222 84 L232 72" stroke="#4ADE80" strokeWidth="2" />
            <line x1="240" y1="79" x2="282" y2="79" stroke="#6590CB" />
          </g>
        )}

        {tema === 'proyecto' && (
          <g stroke="#98BAE3" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Riel con 4 inyectores y probetas graduadas de 100 mL */}
            <rect x="76" y="30" width="208" height="12" rx="3" fill="#3869B1" stroke="#FFFFFF" />
            {[104, 154, 204, 254].map((x) => (
              <g key={x}>
                <rect x={x - 6} y="42" width="12" height="16" rx="2" fill="#1A2436" stroke="#98BAE3" />
                {/* Cono de aspersión */}
                <path d={`M${x} 58 L${x - 10} 78 M${x} 58 L${x + 10} 78`} stroke="#4ADE80" strokeWidth="1.2" strokeDasharray="2 2" />
                {/* Probeta graduada */}
                <rect x={x - 12} y="76" width="24" height="38" rx="2" fill="#0F1419" stroke="#6590CB" />
                <rect x={x - 10} y="96" width="20" height="16" fill="#3869B1" fillOpacity="0.45" stroke="none" />
              </g>
            ))}
          </g>
        )}

        {tema === 'ingles' && (
          <g stroke="#98BAE3" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Manual de servicio OEM bilingüe abierto */}
            <path d="M78 36 L176 42 L176 110 L78 104 Z" fill="#1A2436" stroke="#98BAE3" />
            <path d="M282 36 L184 42 L184 110 L282 104 Z" fill="#1A2436" stroke="#98BAE3" />
            <line x1="94" y1="56" x2="158" y2="59" stroke="#6590CB" />
            <line x1="94" y1="70" x2="148" y2="73" stroke="#6590CB" />
            <text x="94" y="90" fill="#FACC15" fontSize="9.5" fontWeight="700" fontFamily="monospace" stroke="none">TORQUE SPEC</text>
            <text x="198" y="64" fill="#FFFFFF" fontSize="10" fontWeight="700" fontFamily="monospace" stroke="none">OEM MANUAL</text>
            <text x="198" y="82" fill="#4ADE80" fontSize="9.5" fontFamily="monospace" stroke="none">CLEARANCE OK</text>
          </g>
        )}
      </svg>

      {/* Píldoras limpias en las esquinas superiores */}
      <div className="pointer-events-none absolute inset-x-3.5 top-3 flex items-center justify-between gap-2">
        {codigoOT ? (
          <span className="rounded-md border border-white/15 bg-[#0F1419]/85 px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-wider text-zr-blue-light backdrop-blur-sm">
            {codigoOT}
          </span>
        ) : (
          <span />
        )}
        <span className="rounded-md border border-white/10 bg-[#0F1419]/80 px-2.5 py-0.5 text-[11px] font-semibold text-zr-text-muted backdrop-blur-sm">
          {ETIQUETA_SISTEMA[tema]}
        </span>
      </div>
    </div>
  )
}
