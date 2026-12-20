// =============================================================================
// buildgallery — mcp database types (EX-P04, widened in EX-P06)
// =============================================================================
// The Database generic handed to withSupabase<Database>(), so ctx.supabase is
// a typed client rather than SupabaseClient<unknown>.
//
// This is DELIBERATELY PARTIAL. It carries only the tables this function
// actually touches, and of each only the columns it reads or writes.
// src/integrations/supabase/types.ts is the generated whole-schema file, and
// it cannot be imported here: an edge function cannot reach into src/, and
// copying five thousand lines of unrelated tables into this folder would put
// a second copy of the schema under the connector's care.
//
// Each later step widens this file by exactly the tables it adds. A column
// named here that does not exist in the database is a lie the compiler will
// believe, so nothing goes in until the migration that creates it lands.
//
//   EX-P04  profiles        whoami reads display_name and username
//   EX-P06  import_sessions the pipe, in full — 20260917120000_import_sessions.sql
//           builds          begin_import verifies a target; list_drafts lists
//           build_nodes     list_drafts counts a draft's parts
//   MC-02   import_sessions' new columns and the five import functions —
//           20261225120000_mc02_imports_that_hold.sql
//   MC-05   import_complete_source and import_raw_overdue —
//           20261226120000_mc05_sources.sql. import_sources is probed, not typed:
//           the connector writes it only through the function
//   EX-P19  node_types      the vocabulary resource reads four columns, filters
//                           on is_active and orders by sort — from
//                           20260823120000_build_record_core_schema.sql
// =============================================================================

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          username: string | null;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          username?: string | null;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          username?: string | null;
        };
        Relationships: [];
      };
      import_sessions: {
        Row: {
          id: string;
          user_id: string;
          client: string | null;
          model: string | null;
          source_hint: string | null;
          fingerprint: string | null;
          content_hash: string | null;
          status: string;
          chunk_count: number;
          expected_chunks: number | null;
          total_chars: number;
          declared_turns: number | null;
          declared_chars: number | null;
          reader_id: string | null;
          detection_reason: string | null;
          proposal: unknown | null;
          secret_findings: unknown | null;
          error: string | null;
          target_build_id: string | null;
          build_id: string | null;
          created_at: string;
          updated_at: string;
          expires_at: string;
          // MC-02 (20261225120000_mc02_imports_that_hold.sql). Read only on the path that runs once it is applied.
          total_bytes: number;
          duplicate_of: string | null;
          source_session_id: string | null;
          source_revision: number | null;
          revision_of: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          client?: string | null;
          model?: string | null;
          source_hint?: string | null;
          fingerprint?: string | null;
          content_hash?: string | null;
          status?: string;
          chunk_count?: number;
          expected_chunks?: number | null;
          total_chars?: number;
          declared_turns?: number | null;
          declared_chars?: number | null;
          reader_id?: string | null;
          detection_reason?: string | null;
          proposal?: unknown | null;
          secret_findings?: unknown | null;
          error?: string | null;
          target_build_id?: string | null;
          build_id?: string | null;
          created_at?: string;
          updated_at?: string;
          expires_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          client?: string | null;
          model?: string | null;
          source_hint?: string | null;
          fingerprint?: string | null;
          content_hash?: string | null;
          status?: string;
          chunk_count?: number;
          expected_chunks?: number | null;
          total_chars?: number;
          declared_turns?: number | null;
          declared_chars?: number | null;
          reader_id?: string | null;
          detection_reason?: string | null;
          proposal?: unknown | null;
          secret_findings?: unknown | null;
          error?: string | null;
          target_build_id?: string | null;
          build_id?: string | null;
          created_at?: string;
          updated_at?: string;
          expires_at?: string;
        };
        Relationships: [];
      };
      builds: {
        Row: {
          id: string;
          creator_id: string;
          title: string;
          status: string;
          updated_at: string;
          /** MC-13: a posted build is named by its slug in its address (/b2/<slug>). */
          slug: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          title: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          creator_id?: string;
          title?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      build_nodes: {
        Row: {
          id: string;
          build_id: string;
        };
        Insert: {
          id?: string;
          build_id: string;
        };
        Update: {
          id?: string;
          build_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "build_nodes_build_id_fkey";
            columns: ["build_id"];
            isOneToOne: false;
            referencedRelation: "builds";
            referencedColumns: ["id"];
          },
        ];
      };
      node_types: {
        Row: {
          key: string;
          label: string;
          category: string;
          schema: unknown;
          is_active: boolean;
          sort: number;
        };
        Insert: {
          key: string;
          label: string;
          category: string;
          schema?: unknown;
          is_active?: boolean;
          sort?: number;
        };
        Update: {
          key?: string;
          label?: string;
          category?: string;
          schema?: unknown;
          is_active?: boolean;
          sort?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    // MC-02: the import functions, 20261225120000_mc02_imports_that_hold.sql. Each answers jsonb.
    Functions: {
      import_rate_hit: { Args: { _action: string }; Returns: boolean };
      import_begin: {
        Args: {
          _client?: string | null;
          _model?: string | null;
          _source_hint?: string | null;
          _fingerprint?: string | null;
          _declared_turns?: number | null;
          _declared_chars?: number | null;
          _target_build_id?: string | null;
        };
        Returns: unknown;
      };
      import_append: {
        Args: {
          _import_id: string;
          _seq: number;
          _sent_sha256: string;
          _stored_sha256: string;
          _chars: number;
          _bytes: number;
          _findings: unknown;
        };
        Returns: unknown;
      };
      import_seal: { Args: { _import_id: string; _expected_chunks: number }; Returns: unknown };
      import_complete: { Args: { _import_id: string; _lease: string; _outcome: string; _result: unknown }; Returns: unknown };
      // MC-05: 20261226120000_mc05_sources.sql.
      import_complete_source: {
        Args: { _import_id: string; _lease: string; _outcome: string; _result: unknown; _source: unknown };
        Returns: unknown;
      };
      import_raw_overdue: { Args: Record<never, never>; Returns: string[] };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}
