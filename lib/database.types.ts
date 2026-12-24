export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          actor_profile_id: string | null
          created_at: string
          entity: string
          entity_id: string | null
          id: number
          metadata: Json
          student_id: string | null
        }
        Insert: {
          action: string
          actor_profile_id?: string | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: number
          metadata?: Json
          student_id?: string | null
        }
        Update: {
          action?: string
          actor_profile_id?: string | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: number
          metadata?: Json
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "activity_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "activity_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "activity_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "activity_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_sedes: {
        Row: {
          created_at: string
          id: string
          profile_id: string
          sede_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
          sede_id: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
          sede_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_sedes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_sedes_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      admins: {
        Row: {
          can_issue_certificates: boolean
          created_at: string
          id: string
          updated_at: string
        }
        Insert: {
          can_issue_certificates?: boolean
          created_at?: string
          id: string
          updated_at?: string
        }
        Update: {
          can_issue_certificates?: boolean
          created_at?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admins_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_cases: {
        Row: {
          created_at: string
          escenario: string
          generated_by: string | null
          id: string
          module_id: string
          preguntas: Json
          referencia: Json
          reflexion: string
          titulo: string
          weekday: number
        }
        Insert: {
          created_at?: string
          escenario: string
          generated_by?: string | null
          id?: string
          module_id: string
          preguntas: Json
          referencia: Json
          reflexion: string
          titulo: string
          weekday: number
        }
        Update: {
          created_at?: string
          escenario?: string
          generated_by?: string | null
          id?: string
          module_id?: string
          preguntas?: Json
          referencia?: Json
          reflexion?: string
          titulo?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_cases_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_cases_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      app_errors: {
        Row: {
          created_at: string
          id: string
          mensaje: string
          ruta: string | null
          user_id: string | null
          version: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          mensaje: string
          ruta?: string | null
          user_id?: string | null
          version?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mensaje?: string
          ruta?: string | null
          user_id?: string | null
          version?: string | null
        }
        Relationships: []
      }
      assignments: {
        Row: {
          created_at: string
          created_by: string | null
          due_at: string | null
          id: string
          instructions: string | null
          max_mb: number
          title: string
          unit_id: string
          updated_at: string
          weight: number | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          id?: string
          instructions?: string | null
          max_mb?: number
          title: string
          unit_id: string
          updated_at?: string
          weight?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          id?: string
          instructions?: string | null
          max_mb?: number
          title?: string
          unit_id?: string
          updated_at?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "assignments_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_resumen_unidad"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "assignments_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_units_status"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_events: {
        Row: {
          created_at: string
          device_id: string | null
          id: string
          manual_reason: string | null
          method: Database["public"]["Enums"]["attendance_method"]
          scanned_at: string
          scanned_by: string | null
          session_id: string
          snack_claimed_at: string | null
          snack_claimed_by: string | null
          status: string
          student_id: string
          synced_at: string | null
        }
        Insert: {
          created_at?: string
          device_id?: string | null
          id?: string
          manual_reason?: string | null
          method?: Database["public"]["Enums"]["attendance_method"]
          scanned_at?: string
          scanned_by?: string | null
          session_id: string
          snack_claimed_at?: string | null
          snack_claimed_by?: string | null
          status?: string
          student_id: string
          synced_at?: string | null
        }
        Update: {
          created_at?: string
          device_id?: string | null
          id?: string
          manual_reason?: string | null
          method?: Database["public"]["Enums"]["attendance_method"]
          scanned_at?: string
          scanned_by?: string | null
          session_id?: string
          snack_claimed_at?: string | null
          snack_claimed_by?: string | null
          status?: string
          student_id?: string
          synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_events_scanned_by_fkey"
            columns: ["scanned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "attendance_events_snack_claimed_by_fkey"
            columns: ["snack_claimed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_justifications: {
        Row: {
          id: string
          justified_at: string
          justified_by: string | null
          reason: string
          session_id: string
          student_id: string
        }
        Insert: {
          id?: string
          justified_at?: string
          justified_by?: string | null
          reason: string
          session_id: string
          student_id: string
        }
        Update: {
          id?: string
          justified_at?: string
          justified_by?: string | null
          reason?: string
          session_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_justifications_justified_by_fkey"
            columns: ["justified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_justifications_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_justifications_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "attendance_justifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_justifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_justifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_justifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_justifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_justifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_justifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_profile_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity: string
          entity_id: string | null
          id: number
        }
        Insert: {
          action: string
          actor_profile_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: number
        }
        Update: {
          action?: string
          actor_profile_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: number
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          created_at: string
          event_at: string
          id: string
          module_id: string
          source_id: string
          source_type: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          event_at: string
          id?: string
          module_id: string
          source_id: string
          source_type: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_at?: string
          id?: string
          module_id?: string
          source_id?: string
          source_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      case_completions: {
        Row: {
          case_date: string
          created_at: string
          id: string
          student_id: string
          weekday: number
        }
        Insert: {
          case_date: string
          created_at?: string
          id?: string
          student_id: string
          weekday: number
        }
        Update: {
          case_date?: string
          created_at?: string
          id?: string
          student_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "case_completions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_completions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "case_completions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "case_completions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "case_completions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "case_completions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_completions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      class_sessions: {
        Row: {
          closed_at: string | null
          cohort_id: string
          created_at: string
          id: string
          module_id: string
          notes: string | null
          opened_at: string | null
          rescheduled_from: string | null
          session_date: string
          status: Database["public"]["Enums"]["session_status"]
          teacher_id: string | null
          updated_at: string
          week_number: number
        }
        Insert: {
          closed_at?: string | null
          cohort_id: string
          created_at?: string
          id?: string
          module_id: string
          notes?: string | null
          opened_at?: string | null
          rescheduled_from?: string | null
          session_date: string
          status?: Database["public"]["Enums"]["session_status"]
          teacher_id?: string | null
          updated_at?: string
          week_number: number
        }
        Update: {
          closed_at?: string | null
          cohort_id?: string
          created_at?: string
          id?: string
          module_id?: string
          notes?: string | null
          opened_at?: string | null
          rescheduled_from?: string | null
          session_date?: string
          status?: Database["public"]["Enums"]["session_status"]
          teacher_id?: string | null
          updated_at?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "class_sessions_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sessions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sessions_rescheduled_from_fkey"
            columns: ["rescheduled_from"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sessions_rescheduled_from_fkey"
            columns: ["rescheduled_from"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "class_sessions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_class_exceptions: {
        Row: {
          cohort_id: string
          created_at: string
          created_by: string | null
          id: string
          new_date: string | null
          new_end: string | null
          new_start: string | null
          original_date: string
          reason: string | null
          room_id: string | null
        }
        Insert: {
          cohort_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          new_date?: string | null
          new_end?: string | null
          new_start?: string | null
          original_date: string
          reason?: string | null
          room_id?: string | null
        }
        Update: {
          cohort_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          new_date?: string | null
          new_end?: string | null
          new_start?: string | null
          original_date?: string
          reason?: string | null
          room_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cohort_class_exceptions_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_class_exceptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_class_exceptions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_module_calendar: {
        Row: {
          cohort_id: string
          created_at: string
          end_date: string
          id: string
          modalidad: string
          module_id: string
          start_date: string
        }
        Insert: {
          cohort_id: string
          created_at?: string
          end_date: string
          id?: string
          modalidad?: string
          module_id: string
          start_date: string
        }
        Update: {
          cohort_id?: string
          created_at?: string
          end_date?: string
          id?: string
          modalidad?: string
          module_id?: string
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohort_module_calendar_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_module_calendar_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_room_days: {
        Row: {
          class_date: string
          cohort_id: string
          created_at: string
          room_id: string
          set_by: string | null
        }
        Insert: {
          class_date: string
          cohort_id: string
          created_at?: string
          room_id: string
          set_by?: string | null
        }
        Update: {
          class_date?: string
          cohort_id?: string
          created_at?: string
          room_id?: string
          set_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cohort_room_days_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_room_days_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_room_days_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cohorts: {
        Row: {
          class_end: string | null
          class_start: string | null
          class_weekdays: number[] | null
          code_number: number | null
          created_at: string
          created_by: string | null
          current_module_id: string | null
          days: string | null
          id: string
          location: string | null
          name: string
          program_id: string
          schedule: string | null
          sede: string | null
          start_date: string
          status: Database["public"]["Enums"]["cohort_status"]
          teacher_id: string | null
          turno: string | null
          updated_at: string
        }
        Insert: {
          class_end?: string | null
          class_start?: string | null
          class_weekdays?: number[] | null
          code_number?: number | null
          created_at?: string
          created_by?: string | null
          current_module_id?: string | null
          days?: string | null
          id?: string
          location?: string | null
          name?: string
          program_id: string
          schedule?: string | null
          sede?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["cohort_status"]
          teacher_id?: string | null
          turno?: string | null
          updated_at?: string
        }
        Update: {
          class_end?: string | null
          class_start?: string | null
          class_weekdays?: number[] | null
          code_number?: number | null
          created_at?: string
          created_by?: string | null
          current_module_id?: string | null
          days?: string | null
          id?: string
          location?: string | null
          name?: string
          program_id?: string
          schedule?: string | null
          sede?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["cohort_status"]
          teacher_id?: string | null
          turno?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohorts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohorts_current_module_id_fkey"
            columns: ["current_module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohorts_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohorts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      content_access_events: {
        Row: {
          content_id: string | null
          created_at: string
          event: string
          file_type: string | null
          id: string
          outcome: string
          size_bytes: number | null
          user_agent: string | null
          user_id: string
          viewer: string | null
        }
        Insert: {
          content_id?: string | null
          created_at?: string
          event: string
          file_type?: string | null
          id?: string
          outcome: string
          size_bytes?: number | null
          user_agent?: string | null
          user_id?: string
          viewer?: string | null
        }
        Update: {
          content_id?: string | null
          created_at?: string
          event?: string
          file_type?: string | null
          id?: string
          outcome?: string
          size_bytes?: number | null
          user_agent?: string | null
          user_id?: string
          viewer?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_access_events_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_access_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_folders: {
        Row: {
          cohort_id: string | null
          created_at: string
          created_by: string | null
          id: string
          module_id: string
          name: string
          parent_folder_id: string | null
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          module_id: string
          name: string
          parent_folder_id?: string | null
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          module_id?: string
          name?: string
          parent_folder_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_folders_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_folders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_folders_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_folders_parent_folder_id_fkey"
            columns: ["parent_folder_id"]
            isOneToOne: false
            referencedRelation: "content_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          allow_download: boolean
          approval_status: Database["public"]["Enums"]["content_approval_status"]
          check_quiz_id: string | null
          cohort_id: string | null
          created_at: string
          description: string | null
          duration_seconds: number | null
          external_url: string | null
          extracted_text: string | null
          folder_id: string | null
          id: string
          is_published: boolean
          learning_guide_id: string | null
          mime_type: string | null
          module_id: string
          original_name: string | null
          review_message: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          show_progress: boolean
          size_bytes: number | null
          storage_path: string | null
          title: string
          type: Database["public"]["Enums"]["content_type"]
          unit_id: string | null
          updated_at: string
          uploaded_by: string | null
          visible_from: string | null
          week_number: number | null
        }
        Insert: {
          allow_download?: boolean
          approval_status?: Database["public"]["Enums"]["content_approval_status"]
          check_quiz_id?: string | null
          cohort_id?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          external_url?: string | null
          extracted_text?: string | null
          folder_id?: string | null
          id?: string
          is_published?: boolean
          learning_guide_id?: string | null
          mime_type?: string | null
          module_id: string
          original_name?: string | null
          review_message?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          show_progress?: boolean
          size_bytes?: number | null
          storage_path?: string | null
          title: string
          type: Database["public"]["Enums"]["content_type"]
          unit_id?: string | null
          updated_at?: string
          uploaded_by?: string | null
          visible_from?: string | null
          week_number?: number | null
        }
        Update: {
          allow_download?: boolean
          approval_status?: Database["public"]["Enums"]["content_approval_status"]
          check_quiz_id?: string | null
          cohort_id?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          external_url?: string | null
          extracted_text?: string | null
          folder_id?: string | null
          id?: string
          is_published?: boolean
          learning_guide_id?: string | null
          mime_type?: string | null
          module_id?: string
          original_name?: string | null
          review_message?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          show_progress?: boolean
          size_bytes?: number | null
          storage_path?: string | null
          title?: string
          type?: Database["public"]["Enums"]["content_type"]
          unit_id?: string | null
          updated_at?: string
          uploaded_by?: string | null
          visible_from?: string | null
          week_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "content_items_check_quiz_id_fkey"
            columns: ["check_quiz_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "content_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "learning_guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["learning_guide_id"]
          },
          {
            foreignKeyName: "content_items_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["learning_guide_id"]
          },
          {
            foreignKeyName: "content_items_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "content_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_resumen_unidad"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "content_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_units_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_views: {
        Row: {
          content_item_id: string
          id: string
          student_id: string
          viewed_at: string
        }
        Insert: {
          content_item_id: string
          id?: string
          student_id: string
          viewed_at?: string
        }
        Update: {
          content_item_id?: string
          id?: string
          student_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_views_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_views_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_views_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "content_views_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "content_views_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "content_views_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "content_views_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_views_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_checkin_codes: {
        Row: {
          checkin_date: string
          code: string
          rotated_at: string
        }
        Insert: {
          checkin_date: string
          code: string
          rotated_at?: string
        }
        Update: {
          checkin_date?: string
          code?: string
          rotated_at?: string
        }
        Relationships: []
      }
      daily_notification_log: {
        Row: {
          sent_on: string
          type: string
        }
        Insert: {
          sent_on?: string
          type: string
        }
        Update: {
          sent_on?: string
          type?: string
        }
        Relationships: []
      }
      daily_snack_codes: {
        Row: {
          checkin_date: string
          code: string
          rotated_at: string
        }
        Insert: {
          checkin_date: string
          code: string
          rotated_at?: string
        }
        Update: {
          checkin_date?: string
          code?: string
          rotated_at?: string
        }
        Relationships: []
      }
      doubt_responses: {
        Row: {
          body: string
          created_at: string
          doubt_id: string
          id: string
          is_official: boolean
          responder_id: string
        }
        Insert: {
          body: string
          created_at?: string
          doubt_id: string
          id?: string
          is_official?: boolean
          responder_id: string
        }
        Update: {
          body?: string
          created_at?: string
          doubt_id?: string
          id?: string
          is_official?: boolean
          responder_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doubt_responses_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_responses_responder_id_fkey"
            columns: ["responder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doubts: {
        Row: {
          assignment_id: string | null
          body: string
          content_item_id: string | null
          created_at: string
          exam_id: string | null
          id: string
          is_faq: boolean
          module_id: string | null
          status: Database["public"]["Enums"]["doubt_status"]
          student_id: string
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          assignment_id?: string | null
          body: string
          content_item_id?: string | null
          created_at?: string
          exam_id?: string | null
          id?: string
          is_faq?: boolean
          module_id?: string | null
          status?: Database["public"]["Enums"]["doubt_status"]
          student_id: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          assignment_id?: string | null
          body?: string
          content_item_id?: string | null
          created_at?: string
          exam_id?: string | null
          id?: string
          is_faq?: boolean
          module_id?: string | null
          status?: Database["public"]["Enums"]["doubt_status"]
          student_id?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doubts_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "doubts_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "doubts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "doubts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "doubts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "doubts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "doubts_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_resumen_unidad"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "doubts_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_units_status"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registrations: {
        Row: {
          consent: boolean
          created_at: string
          email: string
          event_key: string
          full_name: string
          id: string
          phone: string
          source: string
          source_detail: string | null
        }
        Insert: {
          consent: boolean
          created_at?: string
          email: string
          event_key?: string
          full_name: string
          id?: string
          phone: string
          source: string
          source_detail?: string | null
        }
        Update: {
          consent?: boolean
          created_at?: string
          email?: string
          event_key?: string
          full_name?: string
          id?: string
          phone?: string
          source?: string
          source_detail?: string | null
        }
        Relationships: []
      }
      exam_answers: {
        Row: {
          answer: Json | null
          attempt_id: string
          auto_graded: boolean
          awarded_points: number | null
          created_at: string
          graded_at: string | null
          graded_by: string | null
          id: string
          question_id: string
          teacher_feedback: string | null
          updated_at: string
        }
        Insert: {
          answer?: Json | null
          attempt_id: string
          auto_graded?: boolean
          awarded_points?: number | null
          created_at?: string
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          question_id: string
          teacher_feedback?: string | null
          updated_at?: string
        }
        Update: {
          answer?: Json | null
          attempt_id?: string
          auto_graded?: boolean
          awarded_points?: number | null
          created_at?: string
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          question_id?: string
          teacher_feedback?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_answers_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "exam_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_answers_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "exam_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "v_exam_questions_student"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_attempts: {
        Row: {
          attempt_number: number
          created_at: string
          exam_id: string
          expires_at: string | null
          graded_at: string | null
          id: string
          score_cap_applied: number | null
          seed: number
          started_at: string
          status: Database["public"]["Enums"]["attempt_status"]
          student_id: string
          submitted_at: string | null
          total_score: number | null
        }
        Insert: {
          attempt_number?: number
          created_at?: string
          exam_id: string
          expires_at?: string | null
          graded_at?: string | null
          id?: string
          score_cap_applied?: number | null
          seed?: number
          started_at?: string
          status?: Database["public"]["Enums"]["attempt_status"]
          student_id: string
          submitted_at?: string | null
          total_score?: number | null
        }
        Update: {
          attempt_number?: number
          created_at?: string
          exam_id?: string
          expires_at?: string | null
          graded_at?: string | null
          id?: string
          score_cap_applied?: number | null
          seed?: number
          started_at?: string
          status?: Database["public"]["Enums"]["attempt_status"]
          student_id?: string
          submitted_at?: string | null
          total_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_questions: {
        Row: {
          correct_answer: Json | null
          created_at: string
          exam_id: string
          id: string
          learning_guide_id: string | null
          options: Json | null
          order_index: number
          points: number
          rubric: string | null
          statement: string
          type: Database["public"]["Enums"]["question_type"]
        }
        Insert: {
          correct_answer?: Json | null
          created_at?: string
          exam_id: string
          id?: string
          learning_guide_id?: string | null
          options?: Json | null
          order_index: number
          points: number
          rubric?: string | null
          statement: string
          type: Database["public"]["Enums"]["question_type"]
        }
        Update: {
          correct_answer?: Json | null
          created_at?: string
          exam_id?: string
          id?: string
          learning_guide_id?: string | null
          options?: Json | null
          order_index?: number
          points?: number
          rubric?: string | null
          statement?: string
          type?: Database["public"]["Enums"]["question_type"]
        }
        Relationships: [
          {
            foreignKeyName: "exam_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_questions_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "learning_guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_questions_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["learning_guide_id"]
          },
          {
            foreignKeyName: "exam_questions_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["learning_guide_id"]
          },
        ]
      }
      exam_rehabilitation_requests: {
        Row: {
          attempt_id: string
          created_at: string
          exam_id: string
          id: string
          reason: string
          requested_at: string
          responded_at: string | null
          responded_by: string | null
          response_note: string | null
          status: Database["public"]["Enums"]["rehabilitation_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          attempt_id: string
          created_at?: string
          exam_id: string
          id?: string
          reason: string
          requested_at?: string
          responded_at?: string | null
          responded_by?: string | null
          response_note?: string | null
          status?: Database["public"]["Enums"]["rehabilitation_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          attempt_id?: string
          created_at?: string
          exam_id?: string
          id?: string
          reason?: string
          requested_at?: string
          responded_at?: string | null
          responded_by?: string | null
          response_note?: string | null
          status?: Database["public"]["Enums"]["rehabilitation_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_rehabilitation_requests_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "exam_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_responded_by_fkey"
            columns: ["responded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_rehabilitation_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_templates: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          payload: Json
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner_id: string
          payload: Json
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          payload?: Json
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_templates_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          closes_at: string | null
          cohort_id: string | null
          cooldown_hours: number
          created_at: string
          duration_minutes: number | null
          id: string
          instructions: string | null
          kind: string
          max_attempts: number
          max_score: number
          module_id: string
          opens_at: string | null
          passing_score: number
          published_at: string | null
          published_by: string | null
          questions_per_attempt: number | null
          retake_cap_pct: number | null
          retake_policy: string
          show_answers_after_close: boolean
          status: Database["public"]["Enums"]["exam_status"]
          teacher_id: string | null
          title: string
          unit_id: string | null
          updated_at: string
          weight: number | null
        }
        Insert: {
          closes_at?: string | null
          cohort_id?: string | null
          cooldown_hours?: number
          created_at?: string
          duration_minutes?: number | null
          id?: string
          instructions?: string | null
          kind?: string
          max_attempts?: number
          max_score?: number
          module_id: string
          opens_at?: string | null
          passing_score?: number
          published_at?: string | null
          published_by?: string | null
          questions_per_attempt?: number | null
          retake_cap_pct?: number | null
          retake_policy?: string
          show_answers_after_close?: boolean
          status?: Database["public"]["Enums"]["exam_status"]
          teacher_id?: string | null
          title: string
          unit_id?: string | null
          updated_at?: string
          weight?: number | null
        }
        Update: {
          closes_at?: string | null
          cohort_id?: string | null
          cooldown_hours?: number
          created_at?: string
          duration_minutes?: number | null
          id?: string
          instructions?: string | null
          kind?: string
          max_attempts?: number
          max_score?: number
          module_id?: string
          opens_at?: string | null
          passing_score?: number
          published_at?: string | null
          published_by?: string | null
          questions_per_attempt?: number | null
          retake_cap_pct?: number | null
          retake_policy?: string
          show_answers_after_close?: boolean
          status?: Database["public"]["Enums"]["exam_status"]
          teacher_id?: string | null
          title?: string
          unit_id?: string | null
          updated_at?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exams_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "exams_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_resumen_unidad"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "exams_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_units_status"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_macro: {
        Row: {
          answers: Json
          badge_issued: boolean
          badge_url: string | null
          id: string
          module_id: string
          open_answers: Json
          open_text: string | null
          student_id: string
          submitted_at: string
        }
        Insert: {
          answers?: Json
          badge_issued?: boolean
          badge_url?: string | null
          id?: string
          module_id: string
          open_answers?: Json
          open_text?: string | null
          student_id: string
          submitted_at?: string
        }
        Update: {
          answers?: Json
          badge_issued?: boolean
          badge_url?: string | null
          id?: string
          module_id?: string
          open_answers?: Json
          open_text?: string | null
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_macro_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_macro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_macro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "feedback_macro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "feedback_macro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "feedback_macro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "feedback_macro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_macro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_macro_windows: {
        Row: {
          closed_at: string | null
          cohort_id: string
          id: string
          module_id: string
          opened_at: string
          opened_by: string | null
        }
        Insert: {
          closed_at?: string | null
          cohort_id: string
          id?: string
          module_id: string
          opened_at?: string
          opened_by?: string | null
        }
        Update: {
          closed_at?: string | null
          cohort_id?: string
          id?: string
          module_id?: string
          opened_at?: string
          opened_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_macro_windows_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_macro_windows_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_macro_windows_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_micro: {
        Row: {
          answers: Json
          id: string
          session_id: string
          student_id: string
          submitted_at: string
        }
        Insert: {
          answers: Json
          id?: string
          session_id: string
          student_id: string
          submitted_at?: string
        }
        Update: {
          answers?: Json
          id?: string
          session_id?: string
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_micro_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_micro_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "feedback_micro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_micro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "feedback_micro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "feedback_micro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "feedback_micro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "feedback_micro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_micro_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_submissions: {
        Row: {
          cohort_id: string
          id: string
          module_id: string
          return_reason: string | null
          returned_at: string | null
          returned_by: string | null
          status: string
          submitted_at: string
          submitted_by: string | null
          validated_at: string | null
          validated_by: string | null
        }
        Insert: {
          cohort_id: string
          id?: string
          module_id: string
          return_reason?: string | null
          returned_at?: string | null
          returned_by?: string | null
          status: string
          submitted_at?: string
          submitted_by?: string | null
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          cohort_id?: string
          id?: string
          module_id?: string
          return_reason?: string | null
          returned_at?: string | null
          returned_by?: string | null
          status?: string
          submitted_at?: string
          submitted_by?: string | null
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grade_submissions_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_submissions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_submissions_returned_by_fkey"
            columns: ["returned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_submissions_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_submissions_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_validated_evals: {
        Row: {
          cohort_id: string
          definition_id: string
          module_id: string
          validated_at: string
          validated_by: string | null
        }
        Insert: {
          cohort_id: string
          definition_id: string
          module_id: string
          validated_at?: string
          validated_by?: string | null
        }
        Update: {
          cohort_id?: string
          definition_id?: string
          module_id?: string
          validated_at?: string
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grade_validated_evals_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_validated_evals_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "manual_exam_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_validated_evals_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_validated_evals_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      intervention_grants: {
        Row: {
          created_at: string
          exam_id: string
          granted_by: string
          id: string
          reason: string
          student_id: string
        }
        Insert: {
          created_at?: string
          exam_id: string
          granted_by: string
          id?: string
          reason: string
          student_id: string
        }
        Update: {
          created_at?: string
          exam_id?: string
          granted_by?: string
          id?: string
          reason?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "intervention_grants_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intervention_grants_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intervention_grants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intervention_grants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "intervention_grants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "intervention_grants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "intervention_grants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "intervention_grants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intervention_grants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_guides: {
        Row: {
          created_at: string
          digitized: boolean
          id: string
          module_id: string
          order_in_week: number
          practice_description: string | null
          pre_practice_description: string | null
          source_document_url: string | null
          sub_competency_name: string
          week_number: number
        }
        Insert: {
          created_at?: string
          digitized?: boolean
          id?: string
          module_id: string
          order_in_week?: number
          practice_description?: string | null
          pre_practice_description?: string | null
          source_document_url?: string | null
          sub_competency_name: string
          week_number: number
        }
        Update: {
          created_at?: string
          digitized?: boolean
          id?: string
          module_id?: string
          order_in_week?: number
          practice_description?: string | null
          pre_practice_description?: string | null
          source_document_url?: string | null
          sub_competency_name?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "learning_guides_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_exam_definitions: {
        Row: {
          cohort_id: string | null
          created_at: string
          created_by: string | null
          exam_date: string
          id: string
          kind: string
          kind_detail: string | null
          module_id: string
          passing_min: number
          scale_max: number
          sort_order: number | null
          source_assignment_id: string | null
          source_exam_id: string | null
          title: string
          weight_pct: number
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          exam_date: string
          id?: string
          kind?: string
          kind_detail?: string | null
          module_id: string
          passing_min?: number
          scale_max?: number
          sort_order?: number | null
          source_assignment_id?: string | null
          source_exam_id?: string | null
          title: string
          weight_pct?: number
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          exam_date?: string
          id?: string
          kind?: string
          kind_detail?: string | null
          module_id?: string
          passing_min?: number
          scale_max?: number
          sort_order?: number | null
          source_assignment_id?: string | null
          source_exam_id?: string | null
          title?: string
          weight_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "manual_exam_definitions_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_exam_definitions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_exam_definitions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_exam_definitions_source_assignment_id_fkey"
            columns: ["source_assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_exam_definitions_source_assignment_id_fkey"
            columns: ["source_assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "manual_exam_definitions_source_exam_id_fkey"
            columns: ["source_exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_exam_scores: {
        Row: {
          definition_id: string
          graded_at: string
          graded_by: string | null
          id: string
          score: number
          student_id: string
        }
        Insert: {
          definition_id: string
          graded_at?: string
          graded_by?: string | null
          id?: string
          score: number
          student_id: string
        }
        Update: {
          definition_id?: string
          graded_at?: string
          graded_by?: string | null
          id?: string
          score?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_exam_scores_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "manual_exam_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_exam_scores_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_exam_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_exam_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "manual_exam_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "manual_exam_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "manual_exam_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "manual_exam_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_exam_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      mastery_map: {
        Row: {
          created_at: string
          dominated_via: Database["public"]["Enums"]["mastery_source"] | null
          id: string
          learning_guide_id: string
          marked_at: string | null
          marked_by: string | null
          notes: string | null
          status: Database["public"]["Enums"]["mastery_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          dominated_via?: Database["public"]["Enums"]["mastery_source"] | null
          id?: string
          learning_guide_id: string
          marked_at?: string | null
          marked_by?: string | null
          notes?: string | null
          status?: Database["public"]["Enums"]["mastery_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          dominated_via?: Database["public"]["Enums"]["mastery_source"] | null
          id?: string
          learning_guide_id?: string
          marked_at?: string | null
          marked_by?: string | null
          notes?: string | null
          status?: Database["public"]["Enums"]["mastery_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mastery_map_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "learning_guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mastery_map_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["learning_guide_id"]
          },
          {
            foreignKeyName: "mastery_map_learning_guide_id_fkey"
            columns: ["learning_guide_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["learning_guide_id"]
          },
          {
            foreignKeyName: "mastery_map_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mastery_map_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mastery_map_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mastery_map_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mastery_map_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mastery_map_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mastery_map_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mastery_map_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      material_progress: {
        Row: {
          completed_at: string | null
          content_item_id: string
          first_viewed_at: string
          id: string
          last_viewed_at: string
          percent: number
          segments: Json
          student_id: string
          validated: boolean
        }
        Insert: {
          completed_at?: string | null
          content_item_id: string
          first_viewed_at?: string
          id?: string
          last_viewed_at?: string
          percent?: number
          segments?: Json
          student_id: string
          validated?: boolean
        }
        Update: {
          completed_at?: string | null
          content_item_id?: string
          first_viewed_at?: string
          id?: string
          last_viewed_at?: string
          percent?: number
          segments?: Json
          student_id?: string
          validated?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "material_progress_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "material_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "material_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "material_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "material_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      material_templates: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          payload: Json
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner_id: string
          payload?: Json
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          payload?: Json
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_templates_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      module_enrollments: {
        Row: {
          approved_at: string | null
          class_participation_score: number | null
          cohort_id: string
          created_at: string
          evaluated_pct: number
          final_score: number | null
          id: string
          module_id: string
          participation_score: number | null
          participation_weight: number
          passing_threshold: number
          practice_score: number | null
          puntualidad_manual: number | null
          puntualidad_sabados: number | null
          puntualidad_sabados_total: number | null
          status: Database["public"]["Enums"]["enrollment_status"]
          student_id: string
          theory_score: number | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          class_participation_score?: number | null
          cohort_id: string
          created_at?: string
          evaluated_pct?: number
          final_score?: number | null
          id?: string
          module_id: string
          participation_score?: number | null
          participation_weight?: number
          passing_threshold: number
          practice_score?: number | null
          puntualidad_manual?: number | null
          puntualidad_sabados?: number | null
          puntualidad_sabados_total?: number | null
          status?: Database["public"]["Enums"]["enrollment_status"]
          student_id: string
          theory_score?: number | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          class_participation_score?: number | null
          cohort_id?: string
          created_at?: string
          evaluated_pct?: number
          final_score?: number | null
          id?: string
          module_id?: string
          participation_score?: number | null
          participation_weight?: number
          passing_threshold?: number
          practice_score?: number | null
          puntualidad_manual?: number | null
          puntualidad_sabados?: number | null
          puntualidad_sabados_total?: number | null
          status?: Database["public"]["Enums"]["enrollment_status"]
          student_id?: string
          theory_score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_enrollments_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_enrollments_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "module_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "module_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "module_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "module_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          competencias: string[] | null
          created_at: string
          description: string | null
          duration_weeks: number
          id: string
          inces_homologado: boolean
          is_complementario: boolean
          name: string
          order_index: number
          program_id: string
          resumen_largo: string | null
        }
        Insert: {
          competencias?: string[] | null
          created_at?: string
          description?: string | null
          duration_weeks?: number
          id?: string
          inces_homologado?: boolean
          is_complementario?: boolean
          name: string
          order_index: number
          program_id: string
          resumen_largo?: string | null
        }
        Update: {
          competencias?: string[] | null
          created_at?: string
          description?: string | null
          duration_weeks?: number
          id?: string
          inces_homologado?: boolean
          is_complementario?: boolean
          name?: string
          order_index?: number
          program_id?: string
          resumen_largo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "modules_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          id: string
          payload: Json | null
          profile_id: string
          read_at: string | null
          sent_at: string | null
          title: string
          type: string
        }
        Insert: {
          body: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          payload?: Json | null
          profile_id: string
          read_at?: string | null
          sent_at?: string | null
          title: string
          type: string
        }
        Update: {
          body?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          payload?: Json | null
          profile_id?: string
          read_at?: string | null
          sent_at?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      parental_consents: {
        Row: {
          consent_type: Database["public"]["Enums"]["consent_type"]
          created_at: string
          document_url: string | null
          id: string
          method: Database["public"]["Enums"]["consent_method"]
          representative_age: number | null
          representative_cedula: string
          representative_email: string
          representative_id_document_url: string | null
          representative_name: string
          representative_nationality: string | null
          representative_occupation: string | null
          representative_phone: string | null
          representative_relationship: string | null
          signed_at: string
          student_id: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          consent_type: Database["public"]["Enums"]["consent_type"]
          created_at?: string
          document_url?: string | null
          id?: string
          method: Database["public"]["Enums"]["consent_method"]
          representative_age?: number | null
          representative_cedula: string
          representative_email: string
          representative_id_document_url?: string | null
          representative_name: string
          representative_nationality?: string | null
          representative_occupation?: string | null
          representative_phone?: string | null
          representative_relationship?: string | null
          signed_at?: string
          student_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          consent_type?: Database["public"]["Enums"]["consent_type"]
          created_at?: string
          document_url?: string | null
          id?: string
          method?: Database["public"]["Enums"]["consent_method"]
          representative_age?: number | null
          representative_cedula?: string
          representative_email?: string
          representative_id_document_url?: string | null
          representative_name?: string
          representative_nationality?: string | null
          representative_occupation?: string | null
          representative_phone?: string | null
          representative_relationship?: string | null
          signed_at?: string
          student_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parental_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parental_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "parental_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "parental_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "parental_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "parental_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parental_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parental_consents_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["id"]
          },
        ]
      }
      professor_applications: {
        Row: {
          cedula: string
          cohort_id: string | null
          contact_email: string
          created_at: string
          full_name: string
          id: string
          phone: string | null
          profile_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          cedula: string
          cohort_id?: string | null
          contact_email: string
          created_at?: string
          full_name: string
          id?: string
          phone?: string | null
          profile_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          cedula?: string
          cohort_id?: string | null
          contact_email?: string
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          profile_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "professor_applications_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professor_applications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professor_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_roles: {
        Row: {
          created_at: string
          id: string
          profile_id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: [
          {
            foreignKeyName: "profile_roles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          cedula: string
          contact_email: string
          created_at: string
          full_name: string
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["profile_status"]
          tour_pasos_vistos: string[]
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          cedula: string
          contact_email: string
          created_at?: string
          full_name: string
          id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["profile_status"]
          tour_pasos_vistos?: string[]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          cedula?: string
          contact_email?: string
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["profile_status"]
          tour_pasos_vistos?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      programs: {
        Row: {
          created_at: string
          default_monthly_fee_usd: number
          id: string
          name: string
          sede_id: string
          siglas: string
          tipo: string
          total_duration_months: number
          total_modules: number
        }
        Insert: {
          created_at?: string
          default_monthly_fee_usd?: number
          id?: string
          name: string
          sede_id: string
          siglas: string
          tipo?: string
          total_duration_months?: number
          total_modules?: number
        }
        Update: {
          created_at?: string
          default_monthly_fee_usd?: number
          id?: string
          name?: string
          sede_id?: string
          siglas?: string
          tipo?: string
          total_duration_months?: number
          total_modules?: number
        }
        Relationships: [
          {
            foreignKeyName: "programs_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          profile_id: string
          user_agent: string | null
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          profile_id: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          profile_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          nombre: string
          sede_id: string
        }
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre: string
          sede_id: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre?: string
          sede_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      sedes: {
        Row: {
          activa: boolean
          created_at: string
          id: string
          nombre: string
        }
        Insert: {
          activa?: boolean
          created_at?: string
          id?: string
          nombre: string
        }
        Update: {
          activa?: boolean
          created_at?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      session_checkin_codes: {
        Row: {
          code: string
          issued_by: string | null
          rotated_at: string
          session_id: string
        }
        Insert: {
          code: string
          issued_by?: string | null
          rotated_at?: string
          session_id: string
        }
        Update: {
          code?: string
          issued_by?: string | null
          rotated_at?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_checkin_codes_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_checkin_codes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_checkin_codes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["session_id"]
          },
        ]
      }
      snack_overrides: {
        Row: {
          checkin_date: string
          estado: string
          set_at: string
          set_by: string | null
          turno: string
        }
        Insert: {
          checkin_date: string
          estado: string
          set_at?: string
          set_by?: string | null
          turno: string
        }
        Update: {
          checkin_date?: string
          estado?: string
          set_at?: string
          set_by?: string | null
          turno?: string
        }
        Relationships: [
          {
            foreignKeyName: "snack_overrides_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_profile_details: {
        Row: {
          completed_at: string
          current_school_grade: string | null
          currently_studying: boolean
          education_level: string
          education_status: string
          employment_status: string
          ethnicity: string
          gender: string
          has_teaching_experience: boolean
          health_conditions: string[]
          id: string
          marital_status: string
          nationality: string
          student_id: string
          teaching_area: string | null
          years_of_experience: number | null
        }
        Insert: {
          completed_at?: string
          current_school_grade?: string | null
          currently_studying: boolean
          education_level: string
          education_status: string
          employment_status: string
          ethnicity: string
          gender: string
          has_teaching_experience: boolean
          health_conditions?: string[]
          id?: string
          marital_status: string
          nationality: string
          student_id: string
          teaching_area?: string | null
          years_of_experience?: number | null
        }
        Update: {
          completed_at?: string
          current_school_grade?: string | null
          currently_studying?: boolean
          education_level?: string
          education_status?: string
          employment_status?: string
          ethnicity?: string
          gender?: string
          has_teaching_experience?: boolean
          health_conditions?: string[]
          id?: string
          marital_status?: string
          nationality?: string
          student_id?: string
          teaching_area?: string | null
          years_of_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "student_profile_details_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_profile_details_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_profile_details_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_profile_details_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_profile_details_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_profile_details_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_profile_details_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      student_qr_secrets: {
        Row: {
          created_at: string
          rotated_at: string
          secret: string
          student_id: string
        }
        Insert: {
          created_at?: string
          rotated_at?: string
          secret: string
          student_id: string
        }
        Update: {
          created_at?: string
          rotated_at?: string
          secret?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_qr_secrets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_qr_secrets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_qr_secrets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_qr_secrets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_qr_secrets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_qr_secrets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_qr_secrets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          birth_date: string
          cohort_id: string | null
          created_at: string
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          enrolled_by: string | null
          enrollment_date: string
          id: string
          onboarding_status: Database["public"]["Enums"]["onboarding_status"]
          payment_pending_until: string | null
          payment_status: string
          student_code: string | null
          tour_completed_at: string | null
          trust_level: number | null
          updated_at: string
          validated_at: string | null
          validated_by: string | null
        }
        Insert: {
          address?: string | null
          birth_date: string
          cohort_id?: string | null
          created_at?: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          enrolled_by?: string | null
          enrollment_date?: string
          id: string
          onboarding_status?: Database["public"]["Enums"]["onboarding_status"]
          payment_pending_until?: string | null
          payment_status?: string
          student_code?: string | null
          tour_completed_at?: string | null
          trust_level?: number | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          address?: string | null
          birth_date?: string
          cohort_id?: string | null
          created_at?: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          enrolled_by?: string | null
          enrollment_date?: string
          id?: string
          onboarding_status?: Database["public"]["Enums"]["onboarding_status"]
          payment_pending_until?: string | null
          payment_status?: string
          student_code?: string | null
          tour_completed_at?: string | null
          trust_level?: number | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_students_cohort"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_enrolled_by_fkey"
            columns: ["enrolled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          assignment_id: string
          feedback: string | null
          file_path: string
          grade: number | null
          graded_at: string | null
          graded_by: string | null
          id: string
          mime_type: string
          size_bytes: number
          student_id: string
          submitted_at: string
          version: number
        }
        Insert: {
          assignment_id: string
          feedback?: string | null
          file_path: string
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          mime_type: string
          size_bytes: number
          student_id: string
          submitted_at?: string
          version?: number
        }
        Update: {
          assignment_id?: string
          feedback?: string | null
          file_path?: string
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          mime_type?: string
          size_bytes?: number
          student_id?: string
          submitted_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "submissions_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      system_config: {
        Row: {
          description: string
          is_public: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          description: string
          is_public?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          description?: string
          is_public?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "system_config_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      system_config_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: number
          key: string
          new_value: Json
          old_value: Json | null
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: number
          key: string
          new_value: Json
          old_value?: Json | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: number
          key?: string
          new_value?: Json
          old_value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "system_config_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_module_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          cohort_id: string | null
          id: string
          module_id: string
          teacher_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          cohort_id?: string | null
          id?: string
          module_id: string
          teacher_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          cohort_id?: string | null
          id?: string
          module_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_module_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_module_assignments_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_module_assignments_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_module_assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teachers: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          specialties: string[]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          is_active?: boolean
          specialties?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          specialties?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teachers_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      terms_acceptances: {
        Row: {
          accepted_at: string
          id: string
          ip_address: string | null
          terms_version: number
          user_id: string
        }
        Insert: {
          accepted_at?: string
          id?: string
          ip_address?: string | null
          terms_version: number
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          ip_address?: string | null
          terms_version?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "terms_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_items: {
        Row: {
          assignment_id: string | null
          content_item_id: string | null
          created_at: string
          exam_id: string | null
          id: string
          order_index: number
          required: boolean
          type: Database["public"]["Enums"]["unit_item_type"]
          unit_id: string
          visible: boolean
          visible_from: string | null
          visible_until: string | null
        }
        Insert: {
          assignment_id?: string | null
          content_item_id?: string | null
          created_at?: string
          exam_id?: string | null
          id?: string
          order_index: number
          required?: boolean
          type: Database["public"]["Enums"]["unit_item_type"]
          unit_id: string
          visible?: boolean
          visible_from?: string | null
          visible_until?: string | null
        }
        Update: {
          assignment_id?: string | null
          content_item_id?: string | null
          created_at?: string
          exam_id?: string | null
          id?: string
          order_index?: number
          required?: boolean
          type?: Database["public"]["Enums"]["unit_item_type"]
          unit_id?: string
          visible?: boolean
          visible_from?: string | null
          visible_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_unit_items_assignment"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_unit_items_assignment"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "unit_items_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_items_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "unit_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_resumen_unidad"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "unit_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "v_units_status"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_templates: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          payload: Json
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner_id: string
          payload: Json
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          payload?: Json
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_templates_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          banner_color: string | null
          banner_image_path: string | null
          banner_image_position: number
          close_at: string | null
          cohort_id: string | null
          created_at: string
          created_by: string | null
          gate_exam_id: string | null
          gate_mode: string
          id: string
          manual_status:
            | Database["public"]["Enums"]["unit_manual_status"]
            | null
          module_id: string
          open_at: string | null
          order_index: number
          prerequisite_unit_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          banner_color?: string | null
          banner_image_path?: string | null
          banner_image_position?: number
          close_at?: string | null
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          gate_exam_id?: string | null
          gate_mode?: string
          id?: string
          manual_status?:
            | Database["public"]["Enums"]["unit_manual_status"]
            | null
          module_id: string
          open_at?: string | null
          order_index: number
          prerequisite_unit_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          banner_color?: string | null
          banner_image_path?: string | null
          banner_image_position?: number
          close_at?: string | null
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          gate_exam_id?: string | null
          gate_mode?: string
          id?: string
          manual_status?:
            | Database["public"]["Enums"]["unit_manual_status"]
            | null
          module_id?: string
          open_at?: string | null
          order_index?: number
          prerequisite_unit_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_gate_exam_id_fkey"
            columns: ["gate_exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_prerequisite_unit_id_fkey"
            columns: ["prerequisite_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_prerequisite_unit_id_fkey"
            columns: ["prerequisite_unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "units_prerequisite_unit_id_fkey"
            columns: ["prerequisite_unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_resumen_unidad"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "units_prerequisite_unit_id_fkey"
            columns: ["prerequisite_unit_id"]
            isOneToOne: false
            referencedRelation: "v_units_status"
            referencedColumns: ["id"]
          },
        ]
      }
      zr_coffee_products: {
        Row: {
          active: boolean
          cost: number
          created_at: string
          id: string
          margin_pct: number | null
          name: string
          stock: number
          total_repuesto: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          cost: number
          created_at?: string
          id?: string
          margin_pct?: number | null
          name: string
          stock?: number
          total_repuesto?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          cost?: number
          created_at?: string
          id?: string
          margin_pct?: number | null
          name?: string
          stock?: number
          total_repuesto?: number
          updated_at?: string
        }
        Relationships: []
      }
      zr_coffee_sales: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          registered_by: string | null
          sold_at: string
          tasa_usada: number | null
          total: number | null
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          registered_by?: string | null
          sold_at?: string
          tasa_usada?: number | null
          total?: number | null
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          registered_by?: string | null
          sold_at?: string
          tasa_usada?: number | null
          total?: number | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "zr_coffee_sales_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "zr_coffee_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zr_coffee_sales_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      zr_coffee_tasa_cambio: {
        Row: {
          fecha: string
          registrado_por: string | null
          tasa: number
          updated_at: string
        }
        Insert: {
          fecha: string
          registrado_por?: string | null
          tasa: number
          updated_at?: string
        }
        Update: {
          fecha?: string
          registrado_por?: string | null
          tasa?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "zr_coffee_tasa_cambio_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_rates: {
        Row: {
          rate_date: string
          usd_to_ves: number
          source: string
          updated_at: string
        }
        Insert: {
          rate_date: string
          usd_to_ves: number
          source?: string
          updated_at?: string
        }
        Update: {
          rate_date?: string
          usd_to_ves?: number
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_accounts: {
        Row: {
          id: string
          channel: string
          label: string
          bank_name: string | null
          account_holder: string | null
          rif_or_id: string | null
          phone_or_account: string | null
          instructions: string | null
          currency: string
          is_active: boolean
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          channel: string
          label: string
          bank_name?: string | null
          account_holder?: string | null
          rif_or_id?: string | null
          phone_or_account?: string | null
          instructions?: string | null
          currency?: string
          is_active?: boolean
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          channel?: string
          label?: string
          bank_name?: string | null
          account_holder?: string | null
          rif_or_id?: string | null
          phone_or_account?: string | null
          instructions?: string | null
          currency?: string
          is_active?: boolean
          sort_order?: number
          created_at?: string
        }
        Relationships: []
      }
      student_billing_profiles: {
        Row: {
          student_id: string
          monthly_fee_usd: number
          cashea_mode_enabled: boolean
          punctuality_level: number
          on_time_payments_count: number
          credit_balance_usd: number
          notes: string | null
          updated_at: string
        }
        Insert: {
          student_id: string
          monthly_fee_usd?: number
          cashea_mode_enabled?: boolean
          punctuality_level?: number
          on_time_payments_count?: number
          credit_balance_usd?: number
          notes?: string | null
          updated_at?: string
        }
        Update: {
          student_id?: string
          monthly_fee_usd?: number
          cashea_mode_enabled?: boolean
          punctuality_level?: number
          on_time_payments_count?: number
          credit_balance_usd?: number
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      student_charges: {
        Row: {
          id: string
          student_id: string
          period_month: string
          charge_type: string
          concept: string
          amount_usd: number
          paid_usd: number
          due_date: string | null
          installment_number: number | null
          total_installments: number | null
          status: string
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          student_id: string
          period_month: string
          charge_type?: string
          concept: string
          amount_usd: number
          paid_usd?: number
          due_date?: string | null
          installment_number?: number | null
          total_installments?: number | null
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          period_month?: string
          charge_type?: string
          concept?: string
          amount_usd?: number
          paid_usd?: number
          due_date?: string | null
          installment_number?: number | null
          total_installments?: number | null
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_reports: {
        Row: {
          id: string
          student_id: string
          charge_id: string | null
          period_month: string
          payment_type: string
          concept: string | null
          payment_channel: string
          destination_account_id: string | null
          destination_account_label: string | null
          origin_bank: string | null
          reference_number: string | null
          payment_date: string
          bcv_rate_applied: number
          original_currency: string
          reported_amount_ves: number
          reported_amount_usd: number
          approved_amount_ves: number | null
          approved_amount_usd: number | null
          receipt_path: string | null
          receipt_folio: string | null
          status: string
          rejection_reason: string | null
          admin_notes: string | null
          created_by: string | null
          reviewed_by: string | null
          reviewed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          student_id: string
          charge_id?: string | null
          period_month: string
          payment_type?: string
          concept?: string | null
          payment_channel: string
          destination_account_id?: string | null
          destination_account_label?: string | null
          origin_bank?: string | null
          reference_number?: string | null
          payment_date: string
          bcv_rate_applied: number
          original_currency?: string
          reported_amount_ves?: number
          reported_amount_usd?: number
          approved_amount_ves?: number | null
          approved_amount_usd?: number | null
          receipt_path?: string | null
          receipt_folio?: string | null
          status?: string
          rejection_reason?: string | null
          admin_notes?: string | null
          created_by?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          charge_id?: string | null
          period_month?: string
          payment_type?: string
          concept?: string | null
          payment_channel?: string
          destination_account_id?: string | null
          destination_account_label?: string | null
          origin_bank?: string | null
          reference_number?: string | null
          payment_date?: string
          bcv_rate_applied?: number
          original_currency?: string
          reported_amount_ves?: number
          reported_amount_usd?: number
          approved_amount_ves?: number | null
          approved_amount_usd?: number | null
          receipt_path?: string | null
          receipt_folio?: string | null
          status?: string
          rejection_reason?: string | null
          admin_notes?: string | null
          created_by?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_assignment_status: {
        Row: {
          assignment_id: string | null
          assignment_title: string | null
          cedula: string | null
          due_at: string | null
          file_path: string | null
          full_name: string | null
          grade: number | null
          module_name: string | null
          program_name: string | null
          status: string | null
          student_id: string | null
          submission_id: string | null
          submitted_at: string | null
          unit_title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_aula_progreso_estudiante: {
        Row: {
          materiales_completados: number | null
          materiales_total: number | null
          mejor_nota_certificacion: number | null
          student_id: string | null
          unit_id: string | null
          unit_title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_aula_resumen_unidad: {
        Row: {
          avance_materiales_pct: number | null
          estudiantes: number | null
          module_id: string | null
          promedio_certificacion: number | null
          unit_id: string | null
          unit_title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "units_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      v_exam_best_score: {
        Row: {
          best_score: number | null
          exam_id: string | null
          student_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_assignment_status"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_mi_dominio"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_students_blocked"
            referencedColumns: ["id"]
          },
        ]
      }
      v_exam_questions_student: {
        Row: {
          exam_id: string | null
          id: string | null
          options: Json | null
          order_index: number | null
          points: number | null
          statement: string | null
          type: Database["public"]["Enums"]["question_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      v_feedback_macro_comments: {
        Row: {
          cohort_id: string | null
          comment: string | null
          module_id: string | null
          question: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_macro_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_students_cohort"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      v_feedback_macro_summary: {
        Row: {
          avg_score: number | null
          cohort_id: string | null
          cohort_name: string | null
          module_id: string | null
          module_name: string | null
          question: string | null
          response_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_macro_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_students_cohort"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      v_feedback_session_summary: {
        Row: {
          avg_score: number | null
          question: string | null
          response_count: number | null
          session_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_micro_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_micro_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_proximo_sabado"
            referencedColumns: ["session_id"]
          },
        ]
      }
      v_mi_dominio: {
        Row: {
          dominated_via: Database["public"]["Enums"]["mastery_source"] | null
          learning_guide_id: string | null
          marked_at: string | null
          module_id: string | null
          module_name: string | null
          order_in_week: number | null
          status: Database["public"]["Enums"]["mastery_status"] | null
          student_id: string | null
          sub_competency_name: string | null
          week_number: number | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_guides_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_proximo_sabado: {
        Row: {
          learning_guide_id: string | null
          module_name: string | null
          practice_description: string | null
          pre_practice_description: string | null
          session_date: string | null
          session_id: string | null
          student_id: string | null
          sub_competency_name: string | null
          week_number: number | null
        }
        Relationships: [
          {
            foreignKeyName: "students_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_students: {
        Row: {
          address: string | null
          age_years: number | null
          avatar_url: string | null
          birth_date: string | null
          cedula: string | null
          cohort_id: string | null
          contact_email: string | null
          created_at: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          enrollment_date: string | null
          full_name: string | null
          id: string | null
          is_minor: boolean | null
          onboarding_status:
            | Database["public"]["Enums"]["onboarding_status"]
            | null
          payment_pending_until: string | null
          payment_status: string | null
          phone: string | null
          status: Database["public"]["Enums"]["profile_status"] | null
          validated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_students_cohort"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_students_blocked: {
        Row: {
          age_years: number | null
          cedula: string | null
          cohort_id: string | null
          consent_unverified: boolean | null
          contact_email: string | null
          full_name: string | null
          id: string | null
          missing_consent: boolean | null
          onboarding_status:
            | Database["public"]["Enums"]["onboarding_status"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_students_cohort"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_units_status: {
        Row: {
          close_at: string | null
          cohort_id: string | null
          created_at: string | null
          created_by: string | null
          effective_status: string | null
          id: string | null
          manual_status:
            | Database["public"]["Enums"]["unit_manual_status"]
            | null
          module_id: string | null
          open_at: string | null
          order_index: number | null
          prerequisite_met: boolean | null
          prerequisite_unit_id: string | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          close_at?: string | null
          cohort_id?: string | null
          created_at?: string | null
          created_by?: string | null
          effective_status?: never
          id?: string | null
          manual_status?:
            | Database["public"]["Enums"]["unit_manual_status"]
            | null
          module_id?: string | null
          open_at?: string | null
          order_index?: number | null
          prerequisite_met?: never
          prerequisite_unit_id?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          close_at?: string | null
          cohort_id?: string | null
          created_at?: string | null
          created_by?: string | null
          effective_status?: never
          id?: string | null
          manual_status?:
            | Database["public"]["Enums"]["unit_manual_status"]
            | null
          module_id?: string | null
          open_at?: string | null
          order_index?: number | null
          prerequisite_met?: never
          prerequisite_unit_id?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "units_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_prerequisite_unit_id_fkey"
            columns: ["prerequisite_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_prerequisite_unit_id_fkey"
            columns: ["prerequisite_unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_progreso_estudiante"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "units_prerequisite_unit_id_fkey"
            columns: ["prerequisite_unit_id"]
            isOneToOne: false
            referencedRelation: "v_aula_resumen_unidad"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "units_prerequisite_unit_id_fkey"
            columns: ["prerequisite_unit_id"]
            isOneToOne: false
            referencedRelation: "v_units_status"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      activar_plan_cashea_mes: {
        Args: {
          p_student_id: string
          p_period_month: string
          p_mas_cuotas?: boolean
        }
        Returns: Json
      }
      aprobar_reporte_pago: {
        Args: {
          p_report_id: string
          p_approved_usd: number
          p_approved_ves: number
          p_bcv_rate: number
          p_admin_notes?: string | null
        }
        Returns: Json
      }
      cachear_tasa_bcv: {
        Args: {
          p_rate_date: string
          p_usd_to_ves: number
          p_source?: string
        }
        Returns: undefined
      }
      rechazar_reporte_pago: {
        Args: {
          p_report_id: string
          p_reason: string
        }
        Returns: Json
      }
      crear_programa_academico: {
        Args: {
          p_nombre: string
          p_siglas: string
          p_sede_id: string
          p_tipo?: string
          p_clonar_de?: string | null
          p_mensualidad_usd?: number
          p_semanas_curso?: number
          p_descripcion?: string | null
        }
        Returns: string
      }
      reordenar_modulo_programa: {
        Args: {
          p_nombre_modulo: string
          p_direccion: string
          p_program_id?: string | null
        }
        Returns: Json
      }
      fn_autoplanificar_cohorte: {
        Args: {
          p_cohort_id: string
          p_fecha_inicio?: string | null
          p_module_ids?: string[] | null
          p_reemplazar?: boolean
          p_semanas_por_modulo?: number | null
        }
        Returns: Json
      }
      fn_editar_tramo_calendario: {
        Args: {
          p_tramo_id: string
          p_accion: string
          p_semanas_delta?: number
          p_fecha_corte?: string | null
          p_semanas_pausa?: number
          p_encadenar?: boolean
        }
        Returns: Json
      }
      generar_cargos_mes: {
        Args: {
          p_period_month?: string | null
        }
        Returns: Json
      }
      a_romano: { Args: { n: number }; Returns: string }
      admin_ve_cohorte: { Args: { p_cohort_id: string }; Returns: boolean }
      admin_ve_estudiante: { Args: { p_student_id: string }; Returns: boolean }
      admin_ve_sede: { Args: { p_sede_id: string }; Returns: boolean }
      age_years: { Args: { p_birth_date: string }; Returns: number }
      auth_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      calc_final_score: {
        Args: {
          p_participation: number
          p_practice: number
          p_theory: number
          p_weight: number
        }
        Returns: number
      }
      can_see_student: { Args: { p_student: string }; Returns: boolean }
      cfg: { Args: { p_key: string }; Returns: Json }
      cfg_int: { Args: { p_default: number; p_key: string }; Returns: number }
      cfg_num: { Args: { p_default: number; p_key: string }; Returns: number }
      cfg_turno: { Args: { p_key: string; p_turno: string }; Returns: Json }
      cohorte_esta_vacia: { Args: { p_cohort_id: string }; Returns: boolean }
      crear_curso: {
        Args: {
          p_descripcion?: string
          p_nombre: string
          p_sede: string
          p_semanas: number
          p_siglas: string
        }
        Returns: string
      }
      crear_sede_con_programa: {
        Args: {
          p_nombre_programa: string
          p_nombre_sede: string
          p_siglas: string
        }
        Returns: string
      }
      devolver_notas: {
        Args: { p_cohort: string; p_module: string; p_motivo: string }
        Returns: undefined
      }
      enviar_notas: {
        Args: { p_cohort: string; p_module: string }
        Returns: undefined
      }
      es_gestor_zr_coffee: { Args: never; Returns: boolean }
      estado_modulo_cohorte: {
        Args: { p_cohort: string; p_module: string }
        Returns: string
      }
      estudiante_solvente: { Args: never; Returns: boolean }
      fn_agenda_clases: {
        Args: { p_semanas?: number }
        Returns: {
          class_date: string
          cohort_id: string
          cohort_name: string
          hora: string
          modulo: string
          profesor: string
          salon: string
        }[]
      }
      fn_aplicar_calendario_cohorte: {
        Args: { p_cohort: string }
        Returns: undefined
      }
      fn_asegurar_enrollment: {
        Args: { p_cohort_id: string; p_module_id: string; p_student_id: string }
        Returns: undefined
      }
      fn_attempt_questions: {
        Args: { p_attempt_id: string }
        Returns: {
          exam_id: string | null
          id: string | null
          options: Json | null
          order_index: number | null
          points: number | null
          statement: string | null
          type: Database["public"]["Enums"]["question_type"] | null
        }[]
        SetofOptions: {
          from: "*"
          to: "v_exam_questions_student"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_avanzar_modulos_por_calendario: { Args: never; Returns: undefined }
      fn_avisar_unidades_abiertas: { Args: never; Returns: undefined }
      fn_avisos_de_clase: { Args: never; Returns: undefined }
      fn_calendar_ical: { Args: { p_student_id: string }; Returns: string }
      fn_calendario_general: {
        Args: { p_desde: string; p_hasta: string }
        Returns: {
          cohort_id: string
          cohorte: string
          fecha: string
          fecha_original: string
          hora_fin: string
          hora_inicio: string
          module_id: string
          modulo: string
          modulo_orden: number
          movida: boolean
          profesores: string
          salon: string
          sede: string
        }[]
      }
      fn_cambiar_mi_rol: {
        Args: { nuevo_rol: Database["public"]["Enums"]["user_role"] }
        Returns: undefined
      }
      fn_clase_del_dia: {
        Args: { p_cohort: string; p_fecha: string }
        Returns: string
      }
      fn_eliminar_unidad: { Args: { p_unit_id: string }; Returns: undefined }
      fn_feedback_modulos_docente: {
        Args: never
        Returns: {
          cohort_id: string
          cohort_name: string
          module_id: string
          module_name: string
        }[]
      }
      fn_generar_caso_del_dia: { Args: never; Returns: undefined }
      fn_generar_sesion_semanal: { Args: never; Returns: undefined }
      fn_guardar_plantilla_unidad: { Args: { p_unit: string }; Returns: string }
      fn_importar_plantilla_unidad: {
        Args: { p_cohort: string; p_module: string; p_template: string }
        Returns: string
      }
      fn_log_activity: {
        Args: {
          p_action: string
          p_entity: string
          p_entity_id: string
          p_metadata?: Json
        }
        Returns: undefined
      }
      fn_marcar_pasos_tour_vistos: {
        Args: { p_pasos: string[] }
        Returns: undefined
      }
      fn_marcar_tour_visto: { Args: never; Returns: undefined }
      fn_metricas_app: { Args: never; Returns: Json }
      fn_mover_clase: {
        Args: {
          p_cohort: string
          p_fecha: string
          p_fin?: string
          p_inicio?: string
          p_motivo?: string
          p_nueva: string
          p_room?: string
          p_simular?: boolean
        }
        Returns: Json
      }
      fn_notify_hora_refrigerio: { Args: never; Returns: undefined }
      fn_parsear_horario: {
        Args: { p: string }
        Returns: Record<string, unknown>
      }
      fn_recalc_evaluacion_general: {
        Args: { p_module_id: string; p_student_id: string }
        Returns: undefined
      }
      fn_recalc_puntualidad: {
        Args: { p_module_id: string; p_student_id: string }
        Returns: undefined
      }
      fn_recalc_puntualidad_todos: { Args: never; Returns: undefined }
      fn_recordar_cargar_notas: { Args: never; Returns: undefined }
      fn_recordar_entregas: { Args: never; Returns: undefined }
      fn_recordar_solvencia_pendiente: { Args: never; Returns: undefined }
      fn_resumen_semanal: { Args: never; Returns: undefined }
      fn_salon_de_clase: {
        Args: { p_cohort: string; p_fecha: string }
        Returns: string
      }
      fn_submit_expired_attempts: { Args: never; Returns: undefined }
      fn_unit_required_complete: {
        Args: { p_student_id: string; p_unit_id: string }
        Returns: boolean
      }
      fn_vencer_solvencia_pendiente: { Args: never; Returns: undefined }
      fn_zr_coffee_eliminar_venta: {
        Args: { p_venta_id: string }
        Returns: undefined
      }
      fn_zr_coffee_registrar_venta: {
        Args: {
          p_cantidad: number
          p_precio_unitario: number
          p_product_id: string
        }
        Returns: string
      }
      get_evento_info: {
        Args: never
        Returns: {
          fecha: string
          hora: string
          lugar: string
          nombre: string
        }[]
      }
      is_academico: { Args: never; Returns: boolean }
      is_admin_up: { Args: never; Returns: boolean }
      is_staff: { Args: never; Returns: boolean }
      is_student: { Args: never; Returns: boolean }
      is_super: { Args: never; Returns: boolean }
      is_vendedor: { Args: never; Returns: boolean }
      limite_llegada_tarde: {
        Args: { p_fecha: string; p_turno: string }
        Returns: string
      }
      mi_cohorte_estudiante: { Args: never; Returns: string }
      mis_asignaciones_docente: {
        Args: never
        Returns: {
          cohort_id: string
          module_id: string
        }[]
      }
      mis_modulos_cursados: { Args: never; Returns: string[] }
      mis_modulos_docente: { Args: never; Returns: string[] }
      mis_notas_modulos: {
        Args: never
        Returns: {
          estado: string
          evaluado_pct: number
          module_id: string
          puntos: number
          umbral: number
        }[]
      }
      modulo_por_calendario: {
        Args: { p_cohort: string; p_fecha: string }
        Returns: string
      }
      modulos_que_imparto: { Args: never; Returns: string[] }
      my_cohort_id: { Args: never; Returns: string }
      my_module_id: { Args: never; Returns: string }
      profesor_de_cohorte_antiguo: {
        Args: { p_cohort: string }
        Returns: boolean
      }
      profesor_dicta: {
        Args: { p_cohort: string; p_module: string }
        Returns: boolean
      }
      profesor_puede_editar_notas: {
        Args: { p_cohort: string; p_module: string }
        Returns: boolean
      }
      profesor_ve_material: {
        Args: { p_cohort: string; p_module: string; p_uploaded_by: string }
        Returns: boolean
      }
      programa_tiene_asignaciones: {
        Args: { p_cohort: string }
        Returns: boolean
      }
      publicar_cambios: {
        Args: { p_cohort: string; p_module: string }
        Returns: undefined
      }
      publicar_notas_profesor: {
        Args: { p_cohort: string; p_module: string }
        Returns: undefined
      }
      resumen_refrigerio_hoy: {
        Args: never
        Returns: {
          cohort_id: string
          cohorte: string
          entregados: number
          presentes: number
          programa: string
          turno: string
        }[]
      }
      set_student_code_calc: {
        Args: { p_cohort_id: string; p_enrollment_date: string; p_id: string }
        Returns: string
      }
      teaches_cohort: { Args: { p_cohort: string }; Returns: boolean }
      teaches_cohort_module: {
        Args: { p_cohort: string; p_module: string }
        Returns: boolean
      }
      tengo_modulo_asignado: {
        Args: { p_cohort: string; p_module: string }
        Returns: boolean
      }
      unit_effective_status: {
        Args: {
          p_close_at: string
          p_manual: Database["public"]["Enums"]["unit_manual_status"]
          p_open_at: string
        }
        Returns: string
      }
      unit_item_is_visible: {
        Args: {
          p_item_visible: boolean
          p_unit_close_at: string
          p_unit_manual: Database["public"]["Enums"]["unit_manual_status"]
          p_unit_open_at: string
          p_visible_from: string
          p_visible_until: string
        }
        Returns: boolean
      }
      unit_prerequisite_met: {
        Args: { p_student_id: string; p_unit_id: string }
        Returns: boolean
      }
      validar_notas: {
        Args: { p_cohort: string; p_module: string }
        Returns: undefined
      }
    }
    Enums: {
      attempt_status: "en_progreso" | "entregado" | "calificado" | "abandonado"
      attendance_method: "qr" | "manual"
      cohort_status: "activa" | "finalizada" | "suspendida"
      consent_method: "fisico" | "digital"
      consent_type: "account_creation" | "ugc_publication"
      content_approval_status: "aprobado" | "pendiente" | "rechazado"
      content_type:
        | "pdf"
        | "presentacion"
        | "imagen"
        | "enlace"
        | "documento"
        | "video"
        | "audio"
        | "texto"
      doubt_status: "abierta" | "respondida" | "resuelta"
      enrollment_status: "en_curso" | "aprobado" | "reprobado" | "retirado"
      exam_status: "oculto" | "habilitado" | "cerrado" | "calificado"
      mastery_source:
        | "evaluacion_practica"
        | "evaluacion_teorica"
        | "micro_learning"
      mastery_status: "no_iniciado" | "en_progreso" | "dominado"
      notification_channel: "push" | "email" | "in_app"
      onboarding_status: "en_curso" | "completo"
      profile_status: "activo" | "suspendido" | "egresado" | "retirado"
      question_type: "opcion_multiple" | "verdadero_falso" | "redaccion_abierta"
      rehabilitation_status: "pendiente" | "aprobada" | "rechazada"
      session_status:
        | "programada"
        | "abierta"
        | "cerrada"
        | "reprogramada"
        | "cancelada"
      unit_item_type: "material" | "quiz" | "tarea" | "dudas"
      unit_manual_status: "abierta" | "cerrada"
      user_role:
        | "estudiante"
        | "profesor"
        | "admin"
        | "super_admin"
        | "direccion_academica"
        | "vendedor"
        | "zr_coffee"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      attempt_status: ["en_progreso", "entregado", "calificado", "abandonado"],
      attendance_method: ["qr", "manual"],
      cohort_status: ["activa", "finalizada", "suspendida"],
      consent_method: ["fisico", "digital"],
      consent_type: ["account_creation", "ugc_publication"],
      content_approval_status: ["aprobado", "pendiente", "rechazado"],
      content_type: [
        "pdf",
        "presentacion",
        "imagen",
        "enlace",
        "documento",
        "video",
        "audio",
        "texto",
      ],
      doubt_status: ["abierta", "respondida", "resuelta"],
      enrollment_status: ["en_curso", "aprobado", "reprobado", "retirado"],
      exam_status: ["oculto", "habilitado", "cerrado", "calificado"],
      mastery_source: [
        "evaluacion_practica",
        "evaluacion_teorica",
        "micro_learning",
      ],
      mastery_status: ["no_iniciado", "en_progreso", "dominado"],
      notification_channel: ["push", "email", "in_app"],
      onboarding_status: ["en_curso", "completo"],
      profile_status: ["activo", "suspendido", "egresado", "retirado"],
      question_type: [
        "opcion_multiple",
        "verdadero_falso",
        "redaccion_abierta",
      ],
      rehabilitation_status: ["pendiente", "aprobada", "rechazada"],
      session_status: [
        "programada",
        "abierta",
        "cerrada",
        "reprogramada",
        "cancelada",
      ],
      unit_item_type: ["material", "quiz", "tarea", "dudas"],
      unit_manual_status: ["abierta", "cerrada"],
      user_role: [
        "estudiante",
        "profesor",
        "admin",
        "super_admin",
        "direccion_academica",
        "vendedor",
        "zr_coffee",
      ],
    },
  },
} as const
