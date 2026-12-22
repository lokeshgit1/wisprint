export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      stores: {
        Row: {
          id: string;
          slug: string;
          name: string;
          phone: string;
          public_phone_visible: boolean;
          address: string;
          description: string | null;
          logo_storage_path: string | null;
          status: "active" | "paused" | "suspended";
          status_reason: string | null;
          paused_at: string | null;
          suspended_at: string | null;
          owner_clerk_user_id: string;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          phone: string;
          public_phone_visible?: boolean;
          address: string;
          description?: string | null;
          logo_storage_path?: string | null;
          status?: "active" | "paused" | "suspended";
          status_reason?: string | null;
          paused_at?: string | null;
          suspended_at?: string | null;
          owner_clerk_user_id: string;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          phone?: string;
          public_phone_visible?: boolean;
          address?: string;
          description?: string | null;
          logo_storage_path?: string | null;
          status?: "active" | "paused" | "suspended";
          status_reason?: string | null;
          paused_at?: string | null;
          suspended_at?: string | null;
          owner_clerk_user_id?: string;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      store_members: {
        Row: {
          id: string;
          store_id: string;
          clerk_user_id: string;
          role: "owner" | "operator";
          status: "active" | "invited" | "disabled";
          email: string | null;
          display_name: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          clerk_user_id: string;
          role: "owner" | "operator";
          status?: "active" | "invited" | "disabled";
          email?: string | null;
          display_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          clerk_user_id?: string;
          role?: "owner" | "operator";
          status?: "active" | "invited" | "disabled";
          email?: string | null;
          display_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_members_store_id_fkey";
            columns: ["store_id"];
            isOneToOne: false;
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_admins: {
        Row: {
          clerk_user_id: string;
          note: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          clerk_user_id: string;
          note?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          clerk_user_id?: string;
          note?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      submissions: {
        Row: {
          id: string;
          store_id: string;
          idempotency_key: string;
          manifest_hash: string;
          status: "pending" | "finalized" | "failed" | "abandoned";
          order_id: string;
          customer_name: string | null;
          customer_phone: string | null;
          instructions: string | null;
          print_mode: "bw" | "colour" | "unspecified";
          copies: number;
          sides: "single" | "double" | "unspecified";
          file_manifest: Json;
          file_count: number;
          total_size_bytes: number;
          failure_code: string | null;
          client_ip_hash: string | null;
          client_fill_ms: number | null;
          privacy_notice_version: string;
          expires_at: string;
          finalized_at: string | null;
          objects_cleaned_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          idempotency_key: string;
          manifest_hash: string;
          status?: "pending" | "finalized" | "failed" | "abandoned";
          order_id: string;
          customer_name?: string | null;
          customer_phone?: string | null;
          instructions?: string | null;
          print_mode?: "bw" | "colour" | "unspecified";
          copies?: number;
          sides?: "single" | "double" | "unspecified";
          file_manifest: Json;
          file_count: number;
          total_size_bytes: number;
          failure_code?: string | null;
          client_ip_hash?: string | null;
          client_fill_ms?: number | null;
          privacy_notice_version: string;
          expires_at: string;
          finalized_at?: string | null;
          objects_cleaned_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: "pending" | "finalized" | "failed" | "abandoned";
          failure_code?: string | null;
          objects_cleaned_at?: string | null;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          order_number: string;
          store_id: string;
          submission_id: string | null;
          customer_name: string;
          customer_phone: string;
          instructions: string | null;
          print_mode: "bw" | "colour" | "unspecified";
          copies: number;
          sides: "single" | "double" | "unspecified";
          privacy_notice_version: string;
          status: "NEW" | "PRINTING" | "COMPLETED" | "CANCELLED";
          cancel_reason: string | null;
          file_count: number;
          total_size_bytes: number;
          submitted_at: string;
          first_listed_at: string | null;
          first_viewed_at: string | null;
          printing_at: string | null;
          completed_at: string | null;
          cancelled_at: string | null;
          files_purged_at: string | null;
          pii_scrubbed_at: string | null;
          version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          order_number: string;
          store_id: string;
          submission_id?: string | null;
          customer_name: string;
          customer_phone: string;
          instructions?: string | null;
          print_mode?: "bw" | "colour" | "unspecified";
          copies?: number;
          sides?: "single" | "double" | "unspecified";
          privacy_notice_version: string;
          status?: "NEW" | "PRINTING" | "COMPLETED" | "CANCELLED";
          cancel_reason?: string | null;
          file_count: number;
          total_size_bytes: number;
          submitted_at?: string;
        };
        Update: {
          status?: "NEW" | "PRINTING" | "COMPLETED" | "CANCELLED";
          cancel_reason?: string | null;
          first_listed_at?: string | null;
          first_viewed_at?: string | null;
          printing_at?: string | null;
          completed_at?: string | null;
          cancelled_at?: string | null;
          files_purged_at?: string | null;
          pii_scrubbed_at?: string | null;
          version?: number;
        };
        Relationships: [];
      };
      order_files: {
        Row: {
          id: string;
          order_id: string;
          store_id: string;
          original_filename: string;
          extension: "pdf" | "jpg" | "png";
          mime_type: "application/pdf" | "image/jpeg" | "image/png";
          file_size_bytes: number;
          storage_path: string;
          sort_index: number;
          page_count: number | null;
          expires_at: string;
          claimed_until: string | null;
          deleted_at: string | null;
          delete_attempts: number;
          last_delete_error: string | null;
          print_mode: "bw" | "colour" | "unspecified" | null;
          sides: "single" | "double" | "unspecified" | null;
          copies: number | null;
          instructions: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          order_id: string;
          store_id: string;
          original_filename: string;
          extension: "pdf" | "jpg" | "png";
          mime_type: "application/pdf" | "image/jpeg" | "image/png";
          file_size_bytes: number;
          storage_path: string;
          sort_index: number;
          expires_at: string;
          print_mode?: "bw" | "colour" | "unspecified" | null;
          sides?: "single" | "double" | "unspecified" | null;
          copies?: number | null;
          instructions?: string | null;
        };
        Update: {
          claimed_until?: string | null;
          deleted_at?: string | null;
          delete_attempts?: number;
          last_delete_error?: string | null;
          expires_at?: string;
          instructions?: string | null;
        };
        Relationships: [];
      };
      order_events: {
        Row: {
          id: string;
          order_id: string;
          store_id: string;
          event_type: "submitted" | "status_changed" | "viewed" | "files_expired" | "pii_scrubbed";
          old_status: string | null;
          new_status: string | null;
          actor_type: "customer" | "staff" | "system" | "admin";
          actor_clerk_user_id: string | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          store_id: string;
          event_type: "submitted" | "status_changed" | "viewed" | "files_expired" | "pii_scrubbed";
          old_status?: string | null;
          new_status?: string | null;
          actor_type: "customer" | "staff" | "system" | "admin";
          actor_clerk_user_id?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      audit_events: {
        Row: {
          id: string;
          occurred_at: string;
          actor_type: "customer" | "staff" | "admin" | "system";
          actor_clerk_user_id: string | null;
          action: string;
          store_id: string | null;
          order_id: string | null;
          file_id: string | null;
          ip_hash: string | null;
          request_id: string | null;
          metadata: Json;
        };
        Insert: {
          id?: string;
          occurred_at?: string;
          actor_type: "customer" | "staff" | "admin" | "system";
          actor_clerk_user_id?: string | null;
          action: string;
          store_id?: string | null;
          order_id?: string | null;
          file_id?: string | null;
          ip_hash?: string | null;
          request_id?: string | null;
          metadata?: Json;
        };
        Update: {
          id?: string;
          occurred_at?: string;
          actor_type?: "customer" | "staff" | "admin" | "system";
          actor_clerk_user_id?: string | null;
          action?: string;
          store_id?: string | null;
          order_id?: string | null;
          file_id?: string | null;
          ip_hash?: string | null;
          request_id?: string | null;
          metadata?: Json;
        };
        Relationships: [];
      };
      rate_limit_counters: {
        Row: {
          key: string;
          window_start: string;
          count: number;
        };
        Insert: {
          key: string;
          window_start: string;
          count?: number;
        };
        Update: {
          count?: number;
        };
        Relationships: [];
      };
      job_runs: {
        Row: {
          id: string;
          job_name: string;
          started_at: string;
          finished_at: string | null;
          status: "running" | "succeeded" | "partial" | "failed";
          stats: Json;
          error: string | null;
        };
        Insert: {
          id?: string;
          job_name: string;
          started_at?: string;
          finished_at?: string | null;
          status?: "running" | "succeeded" | "partial" | "failed";
          stats?: Json;
          error?: string | null;
        };
        Update: {
          finished_at?: string | null;
          status?: "running" | "succeeded" | "partial" | "failed";
          stats?: Json;
          error?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_store_with_owner: {
        Args: {
          p_owner_clerk_user_id: string;
          p_owner_email: string;
          p_owner_display_name: string;
          p_name: string;
          p_phone: string;
          p_address: string;
          p_slug_base: string;
        };
        Returns: {
          r_store_id: string;
          r_slug: string;
        }[];
      };
      set_store_availability: {
        Args: {
          p_store_id: string;
          p_status: string;
          p_actor_clerk_user_id: string;
        };
        Returns: string;
      };
      generate_order_number: {
        Args: Record<string, never>;
        Returns: string;
      };
      finalize_submission: {
        Args: {
          p_submission_id: string;
          p_idempotency_key: string;
          p_client_fill_ms: number | null;
          p_active_file_ttl_hours: number;
        };
        Returns: {
          r_order_id: string;
          r_order_number: string;
          r_submitted_at: string;
          r_file_count: number;
          r_replayed: boolean;
        }[];
      };
      transition_order_status: {
        Args: {
          p_store_id: string;
          p_order_id: string;
          p_expected_status: string;
          p_new_status: string;
          p_actor_clerk_user_id: string;
          p_cancel_reason: string | null;
          p_terminal_file_ttl_hours: number | null;
        };
        Returns: {
          r_order_id: string;
          r_status: string;
          r_version: number;
          r_updated_at: string;
        }[];
      };
      mark_order_viewed: {
        Args: {
          p_store_id: string;
          p_order_id: string;
          p_actor_clerk_user_id: string;
        };
        Returns: boolean;
      };
      mark_orders_listed: {
        Args: {
          p_store_id: string;
          p_order_ids: string[];
        };
        Returns: number;
      };
      store_dashboard_stats: {
        Args: {
          p_store_id: string;
        };
        Returns: {
          r_new: number;
          r_new_unviewed: number;
          r_printing: number;
          r_completed_today: number;
          r_cancelled_today: number;
          r_received_today: number;
          r_day_start: string;
        }[];
      };
      rate_limit_hit: {
        Args: {
          p_key: string;
          p_window_seconds: number;
          p_max: number;
        };
        Returns: {
          r_allowed: boolean;
          r_count: number;
          r_retry_after_s: number;
        }[];
      };
      claim_expired_files: {
        Args: {
          p_limit?: number;
          p_lease_seconds?: number;
          p_max_attempts?: number;
        };
        Returns: {
          r_file_id: string;
          r_order_id: string;
          r_store_id: string;
          r_storage_path: string;
          r_delete_attempts: number;
        }[];
      };
      mark_files_deleted: {
        Args: {
          p_file_ids: string[];
        };
        Returns: number;
      };
      record_file_delete_failure: {
        Args: {
          p_file_ids: string[];
          p_error: string;
        };
        Returns: number;
      };
      abandon_stale_submissions: {
        Args: {
          p_stale_minutes?: number;
          p_limit?: number;
        };
        Returns: number;
      };
      scrub_order_pii: {
        Args: {
          p_retention_days?: number;
          p_limit?: number;
        };
        Returns: number;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
