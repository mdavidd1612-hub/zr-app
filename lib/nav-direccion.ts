import { type ItemBarra } from '@/components/ui/BarraFlotante'
import {
  IconoPanel, IconoEstudiantes, IconoPerfil, IconoNotas, IconoPersonal, IconoExamen,
  IconoDocumento, IconoCalendario, IconoCarnet, IconoProgreso, IconoDuda, IconoCalificar, IconoVideo, IconoAjustes,
} from '@/components/ui/Iconos'

/**
 * Menú propio de Dirección Académica y super_admin.
 * Los menús viven aquí como fuente única para los layouts de administración
 * y Unidades. Cualquier cambio de menú se hace SOLO en este archivo.
 */

export const NAV: ItemBarra[] = [
  { href: '/panel',        label: 'Panel',      Icono: IconoPanel },
  { href: '/asistencias',  label: 'Asistencia', Icono: IconoCalendario },
  { href: '/qr',           label: 'QR',         Icono: IconoCarnet },
  { href: '/perfil-admin', label: 'Perfil',     Icono: IconoPerfil },
]

const UNIDADES: ItemBarra = { href: '/unidades-docente', label: 'Unidades', Icono: IconoVideo }
const MATERIAL: ItemBarra = { href: '/material', label: 'Material', Icono: IconoDocumento }
const COMUNICADOS: ItemBarra = { href: '/comunicados', label: 'Comunicados', Icono: IconoDuda, grupo: 'Dirección académica' }

/** Píldora flotante del teléfono (máximo 5 secciones). */
export const NAV_DIRECCION: ItemBarra[] = [
  NAV[0], { href: '/cohortes', label: 'Programas', Icono: IconoProgreso }, UNIDADES, { href: '/notas-academicas', label: 'Notas', Icono: IconoNotas }, NAV[3],
]

export const NAV_SUPER: ItemBarra[] = [
  NAV[0],
  UNIDADES,
  { href: '/cohortes',      label: 'Programas', Icono: IconoProgreso },
  { href: '/configuracion', label: 'Ajustes',   Icono: IconoAjustes },
  NAV[3],
]

const FINANZAS: ItemBarra = { href: '/finanzas', label: 'Finanzas', Icono: IconoCalificar, grupo: 'Administración' }

export const TODAS: ItemBarra[] = [
  { ...NAV[0], grupo: 'General' },
  { href: '/inscribir',       label: 'Inscribir',       Icono: IconoEstudiantes, grupo: 'Estudiantes' },
  { href: '/estudiantes',     label: 'Estudiantes',     Icono: IconoEstudiantes, grupo: 'Estudiantes' },
  { ...NAV[1], grupo: 'Clase de hoy' },
  { ...NAV[2], grupo: 'Clase de hoy' },
  { href: '/calendario-general', label: 'Calendario general', Icono: IconoCalendario, grupo: 'Clase de hoy' },
  { href: '/personal',        label: 'Personal',        Icono: IconoPersonal,    grupo: 'Administración' },
  FINANZAS,
  { ...COMUNICADOS, grupo: 'Académico' },
  { ...NAV[3], grupo: 'Cuenta' },
]

export const TODAS_DIRECCION: ItemBarra[] = [
  TODAS[0],
  { href: '/estudiantes',          label: 'Estudiantes',  Icono: IconoEstudiantes, grupo: 'Estudiantes' },
  { ...NAV[1], grupo: 'Clase de hoy' },
  { ...NAV[2], grupo: 'Clase de hoy' },
  { ...UNIDADES, grupo: 'Académico' },
  { ...MATERIAL, grupo: 'Académico' },
  { href: '/notas-academicas',     label: 'Notas',        Icono: IconoNotas,    grupo: 'Académico' },
  { href: '/examenes-academicos',  label: 'Exámenes',     Icono: IconoExamen,   grupo: 'Académico' },
  { href: '/dudas-docente',        label: 'Dudas',        Icono: IconoDuda,     grupo: 'Académico' },
  COMUNICADOS,
  { href: '/personal',             label: 'Profesores',   Icono: IconoPersonal, grupo: 'Dirección académica' },
  { href: '/cohortes',             label: 'Programas',    Icono: IconoProgreso, grupo: 'Dirección académica' },
  { href: '/modulos',              label: 'Módulos',      Icono: IconoProgreso, grupo: 'Dirección académica' },
  { href: '/calendario-general',   label: 'Calendario general', Icono: IconoCalendario, grupo: 'Dirección académica' },
  { href: '/salones',              label: 'Salones',      Icono: IconoProgreso, grupo: 'Dirección académica' },
  { href: '/feedback-modulos',     label: 'Feedback',     Icono: IconoDuda,     grupo: 'Dirección académica' },
  { href: '/monitoreo',            label: 'Salud de la app', Icono: IconoProgreso, grupo: 'Dirección académica' },
  TODAS[TODAS.length - 1],
]

export const TODAS_SUPER: ItemBarra[] = [
  TODAS[0], TODAS[1], TODAS[2],
  { ...UNIDADES, grupo: 'Clase de hoy' },
  TODAS[3], TODAS[4],
  { href: '/personal',             label: 'Personal',      Icono: IconoPersonal, grupo: 'Dirección académica' },
  { ...MATERIAL, grupo: 'Dirección académica' },
  { ...COMUNICADOS, grupo: 'Dirección académica' },
  { href: '/cohortes',             label: 'Programas',     Icono: IconoProgreso, grupo: 'Dirección académica' },
  { href: '/notas-academicas',     label: 'Notas',         Icono: IconoNotas,    grupo: 'Dirección académica' },
  { href: '/examenes-academicos',  label: 'Exámenes',      Icono: IconoExamen,  grupo: 'Dirección académica' },
  { href: '/dudas-docente',        label: 'Dudas',         Icono: IconoDuda,    grupo: 'Dirección académica' },
  { href: '/modulos',              label: 'Módulos',       Icono: IconoProgreso, grupo: 'Dirección académica' },
  { href: '/calendario-general',   label: 'Calendario general', Icono: IconoCalendario, grupo: 'Dirección académica' },
  { href: '/salones',              label: 'Salones',       Icono: IconoProgreso, grupo: 'Dirección académica' },
  { href: '/feedback-modulos',     label: 'Feedback',      Icono: IconoDuda,     grupo: 'Dirección académica' },
  FINANZAS,
  { href: '/monitoreo',            label: 'Monitoreo',     Icono: IconoProgreso, grupo: 'Solo super admin' },
  { href: '/catalogo',             label: 'Catálogo',      Icono: IconoDocumento, grupo: 'Solo super admin' },
  { href: '/configuracion',        label: 'Configuración', Icono: IconoAjustes,   grupo: 'Solo super admin' },
  TODAS[TODAS.length - 1],
]
