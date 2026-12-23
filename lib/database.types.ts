export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      activity_log: {
        Row: {
          correlation_id: string | null
          created_at: string
          detail: string
          id: string
          kind: string
          outcome: string
          transport: string | null
          workspace_id: string
        }
        Insert: {
          correlation_id?: string | null
          created_at?: string
          detail?: string
          id?: string
          kind: string
          outcome: string
          transport?: string | null
          workspace_id: string
        }
        Update: {
          correlation_id?: string | null
          created_at?: string
          detail?: string
          id?: string
          kind?: string
          outcome?: string
          transport?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_calls: {
        Row: {
          attempt: number
          duration_ms: number | null
          id: string
          outcome: string
          request_id: string | null
          run_id: string
          started_at: string
          tool: string
          transport: string
          workspace_id: string
        }
        Insert: {
          attempt?: number
          duration_ms?: number | null
          id?: string
          outcome: string
          request_id?: string | null
          run_id: string
          started_at?: string
          tool: string
          transport: string
          workspace_id: string
        }
        Update: {
          attempt?: number
          duration_ms?: number | null
          id?: string
          outcome?: string
          request_id?: string | null
          run_id?: string
          started_at?: string
          tool?: string
          transport?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_calls_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_calls_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_clients: {
        Row: {
          created_at: string
          id: string
          name: string
          revoked_at: string | null
          scopes: string[]
          token_hash: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          revoked_at?: string | null
          scopes?: string[]
          token_hash: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          revoked_at?: string | null
          scopes?: string[]
          token_hash?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_clients_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          acquisition_source: string | null
          booking_channel: string | null
          booking_id: string | null
          client_evidence: string
          client_id: string | null
          customer_name: string | null
          environment: string
          id: string
          intent_id: string | null
          last_seen_at: string
          outcome: string | null
          probe: boolean
          run_id: string
          service_id: string | null
          session_id: string | null
          started_at: string
          transport: string
          workspace_id: string
        }
        Insert: {
          acquisition_source?: string | null
          booking_channel?: string | null
          booking_id?: string | null
          client_evidence?: string
          client_id?: string | null
          customer_name?: string | null
          environment?: string
          id?: string
          intent_id?: string | null
          last_seen_at?: string
          outcome?: string | null
          probe?: boolean
          run_id: string
          service_id?: string | null
          session_id?: string | null
          started_at?: string
          transport: string
          workspace_id: string
        }
        Update: {
          acquisition_source?: string | null
          booking_channel?: string | null
          booking_id?: string | null
          client_evidence?: string
          client_id?: string | null
          customer_name?: string | null
          environment?: string
          id?: string
          intent_id?: string | null
          last_seen_at?: string
          outcome?: string | null
          probe?: boolean
          run_id?: string
          service_id?: string | null
          session_id?: string | null
          started_at?: string
          transport?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_booking_settings: {
        Row: {
          config_revision: number
          enquiry_enabled: boolean
          remote_mcp_enabled: boolean
          updated_at: string
          website_ai_enabled: boolean
          workspace_id: string
        }
        Insert: {
          config_revision?: number
          enquiry_enabled?: boolean
          remote_mcp_enabled?: boolean
          updated_at?: string
          website_ai_enabled?: boolean
          workspace_id: string
        }
        Update: {
          config_revision?: number
          enquiry_enabled?: boolean
          remote_mcp_enabled?: boolean
          updated_at?: string
          website_ai_enabled?: boolean
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_booking_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_connection_checks: {
        Row: {
          browser_supported: boolean | null
          channel: string
          checked_at: string
          config_revision: number
          evidence: Json
          failure: string | null
          id: string
          next_action: string | null
          passed: string[]
          status: string
          workspace_id: string
        }
        Insert: {
          browser_supported?: boolean | null
          channel: string
          checked_at?: string
          config_revision: number
          evidence?: Json
          failure?: string | null
          id?: string
          next_action?: string | null
          passed?: string[]
          status: string
          workspace_id: string
        }
        Update: {
          browser_supported?: boolean | null
          channel?: string
          checked_at?: string
          config_revision?: number
          evidence?: Json
          failure?: string | null
          id?: string
          next_action?: string | null
          passed?: string[]
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_connection_checks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_test_events: {
        Row: {
          created_at: string
          detail: string
          id: string
          journey_id: string
          kind: string
          outcome: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          detail?: string
          id?: string
          journey_id: string
          kind: string
          outcome?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          detail?: string
          id?: string
          journey_id?: string
          kind?: string
          outcome?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_test_events_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "ai_test_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_test_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_test_journeys: {
        Row: {
          calendar_result: string | null
          connection: string
          created_at: string
          crm_result: string | null
          customer_name: string | null
          id: string
          local_date: string | null
          local_time: string | null
          outcome: string
          requested_date: string | null
          requested_period: string | null
          scenario: string
          service_id: string | null
          service_name: string
          timezone: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          calendar_result?: string | null
          connection: string
          created_at?: string
          crm_result?: string | null
          customer_name?: string | null
          id?: string
          local_date?: string | null
          local_time?: string | null
          outcome?: string
          requested_date?: string | null
          requested_period?: string | null
          scenario?: string
          service_id?: string | null
          service_name?: string
          timezone?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          calendar_result?: string | null
          connection?: string
          created_at?: string
          crm_result?: string | null
          customer_name?: string | null
          id?: string
          local_date?: string | null
          local_time?: string | null
          outcome?: string
          requested_date?: string | null
          requested_period?: string | null
          scenario?: string
          service_id?: string | null
          service_name?: string
          timezone?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_test_journeys_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_daily: {
        Row: {
          day: string
          environment: string
          metric: string
          value: number
          workspace_id: string
        }
        Insert: {
          day: string
          environment?: string
          metric: string
          value?: number
          workspace_id: string
        }
        Update: {
          day?: string
          environment?: string
          metric?: string
          value?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_daily_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          environment: string
          event_id: string
          event_time: string
          event_version: number
          evidence: string
          flow_id: string | null
          id: string
          journey_id: string | null
          metadata: Json
          name: string
          reason: string | null
          received_at: string
          service_id: string | null
          session_id: string | null
          transport: string | null
          workspace_id: string
        }
        Insert: {
          environment?: string
          event_id: string
          event_time: string
          event_version?: number
          evidence: string
          flow_id?: string | null
          id?: string
          journey_id?: string | null
          metadata?: Json
          name: string
          reason?: string | null
          received_at?: string
          service_id?: string | null
          session_id?: string | null
          transport?: string | null
          workspace_id: string
        }
        Update: {
          environment?: string
          event_id?: string
          event_time?: string
          event_version?: number
          evidence?: string
          flow_id?: string | null
          id?: string
          journey_id?: string | null
          metadata?: Json
          name?: string
          reason?: string | null
          received_at?: string
          service_id?: string | null
          session_id?: string | null
          transport?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_sessions: {
        Row: {
          browser_family: string | null
          campaign: string | null
          consent: string
          device_class: string | null
          entry_source: string
          entry_source_kind: string
          environment: string
          id: string
          installation_id: string
          landing_path: string | null
          last_seen_at: string
          referrer_host: string | null
          session_id: string
          started_at: string
          visitor_id: string | null
          workspace_id: string
        }
        Insert: {
          browser_family?: string | null
          campaign?: string | null
          consent?: string
          device_class?: string | null
          entry_source?: string
          entry_source_kind?: string
          environment?: string
          id?: string
          installation_id: string
          landing_path?: string | null
          last_seen_at: string
          referrer_host?: string | null
          session_id: string
          started_at: string
          visitor_id?: string | null
          workspace_id: string
        }
        Update: {
          browser_family?: string | null
          campaign?: string | null
          consent?: string
          device_class?: string | null
          entry_source?: string
          entry_source_kind?: string
          environment?: string
          id?: string
          installation_id?: string
          landing_path?: string | null
          last_seen_at?: string
          referrer_host?: string | null
          session_id?: string
          started_at?: string
          visitor_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_sessions_installation_id_fkey"
            columns: ["installation_id"]
            isOneToOne: false
            referencedRelation: "tracking_installations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_sessions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_settings: {
        Row: {
          aggregate_retention_days: number
          attribution_hours: number
          event_retention_days: number
          inactivity_minutes: number
          server_traffic_secret_hash: string | null
          workspace_id: string
        }
        Insert: {
          aggregate_retention_days?: number
          attribution_hours?: number
          event_retention_days?: number
          inactivity_minutes?: number
          server_traffic_secret_hash?: string | null
          workspace_id: string
        }
        Update: {
          aggregate_retention_days?: number
          attribution_hours?: number
          event_retention_days?: number
          inactivity_minutes?: number
          server_traffic_secret_hash?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          workspace_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          workspace_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_events: {
        Row: {
          booking_id: string
          created_at: string
          detail: string
          id: string
          kind: string
          workspace_id: string
        }
        Insert: {
          booking_id: string
          created_at?: string
          detail?: string
          id?: string
          kind: string
          workspace_id: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          detail?: string
          id?: string
          kind?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_events_workspace_id_booking_id_fkey"
            columns: ["workspace_id", "booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      booking_intents: {
        Row: {
          agent_run_id: string | null
          analytics_session_id: string | null
          answers: Json
          approval_nonce_expires_at: string | null
          approval_nonce_hash: string | null
          approval_token_hash: string
          channel: Database["public"]["Enums"]["booking_source"]
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          declined_at: string | null
          ends_at: string
          expires_at: string
          id: string
          local_date: string
          local_time: string
          resource_id: string
          schedule_revision: number
          service_id: string
          session_id: string
          starts_at: string
          status: Database["public"]["Enums"]["intent_status"]
          status_token_hash: string
          timezone: string
          transport: string
          verified_client_id: string | null
          workspace_id: string
        }
        Insert: {
          agent_run_id?: string | null
          analytics_session_id?: string | null
          answers?: Json
          approval_nonce_expires_at?: string | null
          approval_nonce_hash?: string | null
          approval_token_hash: string
          channel: Database["public"]["Enums"]["booking_source"]
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          declined_at?: string | null
          ends_at: string
          expires_at: string
          id?: string
          local_date: string
          local_time: string
          resource_id: string
          schedule_revision: number
          service_id: string
          session_id: string
          starts_at: string
          status?: Database["public"]["Enums"]["intent_status"]
          status_token_hash: string
          timezone: string
          transport: string
          verified_client_id?: string | null
          workspace_id: string
        }
        Update: {
          agent_run_id?: string | null
          analytics_session_id?: string | null
          answers?: Json
          approval_nonce_expires_at?: string | null
          approval_nonce_hash?: string | null
          approval_token_hash?: string
          channel?: Database["public"]["Enums"]["booking_source"]
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          declined_at?: string | null
          ends_at?: string
          expires_at?: string
          id?: string
          local_date?: string
          local_time?: string
          resource_id?: string
          schedule_revision?: number
          service_id?: string
          session_id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["intent_status"]
          status_token_hash?: string
          timezone?: string
          transport?: string
          verified_client_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_intents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_intents_workspace_id_resource_id_fkey"
            columns: ["workspace_id", "resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "booking_intents_workspace_id_service_id_fkey"
            columns: ["workspace_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      bookings: {
        Row: {
          acquisition_source: string | null
          agent_run_id: string | null
          analytics_session_id: string | null
          answers: Json
          calendar_state: string
          cancelled_at: string | null
          completed_at: string | null
          confirmed_at: string | null
          contact_email: string
          contact_name: string
          contact_phone: string
          created_at: string
          crm_state: string
          duration_minutes: number
          ends_at: string
          id: string
          intent_id: string | null
          lead_id: string
          local_date: string
          local_time: string
          location: string
          no_show_at: string | null
          note: string | null
          pending_ends_at: string | null
          pending_local_date: string | null
          pending_local_time: string | null
          pending_starts_at: string | null
          pending_timezone: string | null
          public_reference: string
          receipt_token_hash: string
          resource_id: string
          service_id: string
          service_name: string
          source: Database["public"]["Enums"]["booking_source"]
          starts_at: string
          status: Database["public"]["Enums"]["booking_status"]
          timezone: string
          transport: string
          updated_at: string
          verified_client_id: string | null
          version: number
          workspace_id: string
        }
        Insert: {
          acquisition_source?: string | null
          agent_run_id?: string | null
          analytics_session_id?: string | null
          answers?: Json
          calendar_state?: string
          cancelled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          contact_email: string
          contact_name: string
          contact_phone?: string
          created_at?: string
          crm_state?: string
          duration_minutes: number
          ends_at: string
          id?: string
          intent_id?: string | null
          lead_id: string
          local_date: string
          local_time: string
          location?: string
          no_show_at?: string | null
          note?: string | null
          pending_ends_at?: string | null
          pending_local_date?: string | null
          pending_local_time?: string | null
          pending_starts_at?: string | null
          pending_timezone?: string | null
          public_reference: string
          receipt_token_hash: string
          resource_id: string
          service_id: string
          service_name: string
          source: Database["public"]["Enums"]["booking_source"]
          starts_at: string
          status?: Database["public"]["Enums"]["booking_status"]
          timezone: string
          transport: string
          updated_at?: string
          verified_client_id?: string | null
          version?: number
          workspace_id: string
        }
        Update: {
          acquisition_source?: string | null
          agent_run_id?: string | null
          analytics_session_id?: string | null
          answers?: Json
          calendar_state?: string
          cancelled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          contact_email?: string
          contact_name?: string
          contact_phone?: string
          created_at?: string
          crm_state?: string
          duration_minutes?: number
          ends_at?: string
          id?: string
          intent_id?: string | null
          lead_id?: string
          local_date?: string
          local_time?: string
          location?: string
          no_show_at?: string | null
          note?: string | null
          pending_ends_at?: string | null
          pending_local_date?: string | null
          pending_local_time?: string | null
          pending_starts_at?: string | null
          pending_timezone?: string | null
          public_reference?: string
          receipt_token_hash?: string
          resource_id?: string
          service_id?: string
          service_name?: string
          source?: Database["public"]["Enums"]["booking_source"]
          starts_at?: string
          status?: Database["public"]["Enums"]["booking_status"]
          timezone?: string
          transport?: string
          updated_at?: string
          verified_client_id?: string | null
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_workspace_id_lead_id_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "bookings_workspace_id_resource_id_fkey"
            columns: ["workspace_id", "resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "bookings_workspace_id_service_id_fkey"
            columns: ["workspace_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      connections: {
        Row: {
          account_label: string | null
          conflict_calendar_ids: string[]
          created_at: string
          ghl_calendar_id: string | null
          ghl_calendar_name: string | null
          ghl_location_id: string | null
          ghl_location_name: string | null
          google_calendar_id: string | null
          google_calendar_summary: string | null
          id: string
          last_error: string | null
          last_sync_at: string | null
          provider: Database["public"]["Enums"]["connection_provider"]
          status: Database["public"]["Enums"]["connection_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          account_label?: string | null
          conflict_calendar_ids?: string[]
          created_at?: string
          ghl_calendar_id?: string | null
          ghl_calendar_name?: string | null
          ghl_location_id?: string | null
          ghl_location_name?: string | null
          google_calendar_id?: string | null
          google_calendar_summary?: string | null
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          provider: Database["public"]["Enums"]["connection_provider"]
          status?: Database["public"]["Enums"]["connection_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          account_label?: string | null
          conflict_calendar_ids?: string[]
          created_at?: string
          ghl_calendar_id?: string | null
          ghl_calendar_name?: string | null
          ghl_location_id?: string | null
          ghl_location_name?: string | null
          google_calendar_id?: string | null
          google_calendar_summary?: string | null
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          provider?: Database["public"]["Enums"]["connection_provider"]
          status?: Database["public"]["Enums"]["connection_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "connections_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      date_overrides: {
        Row: {
          end_local: string | null
          id: string
          kind: Database["public"]["Enums"]["override_kind"]
          note: string
          on_date: string
          start_local: string | null
          workspace_id: string
        }
        Insert: {
          end_local?: string | null
          id?: string
          kind: Database["public"]["Enums"]["override_kind"]
          note?: string
          on_date: string
          start_local?: string | null
          workspace_id: string
        }
        Update: {
          end_local?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["override_kind"]
          note?: string
          on_date?: string
          start_local?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "date_overrides_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      idempotency_keys: {
        Row: {
          actor_key: string
          created_at: string
          fingerprint: string
          id: string
          idempotency_key: string
          operation: string
          result: Json
          workspace_id: string
        }
        Insert: {
          actor_key: string
          created_at?: string
          fingerprint: string
          id?: string
          idempotency_key: string
          operation: string
          result: Json
          workspace_id: string
        }
        Update: {
          actor_key?: string
          created_at?: string
          fingerprint?: string
          id?: string
          idempotency_key?: string
          operation?: string
          result?: Json
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "idempotency_keys_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["membership_role"]
          token_hash: string
          workspace_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["membership_role"]
          token_hash: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["membership_role"]
          token_hash?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_events: {
        Row: {
          body: string
          created_at: string
          id: string
          kind: string
          lead_id: string
          workspace_id: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          kind: string
          lead_id: string
          workspace_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          lead_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_events_workspace_id_lead_id_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      leads: {
        Row: {
          created_at: string
          crm_state: string
          email: string
          email_normalized: string
          enquiry: string | null
          first_source: Database["public"]["Enums"]["booking_source"]
          id: string
          last_activity_at: string
          name: string
          note: string | null
          phone: string
          service_interest: string | null
          stage: Database["public"]["Enums"]["lead_stage"]
          workspace_id: string
        }
        Insert: {
          created_at?: string
          crm_state?: string
          email: string
          email_normalized: string
          enquiry?: string | null
          first_source: Database["public"]["Enums"]["booking_source"]
          id?: string
          last_activity_at?: string
          name: string
          note?: string | null
          phone?: string
          service_interest?: string | null
          stage?: Database["public"]["Enums"]["lead_stage"]
          workspace_id: string
        }
        Update: {
          created_at?: string
          crm_state?: string
          email?: string
          email_normalized?: string
          enquiry?: string | null
          first_source?: Database["public"]["Enums"]["booking_source"]
          id?: string
          last_activity_at?: string
          name?: string
          note?: string | null
          phone?: string
          service_interest?: string | null
          stage?: Database["public"]["Enums"]["lead_stage"]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          can_view_reports: boolean
          created_at: string
          id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["membership_role"]
          user_id: string
          workspace_id: string
        }
        Insert: {
          can_view_reports?: boolean
          created_at?: string
          id?: string
          revoked_at?: string | null
          role: Database["public"]["Enums"]["membership_role"]
          user_id: string
          workspace_id: string
        }
        Update: {
          can_view_reports?: boolean
          created_at?: string
          id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["membership_role"]
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_states: {
        Row: {
          code_verifier: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          provider: Database["public"]["Enums"]["connection_provider"]
          redirect_to: string
          state: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          code_verifier: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          provider: Database["public"]["Enums"]["connection_provider"]
          redirect_to: string
          state: string
          user_id: string
          workspace_id: string
        }
        Update: {
          code_verifier?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          provider?: Database["public"]["Enums"]["connection_provider"]
          redirect_to?: string
          state?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_states_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oauth_states_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      occupancy: {
        Row: {
          active: boolean
          booking_id: string
          buffered_range: unknown
          created_at: string
          id: string
          resource_id: string
          workspace_id: string
        }
        Insert: {
          active?: boolean
          booking_id: string
          buffered_range: unknown
          created_at?: string
          id?: string
          resource_id: string
          workspace_id: string
        }
        Update: {
          active?: boolean
          booking_id?: string
          buffered_range?: unknown
          created_at?: string
          id?: string
          resource_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "occupancy_workspace_id_booking_id_fkey"
            columns: ["workspace_id", "booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "occupancy_workspace_id_resource_id_fkey"
            columns: ["workspace_id", "resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      outbox_jobs: {
        Row: {
          attempts: number
          connection_id: string | null
          created_at: string
          dedupe_key: string
          entity_id: string
          entity_type: string
          id: string
          kind: string
          last_error: string | null
          lease_until: string | null
          payload: Json
          revision: number
          run_after: string
          status: Database["public"]["Enums"]["job_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          attempts?: number
          connection_id?: string | null
          created_at?: string
          dedupe_key: string
          entity_id: string
          entity_type: string
          id?: string
          kind: string
          last_error?: string | null
          lease_until?: string | null
          payload?: Json
          revision?: number
          run_after?: string
          status?: Database["public"]["Enums"]["job_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          connection_id?: string | null
          created_at?: string
          dedupe_key?: string
          entity_id?: string
          entity_type?: string
          id?: string
          kind?: string
          last_error?: string | null
          lease_until?: string | null
          payload?: Json
          revision?: number
          run_after?: string
          status?: Database["public"]["Enums"]["job_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outbox_jobs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_language: string
          full_name: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_language?: string
          full_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_language?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      provider_mappings: {
        Row: {
          connection_id: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          provider_id: string
          workspace_id: string
        }
        Insert: {
          connection_id: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          provider_id: string
          workspace_id: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          provider_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_mappings_workspace_id_connection_id_fkey"
            columns: ["workspace_id", "connection_id"]
            isOneToOne: false
            referencedRelation: "connections"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      rate_limit_buckets: {
        Row: {
          bucket_key: string
          count: number
          window_started_at: string
        }
        Insert: {
          bucket_key: string
          count?: number
          window_started_at: string
        }
        Update: {
          bucket_key?: string
          count?: number
          window_started_at?: string
        }
        Relationships: []
      }
      resources: {
        Row: {
          capacity: number
          created_at: string
          id: string
          is_default: boolean
          name: string
          workspace_id: string
        }
        Insert: {
          capacity?: number
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          workspace_id: string
        }
        Update: {
          capacity?: number
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resources_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_settings: {
        Row: {
          avoid_calendar_conflicts: boolean
          buffer_minutes: number
          horizon_days: number
          notice_minutes: number
          revision: number
          slot_step_minutes: number
          updated_at: string
          workspace_id: string
        }
        Insert: {
          avoid_calendar_conflicts?: boolean
          buffer_minutes?: number
          horizon_days?: number
          notice_minutes?: number
          revision?: number
          slot_step_minutes?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          avoid_calendar_conflicts?: boolean
          buffer_minutes?: number
          horizon_days?: number
          notice_minutes?: number
          revision?: number
          slot_step_minutes?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          archived_at: string | null
          channel_ai: boolean
          channel_remote_mcp: boolean
          channel_staff: boolean
          channel_webmcp: boolean
          channel_website: boolean
          colour: string
          created_at: string
          description: string
          duration_minutes: number
          id: string
          location: string
          meeting_type: Database["public"]["Enums"]["meeting_type"]
          name: string
          resource_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          active?: boolean
          archived_at?: string | null
          channel_ai?: boolean
          channel_remote_mcp?: boolean
          channel_staff?: boolean
          channel_webmcp?: boolean
          channel_website?: boolean
          colour?: string
          created_at?: string
          description?: string
          duration_minutes: number
          id?: string
          location?: string
          meeting_type?: Database["public"]["Enums"]["meeting_type"]
          name: string
          resource_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          active?: boolean
          archived_at?: string | null
          channel_ai?: boolean
          channel_remote_mcp?: boolean
          channel_staff?: boolean
          channel_webmcp?: boolean
          channel_website?: boolean
          colour?: string
          created_at?: string
          description?: string
          duration_minutes?: number
          id?: string
          location?: string
          meeting_type?: Database["public"]["Enums"]["meeting_type"]
          name?: string
          resource_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_workspace_id_resource_id_fkey"
            columns: ["workspace_id", "resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      time_blocks: {
        Row: {
          ends_at: string
          id: string
          note: string
          resource_id: string
          starts_at: string
          workspace_id: string
        }
        Insert: {
          ends_at: string
          id?: string
          note?: string
          resource_id: string
          starts_at: string
          workspace_id: string
        }
        Update: {
          ends_at?: string
          id?: string
          note?: string
          resource_id?: string
          starts_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_blocks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_blocks_workspace_id_resource_id_fkey"
            columns: ["workspace_id", "resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      tracking_installations: {
        Row: {
          accepted_batches: number
          allowed_origins: string[]
          consent_required: boolean
          coverage_started_at: string | null
          created_at: string
          dropped_events: number
          enabled: boolean
          id: string
          last_event_at: string | null
          last_host_at: string | null
          last_widget_at: string | null
          mode: string
          observed_domains: string[]
          public_id: string
          rejected_batches: number
          updated_at: string
          workspace_id: string
        }
        Insert: {
          accepted_batches?: number
          allowed_origins?: string[]
          consent_required?: boolean
          coverage_started_at?: string | null
          created_at?: string
          dropped_events?: number
          enabled?: boolean
          id?: string
          last_event_at?: string | null
          last_host_at?: string | null
          last_widget_at?: string | null
          mode?: string
          observed_domains?: string[]
          public_id: string
          rejected_batches?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accepted_batches?: number
          allowed_origins?: string[]
          consent_required?: boolean
          coverage_started_at?: string | null
          created_at?: string
          dropped_events?: number
          enabled?: boolean
          id?: string
          last_event_at?: string | null
          last_host_at?: string | null
          last_widget_at?: string | null
          mode?: string
          observed_domains?: string[]
          public_id?: string
          rejected_batches?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tracking_installations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_receipts: {
        Row: {
          delivery_id: string
          id: string
          provider: Database["public"]["Enums"]["connection_provider"]
          received_at: string
        }
        Insert: {
          delivery_id: string
          id?: string
          provider: Database["public"]["Enums"]["connection_provider"]
          received_at?: string
        }
        Update: {
          delivery_id?: string
          id?: string
          provider?: Database["public"]["Enums"]["connection_provider"]
          received_at?: string
        }
        Relationships: []
      }
      weekly_breaks: {
        Row: {
          end_local: string
          id: string
          start_local: string
          weekday: number | null
          workspace_id: string
        }
        Insert: {
          end_local: string
          id?: string
          start_local: string
          weekday?: number | null
          workspace_id: string
        }
        Update: {
          end_local?: string
          id?: string
          start_local?: string
          weekday?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_breaks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_hours: {
        Row: {
          end_local: string
          id: string
          start_local: string
          weekday: number
          workspace_id: string
        }
        Insert: {
          end_local: string
          id?: string
          start_local: string
          weekday: number
          workspace_id: string
        }
        Update: {
          end_local?: string
          id?: string
          start_local?: string
          weekday?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_hours_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      widget_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          origin: string | null
          token_hash: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          origin?: string | null
          token_hash: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          origin?: string | null
          token_hash?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "widget_sessions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      widget_settings: {
        Row: {
          accent: string
          allowed_origins: string[]
          button_label: string
          config: Json
          heading: string
          last_seen_at: string | null
          last_seen_origin: string | null
          public_installation_id: string
          published: boolean
          show_branding: boolean
          show_service_details: boolean
          updated_at: string
          workspace_id: string
        }
        Insert: {
          accent?: string
          allowed_origins?: string[]
          button_label?: string
          config?: Json
          heading?: string
          last_seen_at?: string | null
          last_seen_origin?: string | null
          public_installation_id?: string
          published?: boolean
          show_branding?: boolean
          show_service_details?: boolean
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accent?: string
          allowed_origins?: string[]
          button_label?: string
          config?: Json
          heading?: string
          last_seen_at?: string | null
          last_seen_origin?: string | null
          public_installation_id?: string
          published?: boolean
          show_branding?: boolean
          show_service_details?: boolean
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "widget_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          active: boolean
          city: string
          contact_email: string
          contact_phone: string
          created_at: string
          id: string
          kind: string
          location: string
          logo_path: string | null
          name: string
          slug: string
          time_format: string
          timezone: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          city?: string
          contact_email?: string
          contact_phone?: string
          created_at?: string
          id?: string
          kind?: string
          location?: string
          logo_path?: string | null
          name: string
          slug: string
          time_format?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          city?: string
          contact_email?: string
          contact_phone?: string
          created_at?: string
          id?: string
          kind?: string
          location?: string
          logo_path?: string | null
          name?: string
          slug?: string
          time_format?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      daymark_apply_pending_move: {
        Args: { p_booking_id: string }
        Returns: undefined
      }
      daymark_cancel_booking: {
        Args: {
          p_actor_key: string
          p_booking_id: string
          p_idempotency_key: string
          p_workspace_id: string
        }
        Returns: Json
      }
      daymark_claim_jobs: {
        Args: { p_lease_seconds: number; p_limit: number }
        Returns: {
          attempts: number
          connection_id: string | null
          created_at: string
          dedupe_key: string
          entity_id: string
          entity_type: string
          id: string
          kind: string
          last_error: string | null
          lease_until: string | null
          payload: Json
          revision: number
          run_after: string
          status: Database["public"]["Enums"]["job_status"]
          updated_at: string
          workspace_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "outbox_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      daymark_confirm_booking: {
        Args: {
          p_actor_key: string
          p_approval_token_hash: string
          p_fingerprint: string
          p_idempotency_key: string
          p_intent_id: string
          p_public_reference: string
          p_receipt_token_hash: string
          p_require_calendar: boolean
        }
        Returns: Json
      }
      daymark_create_workspace: {
        Args: {
          p_closing: string
          p_days_open: boolean[]
          p_duration: number
          p_location: string
          p_meeting_type: Database["public"]["Enums"]["meeting_type"]
          p_name: string
          p_opening: string
          p_service_name: string
          p_slug: string
          p_user_id: string
        }
        Returns: string
      }
      daymark_decline_intent: {
        Args: { p_approval_token_hash: string; p_intent_id: string }
        Returns: Json
      }
      daymark_delete_credentials: {
        Args: { p_connection_id: string }
        Returns: undefined
      }
      daymark_mark_booking_outcome: {
        Args: {
          p_booking_id: string
          p_outcome: string
          p_workspace_id: string
        }
        Returns: Json
      }
      daymark_purge_analytics: {
        Args: { p_workspace_id: string }
        Returns: Json
      }
      daymark_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
      daymark_read_credentials: {
        Args: { p_connection_id: string }
        Returns: {
          ciphertext: string
          expires_at: string
        }[]
      }
      daymark_report_period: {
        Args: {
          p_environment?: string
          p_from: string
          p_to: string
          p_workspace_id: string
        }
        Returns: Json
      }
      daymark_reschedule_booking: {
        Args: {
          p_booking_id: string
          p_ends_at: string
          p_local_date: string
          p_local_time: string
          p_require_calendar?: boolean
          p_starts_at: string
          p_timezone: string
          p_workspace_id: string
        }
        Returns: Json
      }
      daymark_store_credentials: {
        Args: {
          p_ciphertext: string
          p_connection_id: string
          p_expires_at: string
          p_workspace_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      booking_source: "Website" | "AI agent" | "Manual" | "Unknown"
      booking_status:
        | "pending_calendar"
        | "confirmed"
        | "cancelled"
        | "failed"
        | "processing"
        | "completed"
        | "no_show"
      connection_provider: "google" | "gohighlevel"
      connection_status:
        | "disconnected"
        | "needs_connection"
        | "connected"
        | "error"
        | "revoked"
      intent_status:
        | "draft"
        | "pending_approval"
        | "consumed"
        | "expired"
        | "cancelled"
        | "declined"
      job_status:
        | "queued"
        | "leased"
        | "succeeded"
        | "failed"
        | "cancelled"
        | "needs_review"
      lead_stage: "New" | "Follow-up" | "Contacted" | "Booked"
      meeting_type: "In person" | "By phone"
      membership_role: "owner" | "staff"
      override_kind: "closed" | "morning" | "custom"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      booking_source: ["Website", "AI agent", "Manual", "Unknown"],
      booking_status: [
        "pending_calendar",
        "confirmed",
        "cancelled",
        "failed",
        "processing",
        "completed",
        "no_show",
      ],
      connection_provider: ["google", "gohighlevel"],
      connection_status: [
        "disconnected",
        "needs_connection",
        "connected",
        "error",
        "revoked",
      ],
      intent_status: [
        "draft",
        "pending_approval",
        "consumed",
        "expired",
        "cancelled",
        "declined",
      ],
      job_status: [
        "queued",
        "leased",
        "succeeded",
        "failed",
        "cancelled",
        "needs_review",
      ],
      lead_stage: ["New", "Follow-up", "Contacted", "Booked"],
      meeting_type: ["In person", "By phone"],
      membership_role: ["owner", "staff"],
      override_kind: ["closed", "morning", "custom"],
    },
  },
} as const

