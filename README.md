# ZR App — Plataforma académica de ZR Mecademy

Aplicación web instalable (PWA) para la gestión académica, operativa y financiera de ZR Mecademy.

---

## Empieza aquí (documentación estándar)

| Si necesitas… | Lee esto |
|---|---|
| **Relevo rápido entre sesiones** (qué versión va, qué sigue) | [`PROGRESO.md`](PROGRESO.md) *(leer siempre primero)* |
| **Fuente de verdad completa** (reglas, 24 épicos, 10 sprints, historial) | [`CLAUDE.md`](CLAUDE.md) |
| **Instrucciones de despliegue y migraciones en Staging** | [`docs/INSTRUCCIONES_TECNICO_STAGING.md`](docs/INSTRUCCIONES_TECNICO_STAGING.md) |
| **Mapa ordenado de toda la documentación** | [`docs/INDICE.md`](docs/INDICE.md) |
| **Flujo de trabajo en equipo y pruebas** | [`COLABORACION.md`](COLABORACION.md) · [`TESTING.md`](TESTING.md) |

---

## Ramas y entornos

| Rama | Entorno | Base de datos | Regla |
|---|---|---|---|
| `develop` | **Staging** (`zr-app-git-develop-mt-projects12.vercel.app`) | `zr-staging` (`iazqmnfekulxjcqelzog`) | Todo desarrollo y pruebas nuevas van aquí. |
| `main` | **Producción** | `zr-prod` | **Nunca** tocar ni mergear sin autorización explícita de dirección. |

---

## Estructura del repositorio

```
├── PROGRESO.md              Relevo rápido (<100 líneas) — punto de entrada
├── CLAUDE.md                Plan maestro, reglas técnicas y arquitectura
├── AGENTS.md                Redirección a CLAUDE.md
├── COLABORACION.md          Normas de trabajo compartido
├── TESTING.md               Guía de pruebas
├── app/                     Rutas Next.js App Router por rol
├── components/              Componentes compartidos
├── lib/                     Utilidades, clientes Supabase, tour y validadores
├── supabase/
│   ├── migrations/          Migraciones SQL inmutables (nunca editar una aplicada)
│   └── functions/           Edge Functions
├── spec/                    Contratos y especificaciones técnicas
└── docs/
    ├── INDICE.md            Índice maestro de documentación
    ├── reportes/            Auditorías, chequeos y planes de pase a producción
    ├── archivo/             Documentos históricos superados (no usar como fuente)
    └── fuentes/             PDFs y documentos originales de negocio
```

**Jerarquía cuando dos archivos se contradicen:**
`supabase/migrations/*.sql` › `PROGRESO.md` / `CLAUDE.md` › `spec/` › `docs/`

---

## Stack y comandos

- **Stack:** Next.js (App Router) + TypeScript · Supabase (Postgres, RLS, Auth, Storage, Edge Functions) · Tailwind CSS · PWA · Vercel.
- **Comandos útiles:**
  - `npm run dev` — servidor local
  - `npm run typecheck` — verificación de tipos TypeScript
  - `npm run build` — build de producción
  - `npm test` — pruebas unitarias / RLS

---

## Reglas no negociables

1. Todo trabajo nuevo va en `develop` (`zr-staging`); nunca directo a `main` (`zr-prod`).
2. Nunca se edita una migración ya aplicada; siempre se crea la siguiente numerada.
3. Toda tabla nueva lleva **RLS activo** desde su creación.
4. Toda función o pantalla nueva visible para un rol agrega su paso al Tour en `lib/tour-pasos.ts`.
5. Nunca leer, mostrar ni subir `.env*`, `.secrets/`, claves o contraseñas.
