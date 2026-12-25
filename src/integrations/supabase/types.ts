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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      account_deletions: {
        Row: {
          completed_at: string | null
          requested_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          requested_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          requested_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ad_impressions: {
        Row: {
          content_id: string
          converted: boolean
          dismissed_at: string | null
          id: string
          shown_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          converted?: boolean
          dismissed_at?: string | null
          id?: string
          shown_at?: string
          user_id?: string | null
        }
        Update: {
          content_id?: string
          converted?: boolean
          dismissed_at?: string | null
          id?: string
          shown_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_impressions_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_impressions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ad_impressions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          details: Json | null
          id: number
          ip: string | null
          target_id: string | null
          target_table: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          details?: Json | null
          id?: never
          ip?: string | null
          target_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          details?: Json | null
          id?: never
          ip?: string | null
          target_id?: string | null
          target_table?: string | null
        }
        Relationships: []
      }
      ai_export_log: {
        Row: {
          exported_at: string
          exporter_id: string | null
          format: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          exported_at?: string
          exporter_id?: string | null
          format: string
          id?: string
          post_id: string
        }
        Update: {
          exported_at?: string
          exporter_id?: string | null
          format?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_export_log_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_tools_registry: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          category: string | null
          created_at: string
          description: string | null
          id: string
          is_official: boolean
          logo_url: string | null
          name: string
          rejected_reason: string | null
          slug: string | null
          status: string
          submitted_by: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_official?: boolean
          logo_url?: string | null
          name: string
          rejected_reason?: string | null
          slug?: string | null
          status?: string
          submitted_by?: string | null
          website_url?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_official?: boolean
          logo_url?: string | null
          name?: string
          rejected_reason?: string | null
          slug?: string | null
          status?: string
          submitted_by?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_tools_registry_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ai_tools_registry_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_tools_registry_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ai_tools_registry_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      block_variations: {
        Row: {
          block_id: string
          file_name: string | null
          file_url: string | null
          formatting: Json | null
          id: string
          image_description: string | null
          image_url: string | null
          position: number
          text_content: string | null
          variation_label: string
          variation_type: string
        }
        ComputedFields: never
        Insert: {
          block_id: string
          file_name?: string | null
          file_url?: string | null
          formatting?: Json | null
          id?: string
          image_description?: string | null
          image_url?: string | null
          position: number
          text_content?: string | null
          variation_label: string
          variation_type: string
        }
        Update: {
          block_id?: string
          file_name?: string | null
          file_url?: string | null
          formatting?: Json | null
          id?: string
          image_description?: string | null
          image_url?: string | null
          position?: number
          text_content?: string | null
          variation_label?: string
          variation_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "block_variations_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "content_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_grants: {
        Row: {
          blocked_at: string
          client_id: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string
          client_id: string
          reason?: string | null
          user_id: string
        }
        Update: {
          blocked_at?: string
          client_id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bounties: {
        Row: {
          accepted_solution_id: string | null
          author_id: string
          build_id: string | null
          closes_at: string | null
          created_at: string
          gap_node_id: string | null
          id: string
          is_meta: boolean
          legacy_item_id: string | null
          me_too_count: number
          meta_parent_id: string | null
          reward_gbp: number | null
          solved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_solution_id?: string | null
          author_id: string
          build_id?: string | null
          closes_at?: string | null
          created_at?: string
          gap_node_id?: string | null
          id?: string
          is_meta?: boolean
          legacy_item_id?: string | null
          me_too_count?: number
          meta_parent_id?: string | null
          reward_gbp?: number | null
          solved_at?: string | null
          status?: string
        }
        Update: {
          accepted_solution_id?: string | null
          author_id?: string
          build_id?: string | null
          closes_at?: string | null
          created_at?: string
          gap_node_id?: string | null
          id?: string
          is_meta?: boolean
          legacy_item_id?: string | null
          me_too_count?: number
          meta_parent_id?: string | null
          reward_gbp?: number | null
          solved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "bounties_accepted_solution_id_fkey"
            columns: ["accepted_solution_id"]
            isOneToOne: false
            referencedRelation: "solutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounties_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bounties_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounties_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounties_gap_node_id_fkey"
            columns: ["gap_node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounties_legacy_item_id_fkey"
            columns: ["legacy_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounties_meta_parent_id_fkey"
            columns: ["meta_parent_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
        ]
      }
      bounty_author_review: {
        Row: {
          author_id: string
          bounty_id: string
          created_at: string
          id: string
          private_note: string | null
          solution_id: string
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          bounty_id: string
          created_at?: string
          id?: string
          private_note?: string | null
          solution_id: string
          state: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          bounty_id?: string
          created_at?: string
          id?: string
          private_note?: string | null
          solution_id?: string
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bounty_author_review_bounty_id_fkey"
            columns: ["bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
        ]
      }
      bounty_comment_last_read: {
        Row: {
          bounty_id: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bounty_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          bounty_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bounty_comment_last_read_bounty_id_fkey"
            columns: ["bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
        ]
      }
      bounty_comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          reaction: string
          reactor_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          reaction: string
          reactor_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          reaction?: string
          reactor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bounty_comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "bounty_discussion_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      bounty_deadline_extensions: {
        Row: {
          bounty_id: string
          created_at: string
          extended_by: string
          id: string
          new_deadline: string
          previous_deadline: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          bounty_id: string
          created_at?: string
          extended_by: string
          id?: string
          new_deadline: string
          previous_deadline?: string | null
          reason?: string | null
        }
        Update: {
          bounty_id?: string
          created_at?: string
          extended_by?: string
          id?: string
          new_deadline?: string
          previous_deadline?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bounty_deadline_extensions_bounty_id_fkey"
            columns: ["bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
        ]
      }
      bounty_discussion_comments: {
        Row: {
          author_id: string
          body: string
          bounty_id: string
          created_at: string
          id: string
          parent_comment_id: string | null
          tagged_bounty_author: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          bounty_id: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          tagged_bounty_author?: boolean
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          bounty_id?: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          tagged_bounty_author?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bounty_discussion_comments_bounty_id_fkey"
            columns: ["bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounty_discussion_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "bounty_discussion_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      bounty_me_too_marks: {
        Row: {
          bounty_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bounty_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          bounty_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bounty_me_too_marks_bounty_id_fkey"
            columns: ["bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounty_me_too_marks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bounty_me_too_marks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      build_comment_work: {
        Row: {
          build_id: string | null
          comment_id: string
          kind: string
          node_id: string | null
          position: number
          removed: string | null
          session_key: string | null
          snapshot: Json | null
        }
        ComputedFields: never
        Insert: {
          build_id?: string | null
          comment_id: string
          kind: string
          node_id?: string | null
          position: number
          removed?: string | null
          session_key?: string | null
          snapshot?: Json | null
        }
        Update: {
          build_id?: string | null
          comment_id?: string
          kind?: string
          node_id?: string | null
          position?: number
          removed?: string | null
          session_key?: string | null
          snapshot?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "build_comment_work_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_comment_work_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "build_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_comment_work_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      build_comments: {
        Row: {
          author_id: string
          body: string
          build_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          is_hidden: boolean
          media_kind: string | null
          media_path: string | null
          node_id: string | null
          parent_id: string | null
          part_key: string | null
          rebuild_build_id: string | null
          session_key: string | null
          snapshot: Json | null
          used_at: string | null
          used_by: string | null
          work_kind: string | null
          cn_comment_thread: string | null
        }
        ComputedFields: "cn_comment_thread"
        Insert: {
          author_id: string
          body: string
          build_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          is_hidden?: boolean
          media_kind?: string | null
          media_path?: string | null
          node_id?: string | null
          parent_id?: string | null
          part_key?: string | null
          rebuild_build_id?: string | null
          session_key?: string | null
          snapshot?: Json | null
          used_at?: string | null
          used_by?: string | null
          work_kind?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          build_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          is_hidden?: boolean
          media_kind?: string | null
          media_path?: string | null
          node_id?: string | null
          parent_id?: string | null
          part_key?: string | null
          rebuild_build_id?: string | null
          session_key?: string | null
          snapshot?: Json | null
          used_at?: string | null
          used_by?: string | null
          work_kind?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "build_comments_author_profile_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "build_comments_author_profile_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_comments_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_comments_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "build_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_comments_rebuild_build_id_fkey"
            columns: ["rebuild_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_comments_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "build_comments_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      build_events: {
        Row: {
          build_id: string
          created_at: string
          id: string
          kind: string
          occurred_at: string | null
          ordinal: number
          payload: NonNullable<Json>
          phase: number | null
          phase_title: string | null
          produced_node_id: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          created_at?: string
          id?: string
          kind: string
          occurred_at?: string | null
          ordinal: number
          payload?: NonNullable<Json>
          phase?: number | null
          phase_title?: string | null
          produced_node_id?: string | null
          visibility?: string
        }
        Update: {
          build_id?: string
          created_at?: string
          id?: string
          kind?: string
          occurred_at?: string | null
          ordinal?: number
          payload?: NonNullable<Json>
          phase?: number | null
          phase_title?: string | null
          produced_node_id?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "build_events_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_events_produced_node_id_fkey"
            columns: ["produced_node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      build_layers: {
        Row: {
          approved: boolean
          approved_at: string | null
          build_id: string
          content: NonNullable<Json>
          created_at: string
          edited_by_creator: boolean
          generated_at: string
          generated_from_hash: string
          id: string
          layer: string
          model_used: string | null
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          approved_at?: string | null
          build_id: string
          content?: NonNullable<Json>
          created_at?: string
          edited_by_creator?: boolean
          generated_at?: string
          generated_from_hash: string
          id?: string
          layer: string
          model_used?: string | null
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          build_id?: string
          content?: NonNullable<Json>
          created_at?: string
          edited_by_creator?: boolean
          generated_at?: string
          generated_from_hash?: string
          id?: string
          layer?: string
          model_used?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "build_layers_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      build_likes: {
        Row: {
          build_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          build_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "build_likes_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      build_media: {
        Row: {
          bucket: string
          build_id: string
          bytes: number | null
          caption: string | null
          created_at: string
          duration: number | null
          filename: string | null
          height: number | null
          id: string
          kind: string
          metadata: Json | null
          mime: string | null
          node_id: string | null
          path: string
          post_position: number | null
          post_text: string | null
          poster_path: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          bucket?: string
          build_id: string
          bytes?: number | null
          caption?: string | null
          created_at?: string
          duration?: number | null
          filename?: string | null
          height?: number | null
          id?: string
          kind: string
          metadata?: Json | null
          mime?: string | null
          node_id?: string | null
          path: string
          post_position?: number | null
          post_text?: string | null
          poster_path?: string | null
          width?: number | null
        }
        Update: {
          bucket?: string
          build_id?: string
          bytes?: number | null
          caption?: string | null
          created_at?: string
          duration?: number | null
          filename?: string | null
          height?: number | null
          id?: string
          kind?: string
          metadata?: Json | null
          mime?: string | null
          node_id?: string | null
          path?: string
          post_position?: number | null
          post_text?: string | null
          poster_path?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "build_media_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_media_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      build_mutes: {
        Row: {
          build_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          build_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "build_mutes_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_mutes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "build_mutes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      build_nodes: {
        Row: {
          build_id: string
          contributor_id: string | null
          created_at: string
          event_id: string | null
          id: string
          is_gap: boolean
          note: string | null
          parent_id: string | null
          payload: NonNullable<Json>
          position: number | null
          source_ref: Json | null
          title: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          contributor_id?: string | null
          created_at?: string
          event_id?: string | null
          id?: string
          is_gap?: boolean
          note?: string | null
          parent_id?: string | null
          payload?: NonNullable<Json>
          position?: number | null
          source_ref?: Json | null
          title?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          build_id?: string
          contributor_id?: string | null
          created_at?: string
          event_id?: string | null
          id?: string
          is_gap?: boolean
          note?: string | null
          parent_id?: string | null
          payload?: NonNullable<Json>
          position?: number | null
          source_ref?: Json | null
          title?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "build_nodes_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_nodes_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "build_nodes_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_nodes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "build_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_nodes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_nodes_type_fkey"
            columns: ["type"]
            isOneToOne: false
            referencedRelation: "node_types"
            referencedColumns: ["key"]
          },
        ]
      }
      build_profile_display: {
        Row: {
          build_id: string
          display: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          display: string
          updated_at?: string
        }
        Update: {
          build_id?: string
          display?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "build_profile_display_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: true
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      build_reproductions: {
        Row: {
          build_id: string
          confirmed_at: string
          created_at: string
          id: string
          metadata: Json | null
          model_used: string | null
          note: string | null
          result: string | null
          user_id: string
          worked: boolean
        }
        ComputedFields: never
        Insert: {
          build_id: string
          confirmed_at?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          model_used?: string | null
          note?: string | null
          result?: string | null
          user_id: string
          worked?: boolean
        }
        Update: {
          build_id?: string
          confirmed_at?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          model_used?: string | null
          note?: string | null
          result?: string | null
          user_id?: string
          worked?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "build_reproductions_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      build_saves: {
        Row: {
          build_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          build_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "build_saves_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      build_sessions: {
        Row: {
          build_id: string
          collapsed: boolean
          created_at: string
          import_id: string | null
          position: number
          session_key: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          collapsed?: boolean
          created_at?: string
          import_id?: string | null
          position: number
          session_key: string
        }
        Update: {
          build_id?: string
          collapsed?: boolean
          created_at?: string
          import_id?: string | null
          position?: number
          session_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "build_sessions_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_sessions_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "import_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      build_updates: {
        Row: {
          build_id: string
          created_at: string
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          created_at?: string
          id?: string
          note: string
        }
        Update: {
          build_id?: string
          created_at?: string
          id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "build_updates_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      builds: {
        Row: {
          agent_count: number | null
          ai_turn_count: number
          allow_as_post_source: boolean
          answers_comment_id: string | null
          classification: NonNullable<Json>
          comment_count: number
          completeness: number | null
          cost_monthly: number | null
          cost_setup: number | null
          cover_media_id: string | null
          created_at: string
          created_via: Json | null
          creator_id: string
          currency: string | null
          donation_enabled: boolean | null
          facets: string[]
          forked_from_event_id: string | null
          group_id: string | null
          hero_node_id: string | null
          id: string
          in_review: boolean
          in_review_since: string | null
          is_brief: boolean
          is_hidden: boolean
          last_confirmed_at: string | null
          last_confirmed_model: string | null
          like_count: number
          live_url: string | null
          made_for: string[] | null
          made_for_topic_id: string | null
          made_with: string[] | null
          making: NonNullable<Json>
          models_used: string[]
          monetisation_type: string | null
          outcome: string | null
          parent_build_id: string | null
          part_count: number | null
          patterns: string[]
          post_doc: Json | null
          price_gbp: number | null
          prompt_count: number
          published_at: string | null
          rebuild_count: number
          rebuild_first_change: Json | null
          rebuild_light: boolean
          rebuild_note: string | null
          repo_url: string | null
          reproduction_count: number
          root_build_id: string | null
          save_count: number
          session_count: number
          shape: string
          slug: string
          solves_node_id: string | null
          source_content_item_id: string | null
          source_handle_at_fork: string | null
          source_title_at_fork: string | null
          status: string
          step_count: number | null
          time_to_first_result: number | null
          title: string
          updated_at: string
          worked_models: string[]
          has_open_ask: boolean | null
          still_open_topic_count: number | null
        }
        ComputedFields: "has_open_ask" | "still_open_topic_count"
        Insert: {
          agent_count?: number | null
          ai_turn_count?: number
          allow_as_post_source?: boolean
          answers_comment_id?: string | null
          classification?: NonNullable<Json>
          comment_count?: number
          completeness?: number | null
          cost_monthly?: number | null
          cost_setup?: number | null
          cover_media_id?: string | null
          created_at?: string
          created_via?: Json | null
          creator_id: string
          currency?: string | null
          donation_enabled?: boolean | null
          facets?: string[]
          forked_from_event_id?: string | null
          group_id?: string | null
          hero_node_id?: string | null
          id?: string
          in_review?: boolean
          in_review_since?: string | null
          is_brief?: boolean
          is_hidden?: boolean
          last_confirmed_at?: string | null
          last_confirmed_model?: string | null
          like_count?: number
          live_url?: string | null
          made_for?: string[] | null
          made_for_topic_id?: string | null
          made_with?: string[] | null
          making?: NonNullable<Json>
          models_used?: string[]
          monetisation_type?: string | null
          outcome?: string | null
          parent_build_id?: string | null
          part_count?: number | null
          patterns?: string[]
          post_doc?: Json | null
          price_gbp?: number | null
          prompt_count?: number
          published_at?: string | null
          rebuild_count?: number
          rebuild_first_change?: Json | null
          rebuild_light?: boolean
          rebuild_note?: string | null
          repo_url?: string | null
          reproduction_count?: number
          root_build_id?: string | null
          save_count?: number
          session_count?: number
          shape?: string
          slug: string
          solves_node_id?: string | null
          source_content_item_id?: string | null
          source_handle_at_fork?: string | null
          source_title_at_fork?: string | null
          status?: string
          step_count?: number | null
          time_to_first_result?: number | null
          title: string
          updated_at?: string
          worked_models?: string[]
        }
        Update: {
          agent_count?: number | null
          ai_turn_count?: number
          allow_as_post_source?: boolean
          answers_comment_id?: string | null
          classification?: NonNullable<Json>
          comment_count?: number
          completeness?: number | null
          cost_monthly?: number | null
          cost_setup?: number | null
          cover_media_id?: string | null
          created_at?: string
          created_via?: Json | null
          creator_id?: string
          currency?: string | null
          donation_enabled?: boolean | null
          facets?: string[]
          forked_from_event_id?: string | null
          group_id?: string | null
          hero_node_id?: string | null
          id?: string
          in_review?: boolean
          in_review_since?: string | null
          is_brief?: boolean
          is_hidden?: boolean
          last_confirmed_at?: string | null
          last_confirmed_model?: string | null
          like_count?: number
          live_url?: string | null
          made_for?: string[] | null
          made_for_topic_id?: string | null
          made_with?: string[] | null
          making?: NonNullable<Json>
          models_used?: string[]
          monetisation_type?: string | null
          outcome?: string | null
          parent_build_id?: string | null
          part_count?: number | null
          patterns?: string[]
          post_doc?: Json | null
          price_gbp?: number | null
          prompt_count?: number
          published_at?: string | null
          rebuild_count?: number
          rebuild_first_change?: Json | null
          rebuild_light?: boolean
          rebuild_note?: string | null
          repo_url?: string | null
          reproduction_count?: number
          root_build_id?: string | null
          save_count?: number
          session_count?: number
          shape?: string
          slug?: string
          solves_node_id?: string | null
          source_content_item_id?: string | null
          source_handle_at_fork?: string | null
          source_title_at_fork?: string | null
          status?: string
          step_count?: number | null
          time_to_first_result?: number | null
          title?: string
          updated_at?: string
          worked_models?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "builds_answers_comment_id_fkey"
            columns: ["answers_comment_id"]
            isOneToOne: false
            referencedRelation: "build_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "build_media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "builds_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_forked_from_event_id_fkey"
            columns: ["forked_from_event_id"]
            isOneToOne: false
            referencedRelation: "build_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_hero_node_id_fkey"
            columns: ["hero_node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_made_for_topic_id_fkey"
            columns: ["made_for_topic_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_parent_build_id_fkey"
            columns: ["parent_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_root_build_id_fkey"
            columns: ["root_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_solves_node_id_fkey"
            columns: ["solves_node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_source_content_item_id_fkey"
            columns: ["source_content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_history: {
        Row: {
          challenge_key: string
          completed_at: string
          id: string
          title: string | null
          user_id: string
          xp_awarded: number
        }
        ComputedFields: never
        Insert: {
          challenge_key: string
          completed_at?: string
          id?: string
          title?: string | null
          user_id: string
          xp_awarded?: number
        }
        Update: {
          challenge_key?: string
          completed_at?: string
          id?: string
          title?: string | null
          user_id?: string
          xp_awarded?: number
        }
        Relationships: []
      }
      collab_invites: {
        Row: {
          content_id: string
          id: string
          invited_at: string | null
          invitee_id: string
          inviter_id: string
          responded_at: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          id?: string
          invited_at?: string | null
          invitee_id: string
          inviter_id: string
          responded_at?: string | null
          status?: string | null
        }
        Update: {
          content_id?: string
          id?: string
          invited_at?: string | null
          invitee_id?: string
          inviter_id?: string
          responded_at?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collab_invites_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collab_invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collab_invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collab_invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collab_invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      collab_split_contests: {
        Row: {
          content_id: string
          contestant_id: string
          created_at: string
          id: string
          original_percentage: number
          proposed_percentage: number
          reason: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          contestant_id: string
          created_at?: string
          id?: string
          original_percentage: number
          proposed_percentage: number
          reason?: string | null
          status?: string
        }
        Update: {
          content_id?: string
          contestant_id?: string
          created_at?: string
          id?: string
          original_percentage?: number
          proposed_percentage?: number
          reason?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "collab_split_contests_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collab_split_contests_contestant_id_fkey"
            columns: ["contestant_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collab_split_contests_contestant_id_fkey"
            columns: ["contestant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_follows: {
        Row: {
          collection_id: string
          followed_at: string
          follower_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          followed_at?: string
          follower_id: string
          id?: string
        }
        Update: {
          collection_id?: string
          followed_at?: string
          follower_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_follows_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collection_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_items: {
        Row: {
          added_at: string
          added_by: string
          build_id: string | null
          cached_meta: Json | null
          collection_id: string
          content_id: string | null
          id: string
          item_id: string | null
          item_kind: string | null
          note: string | null
          position: number
          saved_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by: string
          build_id?: string | null
          cached_meta?: Json | null
          collection_id: string
          content_id?: string | null
          id?: string
          item_id?: string | null
          item_kind?: string | null
          note?: string | null
          position: number
          saved_item_id?: string | null
        }
        Update: {
          added_at?: string
          added_by?: string
          build_id?: string | null
          cached_meta?: Json | null
          collection_id?: string
          content_id?: string | null
          id?: string
          item_id?: string | null
          item_kind?: string | null
          note?: string | null
          position?: number
          saved_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collection_items_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collection_items_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_saved_item_id_fkey"
            columns: ["saved_item_id"]
            isOneToOne: false
            referencedRelation: "saved_items"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          accent_color: string
          created_at: string
          description: string | null
          follower_count: number
          id: string
          is_default: boolean
          is_public: boolean
          item_count: number
          owner_id: string
          project_id: string | null
          slug: string | null
          title: string
          updated_at: string
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          created_at?: string
          description?: string | null
          follower_count?: number
          id?: string
          is_default?: boolean
          is_public?: boolean
          item_count?: number
          owner_id: string
          project_id?: string | null
          slug?: string | null
          title: string
          updated_at?: string
          visibility?: string | null
        }
        Update: {
          accent_color?: string
          created_at?: string
          description?: string | null
          follower_count?: number
          id?: string
          is_default?: boolean
          is_public?: boolean
          item_count?: number
          owner_id?: string
          project_id?: string | null
          slug?: string | null
          title?: string
          updated_at?: string
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collections_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collections_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "content_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      composed_drafts: {
        Row: {
          ai_written: NonNullable<Json>
          build_id: string
          classification: NonNullable<Json>
          client_id: string | null
          composed_at: string
          composed_by: string | null
          counts: NonNullable<Json>
          description_ai: boolean
          gaps: NonNullable<Json>
          idempotency_key: string | null
          rebuilt: NonNullable<Json>
          revision: number
          secrets: NonNullable<Json>
          skipped: NonNullable<Json>
          source_ids: string[]
          tools: string[]
          updated_at: string
          user_id: string
          values: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          ai_written?: NonNullable<Json>
          build_id: string
          classification?: NonNullable<Json>
          client_id?: string | null
          composed_at?: string
          composed_by?: string | null
          counts?: NonNullable<Json>
          description_ai?: boolean
          gaps?: NonNullable<Json>
          idempotency_key?: string | null
          rebuilt?: NonNullable<Json>
          revision?: number
          secrets?: NonNullable<Json>
          skipped?: NonNullable<Json>
          source_ids?: string[]
          tools?: string[]
          updated_at?: string
          user_id: string
          values?: NonNullable<Json>
        }
        Update: {
          ai_written?: NonNullable<Json>
          build_id?: string
          classification?: NonNullable<Json>
          client_id?: string | null
          composed_at?: string
          composed_by?: string | null
          counts?: NonNullable<Json>
          description_ai?: boolean
          gaps?: NonNullable<Json>
          idempotency_key?: string | null
          rebuilt?: NonNullable<Json>
          revision?: number
          secrets?: NonNullable<Json>
          skipped?: NonNullable<Json>
          source_ids?: string[]
          tools?: string[]
          updated_at?: string
          user_id?: string
          values?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "composed_drafts_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: true
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      connector_permissions: {
        Row: {
          client_id: string
          drafts_write: boolean
          proposals_write: boolean
          sources_read: boolean
          sources_write: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          drafts_write?: boolean
          proposals_write?: boolean
          sources_read?: boolean
          sources_write?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string
          drafts_write?: boolean
          proposals_write?: boolean
          sources_read?: boolean
          sources_write?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      connector_write_buckets: {
        Row: {
          added_by: string
          bucket_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          added_by: string
          bucket_id: string
          created_at?: string
        }
        Update: {
          added_by?: string
          bucket_id?: string
          created_at?: string
        }
        Relationships: []
      }
      content_blocks: {
        Row: {
          block_type: string
          content_id: string
          created_at: string
          external_file_url: string | null
          file_name: string | null
          file_size_bytes: number | null
          file_url: string | null
          formatting: Json | null
          formatting_type: string
          github_url: string | null
          id: string
          image_description: string | null
          image_url: string | null
          is_preview: boolean
          position: number
          sub_blocks: Json | null
          text_content: string | null
          use_instructions: string | null
        }
        ComputedFields: never
        Insert: {
          block_type: string
          content_id: string
          created_at?: string
          external_file_url?: string | null
          file_name?: string | null
          file_size_bytes?: number | null
          file_url?: string | null
          formatting?: Json | null
          formatting_type?: string
          github_url?: string | null
          id?: string
          image_description?: string | null
          image_url?: string | null
          is_preview?: boolean
          position: number
          sub_blocks?: Json | null
          text_content?: string | null
          use_instructions?: string | null
        }
        Update: {
          block_type?: string
          content_id?: string
          created_at?: string
          external_file_url?: string | null
          file_name?: string | null
          file_size_bytes?: number | null
          file_url?: string | null
          formatting?: Json | null
          formatting_type?: string
          github_url?: string | null
          id?: string
          image_description?: string | null
          image_url?: string | null
          is_preview?: boolean
          position?: number
          sub_blocks?: Json | null
          text_content?: string | null
          use_instructions?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_blocks_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      content_changelogs: {
        Row: {
          change_note: string
          content_id: string
          created_at: string | null
          created_by: string
          fields_changed_count: number | null
          id: string
          version_label: string | null
        }
        ComputedFields: never
        Insert: {
          change_note: string
          content_id: string
          created_at?: string | null
          created_by: string
          fields_changed_count?: number | null
          id?: string
          version_label?: string | null
        }
        Update: {
          change_note?: string
          content_id?: string
          created_at?: string | null
          created_by?: string
          fields_changed_count?: number | null
          id?: string
          version_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_changelogs_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_changelogs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_changelogs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_collaborators: {
        Row: {
          collaborator_id: string
          content_id: string
          id: string
          is_primary_author: boolean | null
          joined_at: string | null
        }
        ComputedFields: never
        Insert: {
          collaborator_id: string
          content_id: string
          id?: string
          is_primary_author?: boolean | null
          joined_at?: string | null
        }
        Update: {
          collaborator_id?: string
          content_id?: string
          id?: string
          is_primary_author?: boolean | null
          joined_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_collaborators_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_collaborators_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_collaborators_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      content_comments: {
        Row: {
          block_id: string | null
          content_id: string
          created_at: string
          id: string
          is_deleted: boolean
          like_count: number
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block_id?: string | null
          content_id: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          like_count?: number
          text: string
          user_id: string
        }
        Update: {
          block_id?: string | null
          content_id?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          like_count?: number
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_comments_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "content_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_comments_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_dependencies: {
        Row: {
          content_id: string
          dependency_note: string | null
          id: string
          requires_content_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          dependency_note?: string | null
          id?: string
          requires_content_id: string
        }
        Update: {
          content_id?: string
          dependency_note?: string | null
          id?: string
          requires_content_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_dependencies_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_dependencies_requires_content_id_fkey"
            columns: ["requires_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      content_item_results: {
        Row: {
          caption: string | null
          content_item_id: string
          created_at: string
          id: string
          kind: string
          media_url: string | null
          position: number
          text_content: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          content_item_id: string
          created_at?: string
          id?: string
          kind: string
          media_url?: string | null
          position?: number
          text_content?: string | null
        }
        Update: {
          caption?: string | null
          content_item_id?: string
          created_at?: string
          id?: string
          kind?: string
          media_url?: string | null
          position?: number
          text_content?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_item_results_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          ai_pdf_generated_at: string | null
          ai_pdf_url: string | null
          ai_tools: string[] | null
          approved_at: string | null
          article_body: Json | null
          avg_rating: number
          block_count: number
          block_types_used: string[]
          blog_referenced_post_ids: string[] | null
          blog_topic_category: string | null
          bounty_acceptance_criteria: string | null
          bounty_active_solvers: number
          bounty_deadline: string | null
          bounty_health_score: number | null
          bounty_is_meta: boolean
          bounty_meta_parent_id: string | null
          bounty_reward_amount: number | null
          bounty_reward_currency: string | null
          bounty_reward_type: string | null
          bounty_sequential_id: number | null
          bounty_solved_count: number
          bounty_status: string | null
          bounty_submissions_paused: boolean
          bounty_total_slots: number
          bounty_total_submissions: number
          canonical_export_payload: Json | null
          comment_count: number
          compatibility_status: string | null
          connection_count: number
          content_type: string
          cover_image_focal_x: number | null
          cover_image_focal_y: number | null
          cover_image_path: string | null
          cover_image_url: string | null
          created_at: string
          creator_id: string
          current_version: string
          custom_tags: string[] | null
          custom_use_case_description: string | null
          description: string | null
          difficulty: string
          domain: string | null
          donation_enabled: boolean
          download_count: number
          draft_name: string | null
          draft_saved_at: string | null
          embedding: string | null
          estimated_read_minutes: number | null
          estimated_reading_minutes: number | null
          evidence_caption: string | null
          evidence_media_type: string | null
          evidence_media_urls: string[] | null
          file_url: string | null
          fork_count: number
          fork_of_content_id: string | null
          fork_of_creator_id: string | null
          forked_from_solution_id: string | null
          has_curator_recommendation: boolean | null
          id: string
          is_pwyw: boolean
          is_verified: boolean
          last_metadata_recompute_at: string | null
          last_verified_at: string | null
          missing_block_count: number
          missing_stage_count: number
          model_base_architecture: string | null
          model_format: string | null
          model_license: string | null
          model_parameters: string | null
          model_run_with: string[] | null
          models_referenced: string[]
          monetisation_type: string
          other_tool_name: string | null
          outcome: string | null
          post_type: string
          prerequisites: string | null
          price_gbp: number | null
          published_at: string | null
          pwyw_avg_paid_gbp: number | null
          pwyw_enabled: boolean | null
          pwyw_floor_gbp: number | null
          pwyw_purchase_count: number | null
          rating_count: number
          reading_completion_count: number
          reblog_count: number
          results: Json | null
          slug: string | null
          stage_count: number
          stage_grids: Json | null
          star_rating: number
          status: string
          subtitle: string | null
          tags: string[]
          title: string
          tool_subtype: string | null
          tool_url: string | null
          tools_referenced: string[]
          topics: string[] | null
          use_case: string | null
          use_cases: string[] | null
          use_instructions: string | null
          verification_count: number
          verified_by_creator_at: string | null
          view_count: number
          visibility: string
          what_to_expect: string | null
          what_to_expect_blocks: Json | null
          word_count: number
        }
        ComputedFields: never
        Insert: {
          ai_pdf_generated_at?: string | null
          ai_pdf_url?: string | null
          ai_tools?: string[] | null
          approved_at?: string | null
          article_body?: Json | null
          avg_rating?: number
          block_count?: number
          block_types_used?: string[]
          blog_referenced_post_ids?: string[] | null
          blog_topic_category?: string | null
          bounty_acceptance_criteria?: string | null
          bounty_active_solvers?: number
          bounty_deadline?: string | null
          bounty_health_score?: number | null
          bounty_is_meta?: boolean
          bounty_meta_parent_id?: string | null
          bounty_reward_amount?: number | null
          bounty_reward_currency?: string | null
          bounty_reward_type?: string | null
          bounty_sequential_id?: number | null
          bounty_solved_count?: number
          bounty_status?: string | null
          bounty_submissions_paused?: boolean
          bounty_total_slots?: number
          bounty_total_submissions?: number
          canonical_export_payload?: Json | null
          comment_count?: number
          compatibility_status?: string | null
          connection_count?: number
          content_type: string
          cover_image_focal_x?: number | null
          cover_image_focal_y?: number | null
          cover_image_path?: string | null
          cover_image_url?: string | null
          created_at?: string
          creator_id: string
          current_version?: string
          custom_tags?: string[] | null
          custom_use_case_description?: string | null
          description?: string | null
          difficulty: string
          domain?: string | null
          donation_enabled?: boolean
          download_count?: number
          draft_name?: string | null
          draft_saved_at?: string | null
          embedding?: string | null
          estimated_read_minutes?: number | null
          estimated_reading_minutes?: number | null
          evidence_caption?: string | null
          evidence_media_type?: string | null
          evidence_media_urls?: string[] | null
          file_url?: string | null
          fork_count?: number
          fork_of_content_id?: string | null
          fork_of_creator_id?: string | null
          forked_from_solution_id?: string | null
          has_curator_recommendation?: boolean | null
          id?: string
          is_pwyw?: boolean
          is_verified?: boolean
          last_metadata_recompute_at?: string | null
          last_verified_at?: string | null
          missing_block_count?: number
          missing_stage_count?: number
          model_base_architecture?: string | null
          model_format?: string | null
          model_license?: string | null
          model_parameters?: string | null
          model_run_with?: string[] | null
          models_referenced?: string[]
          monetisation_type?: string
          other_tool_name?: string | null
          outcome?: string | null
          post_type?: string
          prerequisites?: string | null
          price_gbp?: number | null
          published_at?: string | null
          pwyw_avg_paid_gbp?: number | null
          pwyw_enabled?: boolean | null
          pwyw_floor_gbp?: number | null
          pwyw_purchase_count?: number | null
          rating_count?: number
          reading_completion_count?: number
          reblog_count?: number
          results?: Json | null
          slug?: string | null
          stage_count?: number
          stage_grids?: Json | null
          star_rating?: number
          status?: string
          subtitle?: string | null
          tags?: string[]
          title: string
          tool_subtype?: string | null
          tool_url?: string | null
          tools_referenced?: string[]
          topics?: string[] | null
          use_case?: string | null
          use_cases?: string[] | null
          use_instructions?: string | null
          verification_count?: number
          verified_by_creator_at?: string | null
          view_count?: number
          visibility?: string
          what_to_expect?: string | null
          what_to_expect_blocks?: Json | null
          word_count?: number
        }
        Update: {
          ai_pdf_generated_at?: string | null
          ai_pdf_url?: string | null
          ai_tools?: string[] | null
          approved_at?: string | null
          article_body?: Json | null
          avg_rating?: number
          block_count?: number
          block_types_used?: string[]
          blog_referenced_post_ids?: string[] | null
          blog_topic_category?: string | null
          bounty_acceptance_criteria?: string | null
          bounty_active_solvers?: number
          bounty_deadline?: string | null
          bounty_health_score?: number | null
          bounty_is_meta?: boolean
          bounty_meta_parent_id?: string | null
          bounty_reward_amount?: number | null
          bounty_reward_currency?: string | null
          bounty_reward_type?: string | null
          bounty_sequential_id?: number | null
          bounty_solved_count?: number
          bounty_status?: string | null
          bounty_submissions_paused?: boolean
          bounty_total_slots?: number
          bounty_total_submissions?: number
          canonical_export_payload?: Json | null
          comment_count?: number
          compatibility_status?: string | null
          connection_count?: number
          content_type?: string
          cover_image_focal_x?: number | null
          cover_image_focal_y?: number | null
          cover_image_path?: string | null
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          current_version?: string
          custom_tags?: string[] | null
          custom_use_case_description?: string | null
          description?: string | null
          difficulty?: string
          domain?: string | null
          donation_enabled?: boolean
          download_count?: number
          draft_name?: string | null
          draft_saved_at?: string | null
          embedding?: string | null
          estimated_read_minutes?: number | null
          estimated_reading_minutes?: number | null
          evidence_caption?: string | null
          evidence_media_type?: string | null
          evidence_media_urls?: string[] | null
          file_url?: string | null
          fork_count?: number
          fork_of_content_id?: string | null
          fork_of_creator_id?: string | null
          forked_from_solution_id?: string | null
          has_curator_recommendation?: boolean | null
          id?: string
          is_pwyw?: boolean
          is_verified?: boolean
          last_metadata_recompute_at?: string | null
          last_verified_at?: string | null
          missing_block_count?: number
          missing_stage_count?: number
          model_base_architecture?: string | null
          model_format?: string | null
          model_license?: string | null
          model_parameters?: string | null
          model_run_with?: string[] | null
          models_referenced?: string[]
          monetisation_type?: string
          other_tool_name?: string | null
          outcome?: string | null
          post_type?: string
          prerequisites?: string | null
          price_gbp?: number | null
          published_at?: string | null
          pwyw_avg_paid_gbp?: number | null
          pwyw_enabled?: boolean | null
          pwyw_floor_gbp?: number | null
          pwyw_purchase_count?: number | null
          rating_count?: number
          reading_completion_count?: number
          reblog_count?: number
          results?: Json | null
          slug?: string | null
          stage_count?: number
          stage_grids?: Json | null
          star_rating?: number
          status?: string
          subtitle?: string | null
          tags?: string[]
          title?: string
          tool_subtype?: string | null
          tool_url?: string | null
          tools_referenced?: string[]
          topics?: string[] | null
          use_case?: string | null
          use_cases?: string[] | null
          use_instructions?: string | null
          verification_count?: number
          verified_by_creator_at?: string | null
          view_count?: number
          visibility?: string
          what_to_expect?: string | null
          what_to_expect_blocks?: Json | null
          word_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "content_items_bounty_meta_parent_id_fkey"
            columns: ["bounty_meta_parent_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_items_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_fork_of_content_id_fkey"
            columns: ["fork_of_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_fork_of_creator_id_fkey"
            columns: ["fork_of_creator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_items_fork_of_creator_id_fkey"
            columns: ["fork_of_creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_microtags: {
        Row: {
          content_id: string
          id: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          id?: string
          tag: string
        }
        Update: {
          content_id?: string
          id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_microtags_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_microtags_tag_fkey"
            columns: ["tag"]
            isOneToOne: false
            referencedRelation: "microtag_definitions"
            referencedColumns: ["tag"]
          },
        ]
      }
      content_ratings: {
        Row: {
          content_id: string
          created_at: string
          id: string
          rating: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          id?: string
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          content_id?: string
          created_at?: string
          id?: string
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_ratings_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reports: {
        Row: {
          created_at: string
          id: string
          note: string | null
          reason: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          reason: string
          reporter_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_reports_reporter_profile_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_reports_reporter_profile_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_share_views: {
        Row: {
          id: string
          message_id: string
          viewed_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          message_id: string
          viewed_at?: string
          viewer_id: string
        }
        Update: {
          id?: string
          message_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_share_views_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "dm_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_share_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_share_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_tips: {
        Row: {
          ai_tool_context: string | null
          content_id: string
          created_at: string
          id: string
          is_deleted: boolean
          text: string
          upvote_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_tool_context?: string | null
          content_id: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          text: string
          upvote_count?: number
          user_id: string
        }
        Update: {
          ai_tool_context?: string | null
          content_id?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          text?: string
          upvote_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_tips_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_tips_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_tips_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_verifications: {
        Row: {
          ai_tool_used: string | null
          content_id: string
          id: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          ai_tool_used?: string | null
          content_id: string
          id?: string
          user_id: string
          verified_at?: string
        }
        Update: {
          ai_tool_used?: string | null
          content_id?: string
          id?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_verifications_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_versions: {
        Row: {
          blocks_snapshot: Json | null
          changelog: string
          content_id: string
          created_at: string
          created_by: string
          id: string
          version_number: string
        }
        ComputedFields: never
        Insert: {
          blocks_snapshot?: Json | null
          changelog: string
          content_id: string
          created_at?: string
          created_by: string
          id?: string
          version_number: string
        }
        Update: {
          blocks_snapshot?: Json | null
          changelog?: string
          content_id?: string
          created_at?: string
          created_by?: string
          id?: string
          version_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_versions_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_views: {
        Row: {
          content_id: string
          id: string
          user_id: string | null
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          id?: string
          user_id?: string | null
          viewed_at?: string
        }
        Update: {
          content_id?: string
          id?: string
          user_id?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_views_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_marks: {
        Row: {
          display_order: number
          earned_at: string
          id: string
          mark_key: string
          metadata: NonNullable<Json>
          pinned: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          display_order?: number
          earned_at?: string
          id?: string
          mark_key: string
          metadata?: NonNullable<Json>
          pinned?: boolean
          user_id: string
        }
        Update: {
          display_order?: number
          earned_at?: string
          id?: string
          mark_key?: string
          metadata?: NonNullable<Json>
          pinned?: boolean
          user_id?: string
        }
        Relationships: []
      }
      curator_applications: {
        Row: {
          applied_at: string | null
          id: string
          reason: string
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          id?: string
          reason: string
          status?: string | null
          user_id: string
        }
        Update: {
          applied_at?: string | null
          id?: string
          reason?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "curator_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "curator_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      curator_recommendations: {
        Row: {
          content_id: string
          created_at: string | null
          curator_id: string
          id: string
          is_active: boolean | null
          recommendation_text: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string | null
          curator_id: string
          id?: string
          is_active?: boolean | null
          recommendation_text: string
        }
        Update: {
          content_id?: string
          created_at?: string | null
          curator_id?: string
          id?: string
          is_active?: boolean | null
          recommendation_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "curator_recommendations_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curator_recommendations_curator_id_fkey"
            columns: ["curator_id"]
            isOneToOne: false
            referencedRelation: "curators"
            referencedColumns: ["id"]
          },
        ]
      }
      curators: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          id: string
          is_active: boolean | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          id?: string
          is_active?: boolean | null
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          id?: string
          is_active?: boolean | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "curators_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "curators_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "curators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_entries: {
        Row: {
          created_at: string
          fields: NonNullable<Json>
          id: string
          kind: string
          last_used_at: string
          name: string
          normalised_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fields?: NonNullable<Json>
          id?: string
          kind: string
          last_used_at?: string
          name: string
          normalised_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          fields?: NonNullable<Json>
          id?: string
          kind?: string
          last_used_at?: string
          name?: string
          normalised_name?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_challenges: {
        Row: {
          challenge_key: string
          claimed: boolean
          created_at: string
          description: string | null
          expires_at: string
          id: string
          progress: number
          target: number
          title: string
          user_id: string
          xp_reward: number
        }
        ComputedFields: never
        Insert: {
          challenge_key: string
          claimed?: boolean
          created_at?: string
          description?: string | null
          expires_at?: string
          id?: string
          progress?: number
          target?: number
          title: string
          user_id: string
          xp_reward?: number
        }
        Update: {
          challenge_key?: string
          claimed?: boolean
          created_at?: string
          description?: string | null
          expires_at?: string
          id?: string
          progress?: number
          target?: number
          title?: string
          user_id?: string
          xp_reward?: number
        }
        Relationships: []
      }
      data_exports: {
        Row: {
          last_exported_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_exported_at?: string
          user_id: string
        }
        Update: {
          last_exported_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_exports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "data_exports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_messages: {
        Row: {
          body: string | null
          delivered_at: string | null
          edited_at: string | null
          id: string
          image_url: string | null
          is_liked: boolean | null
          is_unsent: boolean | null
          kind: string
          message_type: string
          read_at: string | null
          reply_to_message_id: string | null
          sender_id: string
          sent_at: string | null
          shared_build_id: string | null
          shared_content_id: string | null
          shared_content_meta: Json | null
          shared_content_type: string | null
          shared_post_id: string | null
          shared_reblog_id: string | null
          text_content: string | null
          thread_id: string
          voice_duration_seconds: number | null
          voice_url: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          delivered_at?: string | null
          edited_at?: string | null
          id?: string
          image_url?: string | null
          is_liked?: boolean | null
          is_unsent?: boolean | null
          kind?: string
          message_type?: string
          read_at?: string | null
          reply_to_message_id?: string | null
          sender_id: string
          sent_at?: string | null
          shared_build_id?: string | null
          shared_content_id?: string | null
          shared_content_meta?: Json | null
          shared_content_type?: string | null
          shared_post_id?: string | null
          shared_reblog_id?: string | null
          text_content?: string | null
          thread_id: string
          voice_duration_seconds?: number | null
          voice_url?: string | null
        }
        Update: {
          body?: string | null
          delivered_at?: string | null
          edited_at?: string | null
          id?: string
          image_url?: string | null
          is_liked?: boolean | null
          is_unsent?: boolean | null
          kind?: string
          message_type?: string
          read_at?: string | null
          reply_to_message_id?: string | null
          sender_id?: string
          sent_at?: string | null
          shared_build_id?: string | null
          shared_content_id?: string | null
          shared_content_meta?: Json | null
          shared_content_type?: string | null
          shared_post_id?: string | null
          shared_reblog_id?: string | null
          text_content?: string | null
          thread_id?: string
          voice_duration_seconds?: number | null
          voice_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dm_messages_reply_to_message_id_fkey"
            columns: ["reply_to_message_id"]
            isOneToOne: false
            referencedRelation: "dm_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "dm_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_shared_build_id_fkey"
            columns: ["shared_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_shared_content_id_fkey"
            columns: ["shared_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_shared_post_id_fkey"
            columns: ["shared_post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_shared_reblog_id_fkey"
            columns: ["shared_reblog_id"]
            isOneToOne: false
            referencedRelation: "reblogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "dm_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_presence: {
        Row: {
          is_online: boolean | null
          last_seen_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_online?: boolean | null
          last_seen_at?: string | null
          user_id: string
        }
        Update: {
          is_online?: boolean | null
          last_seen_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "dm_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_reactions: {
        Row: {
          emoji: string
          id: string
          message_id: string
          reacted_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          emoji: string
          id?: string
          message_id: string
          reacted_at?: string | null
          user_id: string
        }
        Update: {
          emoji?: string
          id?: string
          message_id?: string
          reacted_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "dm_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "dm_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_thread_members: {
        Row: {
          is_admin: boolean
          is_muted: boolean
          is_pinned: boolean
          joined_at: string
          last_read_at: string | null
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_admin?: boolean
          is_muted?: boolean
          is_pinned?: boolean
          joined_at?: string
          last_read_at?: string | null
          thread_id: string
          user_id: string
        }
        Update: {
          is_admin?: boolean
          is_muted?: boolean
          is_pinned?: boolean
          joined_at?: string
          last_read_at?: string | null
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_thread_members_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "dm_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_thread_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "dm_thread_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_threads: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          is_archived: boolean
          is_deleted_a: boolean | null
          is_deleted_b: boolean | null
          is_muted_a: boolean | null
          is_muted_b: boolean | null
          is_pinned_a: boolean | null
          is_pinned_b: boolean | null
          last_message_at: string | null
          last_message_preview: string | null
          last_message_sender_id: string | null
          participant_a: string | null
          participant_b: string | null
          pinned_build_id: string | null
          pinned_content_id: string | null
          pinned_content_type: string | null
          request_status: string | null
          title: string | null
          type: string
          unread_count_a: number | null
          unread_count_b: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_archived?: boolean
          is_deleted_a?: boolean | null
          is_deleted_b?: boolean | null
          is_muted_a?: boolean | null
          is_muted_b?: boolean | null
          is_pinned_a?: boolean | null
          is_pinned_b?: boolean | null
          last_message_at?: string | null
          last_message_preview?: string | null
          last_message_sender_id?: string | null
          participant_a?: string | null
          participant_b?: string | null
          pinned_build_id?: string | null
          pinned_content_id?: string | null
          pinned_content_type?: string | null
          request_status?: string | null
          title?: string | null
          type?: string
          unread_count_a?: number | null
          unread_count_b?: number | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_archived?: boolean
          is_deleted_a?: boolean | null
          is_deleted_b?: boolean | null
          is_muted_a?: boolean | null
          is_muted_b?: boolean | null
          is_pinned_a?: boolean | null
          is_pinned_b?: boolean | null
          last_message_at?: string | null
          last_message_preview?: string | null
          last_message_sender_id?: string | null
          participant_a?: string | null
          participant_b?: string | null
          pinned_build_id?: string | null
          pinned_content_id?: string | null
          pinned_content_type?: string | null
          request_status?: string | null
          title?: string | null
          type?: string
          unread_count_a?: number | null
          unread_count_b?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "dm_threads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "dm_threads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_threads_last_message_sender_id_fkey"
            columns: ["last_message_sender_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "dm_threads_last_message_sender_id_fkey"
            columns: ["last_message_sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_threads_participant_a_fkey"
            columns: ["participant_a"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "dm_threads_participant_a_fkey"
            columns: ["participant_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_threads_participant_b_fkey"
            columns: ["participant_b"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "dm_threads_participant_b_fkey"
            columns: ["participant_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_threads_pinned_build_id_fkey"
            columns: ["pinned_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_threads_pinned_content_id_fkey"
            columns: ["pinned_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      document_comments: {
        Row: {
          anchor_data: NonNullable<Json>
          anchor_type: string
          author_id: string
          body: string
          created_at: string
          document_id: string
          id: string
          parent_comment_id: string | null
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          thread_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anchor_data?: NonNullable<Json>
          anchor_type: string
          author_id: string
          body: string
          created_at?: string
          document_id: string
          id?: string
          parent_comment_id?: string | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          thread_id: string
          updated_at?: string
        }
        Update: {
          anchor_data?: NonNullable<Json>
          anchor_type?: string
          author_id?: string
          body?: string
          created_at?: string
          document_id?: string
          id?: string
          parent_comment_id?: string | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          thread_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "document_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      downloads: {
        Row: {
          content_id: string
          downloaded_at: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          downloaded_at?: string
          id?: string
          user_id?: string | null
        }
        Update: {
          content_id?: string
          downloaded_at?: string
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "downloads_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "downloads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "downloads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      draft_autosave_log: {
        Row: {
          content_id: string
          field_changed: string | null
          id: string
          saved_at: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          field_changed?: string | null
          id?: string
          saved_at?: string
        }
        Update: {
          content_id?: string
          field_changed?: string | null
          id?: string
          saved_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "draft_autosave_log_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      draft_files: {
        Row: {
          build_id: string
          checked_at: string | null
          created_at: string
          id: string
          media_type: string
          name: string
          path: string
          sha256: string
          size: number
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          checked_at?: string | null
          created_at?: string
          id?: string
          media_type: string
          name: string
          path: string
          sha256: string
          size: number
          state?: string
          user_id: string
        }
        Update: {
          build_id?: string
          checked_at?: string | null
          created_at?: string
          id?: string
          media_type?: string
          name?: string
          path?: string
          sha256?: string
          size?: number
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "draft_files_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      edge_rate_limits: {
        Row: {
          bucket: string
          expires_at: string
          hits: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          expires_at: string
          hits?: number
          window_start: string
        }
        Update: {
          bucket?: string
          expires_at?: string
          hits?: number
          window_start?: string
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          enabled: boolean
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      filter_set_members: {
        Row: {
          filter_set_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          filter_set_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          filter_set_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "filter_set_members_filter_set_id_fkey"
            columns: ["filter_set_id"]
            isOneToOne: false
            referencedRelation: "filter_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "filter_set_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "filter_set_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      filter_sets: {
        Row: {
          created_at: string
          id: string
          is_public: boolean
          name: string
          query: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_public?: boolean
          name: string
          query?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_public?: boolean
          name?: string
          query?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "filter_sets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "filter_sets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_notices: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_notices_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follow_notices_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_notices_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follow_notices_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      import_chunks: {
        Row: {
          bytes: number
          chars: number
          created_at: string
          findings: NonNullable<Json>
          import_id: string
          sent_sha256: string
          seq: number
          stored_sha256: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bytes: number
          chars: number
          created_at?: string
          findings?: NonNullable<Json>
          import_id: string
          sent_sha256: string
          seq: number
          stored_sha256: string
          user_id: string
        }
        Update: {
          bytes?: number
          chars?: number
          created_at?: string
          findings?: NonNullable<Json>
          import_id?: string
          sent_sha256?: string
          seq?: number
          stored_sha256?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_chunks_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "import_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      import_sessions: {
        Row: {
          attempts: number
          build_id: string | null
          chunk_count: number
          client: string | null
          content_hash: string | null
          created_at: string
          declared_chars: number | null
          declared_turns: number | null
          detection_reason: string | null
          duplicate_of: string | null
          error: string | null
          expected_chunks: number | null
          expires_at: string
          fingerprint: string | null
          id: string
          lease_token: string | null
          lease_until: string | null
          model: string | null
          proposal: Json | null
          reader_id: string | null
          revision_of: string | null
          sealed_at: string | null
          secret_findings: Json | null
          source_hint: string | null
          source_id: string | null
          source_revision: number | null
          source_session_id: string | null
          status: string
          target_build_id: string | null
          total_bytes: number
          total_chars: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          build_id?: string | null
          chunk_count?: number
          client?: string | null
          content_hash?: string | null
          created_at?: string
          declared_chars?: number | null
          declared_turns?: number | null
          detection_reason?: string | null
          duplicate_of?: string | null
          error?: string | null
          expected_chunks?: number | null
          expires_at?: string
          fingerprint?: string | null
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          model?: string | null
          proposal?: Json | null
          reader_id?: string | null
          revision_of?: string | null
          sealed_at?: string | null
          secret_findings?: Json | null
          source_hint?: string | null
          source_id?: string | null
          source_revision?: number | null
          source_session_id?: string | null
          status?: string
          target_build_id?: string | null
          total_bytes?: number
          total_chars?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          build_id?: string | null
          chunk_count?: number
          client?: string | null
          content_hash?: string | null
          created_at?: string
          declared_chars?: number | null
          declared_turns?: number | null
          detection_reason?: string | null
          duplicate_of?: string | null
          error?: string | null
          expected_chunks?: number | null
          expires_at?: string
          fingerprint?: string | null
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          model?: string | null
          proposal?: Json | null
          reader_id?: string | null
          revision_of?: string | null
          sealed_at?: string | null
          secret_findings?: Json | null
          source_hint?: string | null
          source_id?: string | null
          source_revision?: number | null
          source_session_id?: string | null
          status?: string
          target_build_id?: string | null
          total_bytes?: number
          total_chars?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_sessions_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_sessions_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "import_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_sessions_revision_of_fkey"
            columns: ["revision_of"]
            isOneToOne: false
            referencedRelation: "import_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_sessions_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "import_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_sessions_target_build_id_fkey"
            columns: ["target_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      import_sources: {
        Row: {
          client_id: string | null
          created_at: string
          deleted_at: string | null
          entries: NonNullable<Json>
          id: string
          known_losses: NonNullable<Json>
          project_hints: NonNullable<Json>
          raw_expires_at: string | null
          redacted_path: string | null
          revision: number
          secret_findings: NonNullable<Json>
          source_kind: string | null
          source_session_id: string | null
          title: string | null
          tool: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          deleted_at?: string | null
          entries?: NonNullable<Json>
          id?: string
          known_losses?: NonNullable<Json>
          project_hints?: NonNullable<Json>
          raw_expires_at?: string | null
          redacted_path?: string | null
          revision?: number
          secret_findings?: NonNullable<Json>
          source_kind?: string | null
          source_session_id?: string | null
          title?: string | null
          tool?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          deleted_at?: string | null
          entries?: NonNullable<Json>
          id?: string
          known_losses?: NonNullable<Json>
          project_hints?: NonNullable<Json>
          raw_expires_at?: string | null
          redacted_path?: string | null
          revision?: number
          secret_findings?: NonNullable<Json>
          source_kind?: string | null
          source_session_id?: string | null
          title?: string | null
          tool?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      learning_path_progress: {
        Row: {
          completed_at: string | null
          completed_step_ids: string[]
          id: string
          path_id: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_step_ids?: string[]
          id?: string
          path_id: string
          started_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completed_step_ids?: string[]
          id?: string
          path_id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_path_progress_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "learning_paths"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_path_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "learning_path_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_path_steps: {
        Row: {
          content_id: string
          id: string
          path_id: string
          position: number
          step_label: string | null
          step_note: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          id?: string
          path_id: string
          position: number
          step_label?: string | null
          step_note?: string | null
        }
        Update: {
          content_id?: string
          id?: string
          path_id?: string
          position?: number
          step_label?: string | null
          step_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_path_steps_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_path_steps_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "learning_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_paths: {
        Row: {
          completion_count: number
          created_at: string
          creator_id: string
          description: string
          difficulty_range: string | null
          estimated_time_minutes: number | null
          follower_count: number
          id: string
          is_platform_curated: boolean
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          completion_count?: number
          created_at?: string
          creator_id: string
          description: string
          difficulty_range?: string | null
          estimated_time_minutes?: number | null
          follower_count?: number
          id?: string
          is_platform_curated?: boolean
          status?: string
          title: string
        }
        Update: {
          completion_count?: number
          created_at?: string
          creator_id?: string
          description?: string
          difficulty_range?: string | null
          estimated_time_minutes?: number | null
          follower_count?: number
          id?: string
          is_platform_curated?: boolean
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_paths_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "learning_paths_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          id: number
          privacy_version: string
          source: string
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: never
          privacy_version: string
          source: string
          terms_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: never
          privacy_version?: string
          source?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      library_folders: {
        Row: {
          created_at: string
          emoji: string | null
          id: string
          item_count: number
          name: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji?: string | null
          id?: string
          item_count?: number
          name: string
          position?: number
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string | null
          id?: string
          item_count?: number
          name?: string
          position?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_folders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "library_folders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_bounty_pledges: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          is_anonymous: boolean
          meta_bounty_id: string
          note: string | null
          pledger_id: string
          status: string
          sub_definition_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          is_anonymous?: boolean
          meta_bounty_id: string
          note?: string | null
          pledger_id: string
          status?: string
          sub_definition_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          is_anonymous?: boolean
          meta_bounty_id?: string
          note?: string | null
          pledger_id?: string
          status?: string
          sub_definition_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_bounty_pledges_meta_bounty_id_fkey"
            columns: ["meta_bounty_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_bounty_pledges_sub_def_fkey"
            columns: ["sub_definition_id"]
            isOneToOne: false
            referencedRelation: "meta_bounty_sub_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_bounty_sub_definitions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          meta_bounty_id: string
          position: number
          spawn_threshold_pct: number
          spawned_bounty_id: string | null
          target_amount: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          meta_bounty_id: string
          position?: number
          spawn_threshold_pct?: number
          spawned_bounty_id?: string | null
          target_amount: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          meta_bounty_id?: string
          position?: number
          spawn_threshold_pct?: number
          spawned_bounty_id?: string | null
          target_amount?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_bounty_sub_definitions_meta_bounty_id_fkey"
            columns: ["meta_bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_bounty_sub_definitions_spawned_bounty_id_fkey"
            columns: ["spawned_bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
        ]
      }
      microtag_definitions: {
        Row: {
          description: string | null
          tag: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          tag: string
        }
        Update: {
          description?: string | null
          tag?: string
        }
        Relationships: []
      }
      model_releases: {
        Row: {
          created_at: string
          model_id: string
          released_on: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          model_id: string
          released_on: string
        }
        Update: {
          created_at?: string
          model_id?: string
          released_on?: string
        }
        Relationships: []
      }
      node_types: {
        Row: {
          category: string
          colour: string
          copyable: boolean
          icon: string | null
          is_active: boolean
          key: string
          label: string
          renderer: string
          schema: NonNullable<Json>
          sort: number
        }
        ComputedFields: never
        Insert: {
          category: string
          colour: string
          copyable?: boolean
          icon?: string | null
          is_active?: boolean
          key: string
          label: string
          renderer: string
          schema?: NonNullable<Json>
          sort?: number
        }
        Update: {
          category?: string
          colour?: string
          copyable?: boolean
          icon?: string | null
          is_active?: boolean
          key?: string
          label?: string
          renderer?: string
          schema?: NonNullable<Json>
          sort?: number
        }
        Relationships: []
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string | null
          build_id: string | null
          collection_id: string | null
          content_id: string | null
          created_at: string
          group_count: number
          group_id: string | null
          group_key: string | null
          id: string
          is_read: boolean
          metadata: Json | null
          notification_type: string
          project_id: string | null
          read_at: string | null
          recipient_id: string
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          build_id?: string | null
          collection_id?: string | null
          content_id?: string | null
          created_at?: string
          group_count?: number
          group_id?: string | null
          group_key?: string | null
          id?: string
          is_read?: boolean
          metadata?: Json | null
          notification_type: string
          project_id?: string | null
          read_at?: string | null
          recipient_id: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          build_id?: string | null
          collection_id?: string | null
          content_id?: string | null
          created_at?: string
          group_count?: number
          group_id?: string | null
          group_key?: string | null
          id?: string
          is_read?: boolean
          metadata?: Json | null
          notification_type?: string
          project_id?: string | null
          read_at?: string | null
          recipient_id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ns_p46_migration_map_acceptance_log: {
        Row: {
          id: string
          old_bounty_id: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          old_bounty_id?: string | null
        }
        Update: {
          id?: string
          old_bounty_id?: string | null
        }
        Relationships: []
      }
      ns_p46_migration_map_solutions: {
        Row: {
          id: string
          old_bounty_id: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          old_bounty_id?: string | null
        }
        Update: {
          id?: string
          old_bounty_id?: string | null
        }
        Relationships: []
      }
      ns_p47_migration_map_bounty_author_review: {
        Row: {
          id: string
          old_bounty_id: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          old_bounty_id?: string | null
        }
        Update: {
          id?: string
          old_bounty_id?: string | null
        }
        Relationships: []
      }
      ns_p47_migration_map_bounty_comment_last_read: {
        Row: {
          old_bounty_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          old_bounty_id: string
          user_id: string
        }
        Update: {
          old_bounty_id?: string
          user_id?: string
        }
        Relationships: []
      }
      ns_p47_migration_map_bounty_deadline_extensions: {
        Row: {
          id: string
          old_bounty_id: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          old_bounty_id?: string | null
        }
        Update: {
          id?: string
          old_bounty_id?: string | null
        }
        Relationships: []
      }
      ns_p47_migration_map_bounty_discussion_comments: {
        Row: {
          id: string
          old_bounty_id: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          old_bounty_id?: string | null
        }
        Update: {
          id?: string
          old_bounty_id?: string | null
        }
        Relationships: []
      }
      ns_p48_migration_map_meta_subs: {
        Row: {
          id: string
          old_meta_bounty_id: string | null
          old_spawned_bounty_id: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          old_meta_bounty_id?: string | null
          old_spawned_bounty_id?: string | null
        }
        Update: {
          id?: string
          old_meta_bounty_id?: string | null
          old_spawned_bounty_id?: string | null
        }
        Relationships: []
      }
      openbuild_posts: {
        Row: {
          about_build_id: string | null
          about_node_id: string | null
          answer_note: string | null
          answer_reply_ids: string[] | null
          answered_at: string | null
          author_id: string | null
          body: string
          client_id: string | null
          closes_at: string | null
          created_at: string
          deleted_at: string | null
          group_id: string | null
          hidden_by: string | null
          hidden_reason: string | null
          id: string
          is_repost: boolean
          kind: string | null
          like_count: number
          parent_id: string | null
          pinned_at: string | null
          pinned_by: string | null
          removed_at: string | null
          reply_count: number
          reward_gbp: number | null
          root_id: string
          site_hidden_at: string | null
          site_hidden_by: string | null
          still_open: boolean
          tags: string[]
          thread_position: number | null
          title: string | null
          updated_at: string
          repost_words_withheld: string | null
        }
        ComputedFields: "repost_words_withheld"
        Insert: {
          about_build_id?: string | null
          about_node_id?: string | null
          answer_note?: string | null
          answer_reply_ids?: string[] | null
          answered_at?: string | null
          author_id?: string | null
          body?: string
          client_id?: string | null
          closes_at?: string | null
          created_at?: string
          deleted_at?: string | null
          group_id?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_repost?: boolean
          kind?: string | null
          like_count?: number
          parent_id?: string | null
          pinned_at?: string | null
          pinned_by?: string | null
          removed_at?: string | null
          reply_count?: number
          reward_gbp?: number | null
          root_id: string
          site_hidden_at?: string | null
          site_hidden_by?: string | null
          still_open?: boolean
          tags?: string[]
          thread_position?: number | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          about_build_id?: string | null
          about_node_id?: string | null
          answer_note?: string | null
          answer_reply_ids?: string[] | null
          answered_at?: string | null
          author_id?: string | null
          body?: string
          client_id?: string | null
          closes_at?: string | null
          created_at?: string
          deleted_at?: string | null
          group_id?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_repost?: boolean
          kind?: string | null
          like_count?: number
          parent_id?: string | null
          pinned_at?: string | null
          pinned_by?: string | null
          removed_at?: string | null
          reply_count?: number
          reward_gbp?: number | null
          root_id?: string
          site_hidden_at?: string | null
          site_hidden_by?: string | null
          still_open?: boolean
          tags?: string[]
          thread_position?: number | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "openbuild_posts_about_build_id_fkey"
            columns: ["about_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "openbuild_posts_about_node_id_fkey"
            columns: ["about_node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "openbuild_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "openbuild_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "openbuild_posts_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "openbuild_posts_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "openbuild_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "openbuild_posts_pinned_by_fkey"
            columns: ["pinned_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "openbuild_posts_pinned_by_fkey"
            columns: ["pinned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "openbuild_posts_root_id_fkey"
            columns: ["root_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "openbuild_posts_site_hidden_by_fkey"
            columns: ["site_hidden_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "openbuild_posts_site_hidden_by_fkey"
            columns: ["site_hidden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      perks: {
        Row: {
          description: string
          effect_key: string
          icon_name: string
          is_active: boolean
          name: string
          slug: string
          tier: number
          track: string
        }
        ComputedFields: never
        Insert: {
          description: string
          effect_key: string
          icon_name?: string
          is_active?: boolean
          name: string
          slug: string
          tier: number
          track: string
        }
        Update: {
          description?: string
          effect_key?: string
          icon_name?: string
          is_active?: boolean
          name?: string
          slug?: string
          tier?: number
          track?: string
        }
        Relationships: []
      }
      post_answer_history: {
        Row: {
          answered: boolean
          by_id: string | null
          created_at: string
          id: string
          note: string | null
          post_id: string
          reply_ids: string[]
        }
        ComputedFields: never
        Insert: {
          answered: boolean
          by_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          post_id: string
          reply_ids?: string[]
        }
        Update: {
          answered?: boolean
          by_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          post_id?: string
          reply_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "post_answer_history_by_id_fkey"
            columns: ["by_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_answer_history_by_id_fkey"
            columns: ["by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_answer_history_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_attachments: {
        Row: {
          build_id: string | null
          hidden_at: string | null
          hidden_by: string | null
          hidden_reason: string | null
          kind: string
          media_kind: string | null
          media_path: string | null
          node_id: string | null
          part_key: string | null
          position: number
          post_id: string
          ref_post_id: string | null
          removed: string | null
          review_asked_at: string | null
          role: string | null
          seen_steps: number | null
          session_key: string | null
          site_hidden: boolean | null
          snapshot: Json | null
          used_at: string | null
          used_by: string | null
          work_key: string | null
        }
        ComputedFields: never
        Insert: {
          build_id?: string | null
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          kind: string
          media_kind?: string | null
          media_path?: string | null
          node_id?: string | null
          part_key?: string | null
          position: number
          post_id: string
          ref_post_id?: string | null
          removed?: string | null
          review_asked_at?: string | null
          role?: string | null
          seen_steps?: number | null
          session_key?: string | null
          site_hidden?: boolean | null
          snapshot?: Json | null
          used_at?: string | null
          used_by?: string | null
          work_key?: never
        }
        Update: {
          build_id?: string | null
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          kind?: string
          media_kind?: string | null
          media_path?: string | null
          node_id?: string | null
          part_key?: string | null
          position?: number
          post_id?: string
          ref_post_id?: string | null
          removed?: string | null
          review_asked_at?: string | null
          role?: string | null
          seen_steps?: number | null
          session_key?: string | null
          site_hidden?: boolean | null
          snapshot?: Json | null
          used_at?: string | null
          used_by?: string | null
          work_key?: never
        }
        Relationships: [
          {
            foreignKeyName: "post_attachments_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_attachments_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_attachments_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_attachments_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_attachments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_attachments_ref_post_id_fkey"
            columns: ["ref_post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_attachments_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_attachments_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_disclosures: {
        Row: {
          created_at: string
          label: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          label: string
          post_id: string
        }
        Update: {
          created_at?: string
          label?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_disclosures_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_follows: {
        Row: {
          created_at: string
          last_read_at: string | null
          level: string
          post_id: string
          reason: string
          suggestions: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_read_at?: string | null
          level?: string
          post_id: string
          reason?: string
          suggestions?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          last_read_at?: string | null
          level?: string
          post_id?: string
          reason?: string
          suggestions?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_follows_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_lineage: {
        Row: {
          created_at: string
          parent_post_id: string
          post_id: string
          root_post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          parent_post_id: string
          post_id: string
          root_post_id: string
        }
        Update: {
          created_at?: string
          parent_post_id?: string
          post_id?: string
          root_post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_lineage_parent_post_id_fkey"
            columns: ["parent_post_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_lineage_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_lineage_root_post_id_fkey"
            columns: ["root_post_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      post_mentions: {
        Row: {
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          user_id: string
        }
        Update: {
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_mentions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_mentions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_mentions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_moves: {
        Row: {
          from_space_id: string
          id: string
          moved_at: string
          moved_by: string | null
          post_id: string
          reason: string
          to_space_id: string
        }
        ComputedFields: never
        Insert: {
          from_space_id: string
          id?: string
          moved_at?: string
          moved_by?: string | null
          post_id: string
          reason: string
          to_space_id: string
        }
        Update: {
          from_space_id?: string
          id?: string
          moved_at?: string
          moved_by?: string | null
          post_id?: string
          reason?: string
          to_space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_moves_from_space_id_fkey"
            columns: ["from_space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_moves_moved_by_fkey"
            columns: ["moved_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_moves_moved_by_fkey"
            columns: ["moved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_moves_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_moves_to_space_id_fkey"
            columns: ["to_space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      post_proposals: {
        Row: {
          attachment_ids: string[]
          body: string
          client_id: string | null
          content_origin: string
          created_at: string
          expires_at: string
          fields: NonNullable<Json>
          id: string
          idempotency_key: string | null
          kind: string
          piece_refs: NonNullable<Json>
          posted_at: string | null
          posted_label: string | null
          posted_post_id: string | null
          posted_revision: number | null
          prepared_by: string | null
          reply_to_id: string | null
          revision: number
          space_id: string | null
          status: string
          thread_id: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_ids?: string[]
          body: string
          client_id?: string | null
          content_origin: string
          created_at?: string
          expires_at?: string
          fields?: NonNullable<Json>
          id?: string
          idempotency_key?: string | null
          kind: string
          piece_refs?: NonNullable<Json>
          posted_at?: string | null
          posted_label?: string | null
          posted_post_id?: string | null
          posted_revision?: number | null
          prepared_by?: string | null
          reply_to_id?: string | null
          revision?: number
          space_id?: string | null
          status?: string
          thread_id?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attachment_ids?: string[]
          body?: string
          client_id?: string | null
          content_origin?: string
          created_at?: string
          expires_at?: string
          fields?: NonNullable<Json>
          id?: string
          idempotency_key?: string | null
          kind?: string
          piece_refs?: NonNullable<Json>
          posted_at?: string | null
          posted_label?: string | null
          posted_post_id?: string | null
          posted_revision?: number | null
          prepared_by?: string | null
          reply_to_id?: string | null
          revision?: number
          space_id?: string | null
          status?: string
          thread_id?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_proposals_posted_post_id_fkey"
            columns: ["posted_post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_proposals_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_proposals_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_proposals_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reactions: {
        Row: {
          created_at: string
          kind: string
          post_id: string
          user_id: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind: string
          post_id: string
          user_id: string
          value?: number | null
        }
        Update: {
          created_at?: string
          kind?: string
          post_id?: string
          user_id?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_spaces: {
        Row: {
          created_at: string
          post_id: string
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          space_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_spaces_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_spaces_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      post_view_log: {
        Row: {
          id: string
          is_bot_or_crawler: boolean
          post_id: string
          referrer: string | null
          user_agent: string | null
          viewed_at: string
          viewer_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_bot_or_crawler?: boolean
          post_id: string
          referrer?: string | null
          user_agent?: string | null
          viewed_at?: string
          viewer_id?: string | null
        }
        Update: {
          id?: string
          is_bot_or_crawler?: boolean
          post_id?: string
          referrer?: string | null
          user_agent?: string | null
          viewed_at?: string
          viewer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "post_view_log_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      primitive_comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          reaction: string
          reactor_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          reaction: string
          reactor_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          reaction?: string
          reactor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "primitive_comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "primitive_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      primitive_comments: {
        Row: {
          anchor_id: string
          anchor_type: string
          author_id: string
          body: NonNullable<Json>
          body_text: string
          created_at: string
          deleted_at: string | null
          id: string
          is_edited: boolean
          parent_comment_id: string | null
          reply_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anchor_id: string
          anchor_type: string
          author_id: string
          body?: NonNullable<Json>
          body_text?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_edited?: boolean
          parent_comment_id?: string | null
          reply_count?: number
          updated_at?: string
        }
        Update: {
          anchor_id?: string
          anchor_type?: string
          author_id?: string
          body?: NonNullable<Json>
          body_text?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_edited?: boolean
          parent_comment_id?: string | null
          reply_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "primitive_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "primitive_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_pins: {
        Row: {
          created_at: string
          item_id: string
          item_kind: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          item_id: string
          item_kind: string
          position: number
          user_id: string
        }
        Update: {
          created_at?: string
          item_id?: string
          item_kind?: string
          position?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_pins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "profile_pins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          about: string | null
          account_type: string
          avatar_alt: string | null
          avatar_crop: Json | null
          avatar_url: string | null
          banner_alt: string | null
          banner_crop: Json | null
          banner_url: string | null
          bio: string | null
          bounty_lifetime_acceptances: number
          bounty_lifetime_submissions: number
          bounty_lifetime_votes_received: number
          bounty_solutions_accepted: number
          bounty_solutions_submitted: number
          bounty_solver_acceptance_rate: number | null
          bounty_total_reward_earned: number
          colour_swatches: NonNullable<Json>
          created_at: string
          curator_application_status: string | null
          derived_bio: string | null
          display_name: string | null
          follower_count: number
          following_count: number
          id: string
          is_admin: boolean
          is_creator: boolean
          is_curator: boolean | null
          is_private: boolean
          is_trusted_solver: boolean
          is_verified: boolean
          joined_at: string
          last_derived_at: string | null
          level: string
          links: string[]
          location: string | null
          notification_preferences: NonNullable<Json>
          profile_settings: NonNullable<Json>
          stripe_account_id: string | null
          subscription_price_id: string | null
          twitter_handle: string | null
          user_ai_tools: string[]
          user_interests: string[]
          username: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          account_type?: string
          avatar_alt?: string | null
          avatar_crop?: Json | null
          avatar_url?: string | null
          banner_alt?: string | null
          banner_crop?: Json | null
          banner_url?: string | null
          bio?: string | null
          bounty_lifetime_acceptances?: number
          bounty_lifetime_submissions?: number
          bounty_lifetime_votes_received?: number
          bounty_solutions_accepted?: number
          bounty_solutions_submitted?: number
          bounty_solver_acceptance_rate?: number | null
          bounty_total_reward_earned?: number
          colour_swatches?: NonNullable<Json>
          created_at?: string
          curator_application_status?: string | null
          derived_bio?: string | null
          display_name?: string | null
          follower_count?: number
          following_count?: number
          id: string
          is_admin?: boolean
          is_creator?: boolean
          is_curator?: boolean | null
          is_private?: boolean
          is_trusted_solver?: boolean
          is_verified?: boolean
          joined_at?: string
          last_derived_at?: string | null
          level?: string
          links?: string[]
          location?: string | null
          notification_preferences?: NonNullable<Json>
          profile_settings?: NonNullable<Json>
          stripe_account_id?: string | null
          subscription_price_id?: string | null
          twitter_handle?: string | null
          user_ai_tools?: string[]
          user_interests?: string[]
          username?: string | null
          website_url?: string | null
        }
        Update: {
          about?: string | null
          account_type?: string
          avatar_alt?: string | null
          avatar_crop?: Json | null
          avatar_url?: string | null
          banner_alt?: string | null
          banner_crop?: Json | null
          banner_url?: string | null
          bio?: string | null
          bounty_lifetime_acceptances?: number
          bounty_lifetime_submissions?: number
          bounty_lifetime_votes_received?: number
          bounty_solutions_accepted?: number
          bounty_solutions_submitted?: number
          bounty_solver_acceptance_rate?: number | null
          bounty_total_reward_earned?: number
          colour_swatches?: NonNullable<Json>
          created_at?: string
          curator_application_status?: string | null
          derived_bio?: string | null
          display_name?: string | null
          follower_count?: number
          following_count?: number
          id?: string
          is_admin?: boolean
          is_creator?: boolean
          is_curator?: boolean | null
          is_private?: boolean
          is_trusted_solver?: boolean
          is_verified?: boolean
          joined_at?: string
          last_derived_at?: string | null
          level?: string
          links?: string[]
          location?: string | null
          notification_preferences?: NonNullable<Json>
          profile_settings?: NonNullable<Json>
          stripe_account_id?: string | null
          subscription_price_id?: string | null
          twitter_handle?: string | null
          user_ai_tools?: string[]
          user_interests?: string[]
          username?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      project_components: {
        Row: {
          component_label: string | null
          component_note: string | null
          component_type: string
          id: string
          inline_content_id: string | null
          linked_content_id: string | null
          position: number
          project_id: string
          show_on_browse: boolean
        }
        ComputedFields: never
        Insert: {
          component_label?: string | null
          component_note?: string | null
          component_type: string
          id?: string
          inline_content_id?: string | null
          linked_content_id?: string | null
          position: number
          project_id: string
          show_on_browse?: boolean
        }
        Update: {
          component_label?: string | null
          component_note?: string | null
          component_type?: string
          id?: string
          inline_content_id?: string | null
          linked_content_id?: string | null
          position?: number
          project_id?: string
          show_on_browse?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "project_components_inline_content_id_fkey"
            columns: ["inline_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_components_linked_content_id_fkey"
            columns: ["linked_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_components_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_package_purchases: {
        Row: {
          amount_gbp: number | null
          id: string
          project_id: string
          purchased_at: string
          stripe_payment_intent_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_gbp?: number | null
          id?: string
          project_id: string
          purchased_at?: string
          stripe_payment_intent_id?: string | null
          user_id: string
        }
        Update: {
          amount_gbp?: number | null
          id?: string
          project_id?: string
          purchased_at?: string
          stripe_payment_intent_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_package_purchases_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_package_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "project_package_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          approved_at: string | null
          cover_image_url: string | null
          created_at: string
          creator_id: string
          description: string
          id: string
          package_price_enabled: boolean
          package_price_gbp: number | null
          package_stripe_price_id: string | null
          status: string
          title: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          cover_image_url?: string | null
          created_at?: string
          creator_id: string
          description: string
          id?: string
          package_price_enabled?: boolean
          package_price_gbp?: number | null
          package_stripe_price_id?: string | null
          status?: string
          title: string
          view_count?: number
        }
        Update: {
          approved_at?: string | null
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          description?: string
          id?: string
          package_price_enabled?: boolean
          package_price_gbp?: number | null
          package_stripe_price_id?: string | null
          status?: string
          title?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "projects_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "projects_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_progress: {
        Row: {
          completed_at: string | null
          first_read_at: string
          last_progress_pct: number
          last_read_at: string
          post_id: string
          reader_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          first_read_at?: string
          last_progress_pct?: number
          last_read_at?: string
          post_id: string
          reader_id: string
        }
        Update: {
          completed_at?: string | null
          first_read_at?: string
          last_progress_pct?: number
          last_read_at?: string
          post_id?: string
          reader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_progress_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      reblog_bookmarks: {
        Row: {
          bookmarker_id: string
          created_at: string
          reblog_id: string
        }
        ComputedFields: never
        Insert: {
          bookmarker_id: string
          created_at?: string
          reblog_id: string
        }
        Update: {
          bookmarker_id?: string
          created_at?: string
          reblog_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reblog_bookmarks_reblog_id_fkey"
            columns: ["reblog_id"]
            isOneToOne: false
            referencedRelation: "reblogs"
            referencedColumns: ["id"]
          },
        ]
      }
      reblog_likes: {
        Row: {
          created_at: string
          liker_id: string
          reblog_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          liker_id: string
          reblog_id: string
        }
        Update: {
          created_at?: string
          liker_id?: string
          reblog_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reblog_likes_reblog_id_fkey"
            columns: ["reblog_id"]
            isOneToOne: false
            referencedRelation: "reblogs"
            referencedColumns: ["id"]
          },
        ]
      }
      reblog_reports: {
        Row: {
          created_at: string
          id: string
          reason: string | null
          reblog_id: string
          reporter_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason?: string | null
          reblog_id: string
          reporter_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string | null
          reblog_id?: string
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reblog_reports_reblog_id_fkey"
            columns: ["reblog_id"]
            isOneToOne: false
            referencedRelation: "reblogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reblog_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "reblog_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reblogs: {
        Row: {
          bookmark_count: number
          comment_count: number
          created_at: string
          deleted_at: string | null
          excerpt_source_block_id: string | null
          excerpt_source_block_type_label: string | null
          excerpt_text: string | null
          excerpt_text_hash: string | null
          hidden_at: string | null
          id: string
          is_self_reblog: boolean
          like_count: number
          media_kind: string
          media_thumbnail_url: string | null
          media_url: string | null
          original_post_id: string
          parent_reblog_id: string | null
          reblog_count: number
          reblogger_id: string
          report_count: number
          root_original_post_id: string
          slug: string
          text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bookmark_count?: number
          comment_count?: number
          created_at?: string
          deleted_at?: string | null
          excerpt_source_block_id?: string | null
          excerpt_source_block_type_label?: string | null
          excerpt_text?: string | null
          excerpt_text_hash?: string | null
          hidden_at?: string | null
          id?: string
          is_self_reblog?: boolean
          like_count?: number
          media_kind?: string
          media_thumbnail_url?: string | null
          media_url?: string | null
          original_post_id: string
          parent_reblog_id?: string | null
          reblog_count?: number
          reblogger_id: string
          report_count?: number
          root_original_post_id: string
          slug: string
          text?: string | null
          updated_at?: string
        }
        Update: {
          bookmark_count?: number
          comment_count?: number
          created_at?: string
          deleted_at?: string | null
          excerpt_source_block_id?: string | null
          excerpt_source_block_type_label?: string | null
          excerpt_text?: string | null
          excerpt_text_hash?: string | null
          hidden_at?: string | null
          id?: string
          is_self_reblog?: boolean
          like_count?: number
          media_kind?: string
          media_thumbnail_url?: string | null
          media_url?: string | null
          original_post_id?: string
          parent_reblog_id?: string | null
          reblog_count?: number
          reblogger_id?: string
          report_count?: number
          root_original_post_id?: string
          slug?: string
          text?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reblogs_excerpt_source_block_id_fkey"
            columns: ["excerpt_source_block_id"]
            isOneToOne: false
            referencedRelation: "content_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reblogs_original_post_id_fkey"
            columns: ["original_post_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reblogs_parent_reblog_id_fkey"
            columns: ["parent_reblog_id"]
            isOneToOne: false
            referencedRelation: "reblogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reblogs_root_original_post_id_fkey"
            columns: ["root_original_post_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      removed_steps: {
        Row: {
          build_id: string
          nearest_id: string | null
          node_id: string
          removed_at: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          nearest_id?: string | null
          node_id: string
          removed_at?: string
        }
        Update: {
          build_id?: string
          nearest_id?: string | null
          node_id?: string
          removed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "removed_steps_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      reposts: {
        Row: {
          build_id: string | null
          created_at: string
          first_at: string
          id: string
          node_id: string | null
          post_id: string | null
          session_key: string | null
          target_key: string
          target_kind: string
          undone_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build_id?: string | null
          created_at?: string
          first_at?: string
          id?: string
          node_id?: string | null
          post_id?: string | null
          session_key?: string | null
          target_key?: never
          target_kind: string
          undone_at?: string | null
          user_id: string
        }
        Update: {
          build_id?: string | null
          created_at?: string
          first_at?: string
          id?: string
          node_id?: string | null
          post_id?: string | null
          session_key?: string | null
          target_key?: never
          target_kind?: string
          undone_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reposts_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reposts_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reposts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reposts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "reposts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_splits: {
        Row: {
          content_id: string | null
          created_at: string | null
          id: string
          is_contested: boolean
          percentage: number
          project_id: string | null
          recipient_id: string
          set_by: string
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          created_at?: string | null
          id?: string
          is_contested?: boolean
          percentage: number
          project_id?: string | null
          recipient_id: string
          set_by: string
        }
        Update: {
          content_id?: string | null
          created_at?: string | null
          id?: string
          is_contested?: boolean
          percentage?: number
          project_id?: string | null
          recipient_id?: string
          set_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "revenue_splits_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_splits_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_splits_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "revenue_splits_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_splits_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "revenue_splits_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_items: {
        Row: {
          build_id: string | null
          created_at: string
          id: string
          kind: string
          last_used_at: string
          note: string | null
          notify: boolean
          ref: string | null
          snapshot: NonNullable<Json>
          source_version: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build_id?: string | null
          created_at?: string
          id?: string
          kind: string
          last_used_at?: string
          note?: string | null
          notify?: boolean
          ref?: string | null
          snapshot?: NonNullable<Json>
          source_version?: string | null
          user_id: string
        }
        Update: {
          build_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          last_used_at?: string
          note?: string | null
          notify?: boolean
          ref?: string | null
          snapshot?: NonNullable<Json>
          source_version?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_items_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "saved_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_enquiries: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          message: string | null
          requester_email: string
          requester_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          message?: string | null
          requester_email: string
          requester_name: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          message?: string | null
          requester_email?: string
          requester_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_enquiries_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "service_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      service_listings: {
        Row: {
          created_at: string
          creator_id: string
          description: string | null
          id: string
          is_active: boolean
          price_gbp: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          description?: string | null
          id?: string
          is_active?: boolean
          price_gbp?: number | null
          title: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          description?: string | null
          id?: string
          is_active?: boolean
          price_gbp?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_listings_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "service_listings_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      site_challenges: {
        Row: {
          created_at: string
          goal: number
          slug: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goal: number
          slug: string
          title: string
        }
        Update: {
          created_at?: string
          goal?: number
          slug?: string
          title?: string
        }
        Relationships: []
      }
      site_hidden_steps: {
        Row: {
          hidden_at: string
          hidden_by: string | null
          node_id: string
        }
        ComputedFields: never
        Insert: {
          hidden_at?: string
          hidden_by?: string | null
          node_id: string
        }
        Update: {
          hidden_at?: string
          hidden_by?: string | null
          node_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_hidden_steps_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "site_hidden_steps_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_hidden_steps_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: true
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      solution_acceptance_log: {
        Row: {
          accepted_at: string
          bounty_author_id: string
          bounty_id: string
          id: string
          slot_id: string
          slot_kind: string
          solution_id: string
          solver_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          bounty_author_id: string
          bounty_id: string
          id?: string
          slot_id: string
          slot_kind: string
          solution_id: string
          solver_id: string
        }
        Update: {
          accepted_at?: string
          bounty_author_id?: string
          bounty_id?: string
          id?: string
          slot_id?: string
          slot_kind?: string
          solution_id?: string
          solver_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solution_acceptance_log_bounty_id_fkey"
            columns: ["bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solution_acceptance_log_solution_id_fkey"
            columns: ["solution_id"]
            isOneToOne: false
            referencedRelation: "solutions"
            referencedColumns: ["id"]
          },
        ]
      }
      solution_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          parent_comment_id: string | null
          solution_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          solution_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          solution_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "solution_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "solution_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solution_comments_solution_id_fkey"
            columns: ["solution_id"]
            isOneToOne: false
            referencedRelation: "solutions"
            referencedColumns: ["id"]
          },
        ]
      }
      solution_votes: {
        Row: {
          created_at: string
          id: string
          solution_id: string
          vote_kind: string
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          solution_id: string
          vote_kind: string
          voter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          solution_id?: string
          vote_kind?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solution_votes_solution_id_fkey"
            columns: ["solution_id"]
            isOneToOne: false
            referencedRelation: "solutions"
            referencedColumns: ["id"]
          },
        ]
      }
      solutions: {
        Row: {
          accepted_at: string | null
          bounty_id: string
          content_payload: NonNullable<Json>
          created_at: string
          i_would_implement_count: number
          id: string
          slot_id: string
          slot_kind: string
          solution_build_id: string | null
          solver_id: string
          solver_note: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          vote_count: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          bounty_id: string
          content_payload?: NonNullable<Json>
          created_at?: string
          i_would_implement_count?: number
          id?: string
          slot_id: string
          slot_kind: string
          solution_build_id?: string | null
          solver_id: string
          solver_note?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          vote_count?: number
        }
        Update: {
          accepted_at?: string | null
          bounty_id?: string
          content_payload?: NonNullable<Json>
          created_at?: string
          i_would_implement_count?: number
          id?: string
          slot_id?: string
          slot_kind?: string
          solution_build_id?: string | null
          solver_id?: string
          solver_note?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          vote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "solutions_bounty_id_fkey"
            columns: ["bounty_id"]
            isOneToOne: false
            referencedRelation: "bounties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solutions_solution_build_id_fkey"
            columns: ["solution_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
        ]
      }
      solver_leaderboard_cache: {
        Row: {
          acceptance_count: number
          bounty_id: string
          computed_at: string
          id: string
          rank: number
          submission_count: number
          user_id: string
          vote_total: number
        }
        ComputedFields: never
        Insert: {
          acceptance_count?: number
          bounty_id: string
          computed_at?: string
          id?: string
          rank: number
          submission_count?: number
          user_id: string
          vote_total?: number
        }
        Update: {
          acceptance_count?: number
          bounty_id?: string
          computed_at?: string
          id?: string
          rank?: number
          submission_count?: number
          user_id?: string
          vote_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "solver_leaderboard_cache_bounty_id_fkey"
            columns: ["bounty_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      source_group_members: {
        Row: {
          created_at: string
          group_id: string
          source_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          source_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          source_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "source_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_group_members_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "import_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      source_groups: {
        Row: {
          client_id: string | null
          created_at: string
          dismissed_at: string | null
          id: string
          name: string
          origin: string
          reasons: NonNullable<Json>
          signature: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          dismissed_at?: string | null
          id?: string
          name: string
          origin?: string
          reasons?: NonNullable<Json>
          signature?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          dismissed_at?: string | null
          id?: string
          name?: string
          origin?: string
          reasons?: NonNullable<Json>
          signature?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      source_reads: {
        Row: {
          at: string
          client_id: string
          group_id: string | null
          id: string
          kind: string
          source_ids: string[]
          tool: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          client_id: string
          group_id?: string | null
          id?: string
          kind: string
          source_ids?: string[]
          tool?: string | null
          user_id: string
        }
        Update: {
          at?: string
          client_id?: string
          group_id?: string | null
          id?: string
          kind?: string
          source_ids?: string[]
          tool?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_reads_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "source_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      space_handovers: {
        Row: {
          from_user: string | null
          handed_at: string
          id: string
          space_id: string
          to_user: string
        }
        ComputedFields: never
        Insert: {
          from_user?: string | null
          handed_at?: string
          id?: string
          space_id: string
          to_user: string
        }
        Update: {
          from_user?: string | null
          handed_at?: string
          id?: string
          space_id?: string
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_handovers_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "space_handovers_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_handovers_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_handovers_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "space_handovers_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      space_members: {
        Row: {
          created_at: string
          invited: boolean
          role: string
          space_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invited?: boolean
          role?: string
          space_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          invited?: boolean
          role?: string
          space_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_members_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "space_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      space_proposals: {
        Row: {
          closest_space_ids: string[]
          created_at: string
          decided_at: string | null
          decline_reason: string | null
          example_posts: string[]
          id: string
          name: string
          proposer_id: string
          purpose: string
          runner_ids: string[]
          space_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          closest_space_ids?: string[]
          created_at?: string
          decided_at?: string | null
          decline_reason?: string | null
          example_posts: string[]
          id?: string
          name: string
          proposer_id: string
          purpose: string
          runner_ids?: string[]
          space_id?: string | null
          status?: string
        }
        Update: {
          closest_space_ids?: string[]
          created_at?: string
          decided_at?: string | null
          decline_reason?: string | null
          example_posts?: string[]
          id?: string
          name?: string
          proposer_id?: string
          purpose?: string
          runner_ids?: string[]
          space_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_proposals_proposer_id_fkey"
            columns: ["proposer_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "space_proposals_proposer_id_fkey"
            columns: ["proposer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_proposals_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      spaces: {
        Row: {
          created_at: string
          creator_id: string
          default_view: string
          description: string
          id: string
          name: string
          not_for: string
          post_order: string
          purpose_examples: string[]
          reactions: string[]
          rewards_allowed: boolean
          rules: string
          slug: string
          space_info: NonNullable<Json>
          who_can_post: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          default_view?: string
          description?: string
          id?: string
          name: string
          not_for?: string
          post_order?: string
          purpose_examples?: string[]
          reactions?: string[]
          rewards_allowed?: boolean
          rules?: string
          slug: string
          space_info?: NonNullable<Json>
          who_can_post?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          default_view?: string
          description?: string
          id?: string
          name?: string
          not_for?: string
          post_order?: string
          purpose_examples?: string[]
          reactions?: string[]
          rewards_allowed?: boolean
          rules?: string
          slug?: string
          space_info?: NonNullable<Json>
          who_can_post?: string
        }
        Relationships: [
          {
            foreignKeyName: "spaces_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "spaces_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      step_copies: {
        Row: {
          made_at: string
          node_id: string
          snapshot: NonNullable<Json>
          stamp: string
        }
        ComputedFields: never
        Insert: {
          made_at?: string
          node_id: string
          snapshot: NonNullable<Json>
          stamp: string
        }
        Update: {
          made_at?: string
          node_id?: string
          snapshot?: NonNullable<Json>
          stamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "step_copies_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: true
            referencedRelation: "build_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      streak_days: {
        Row: {
          date: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          date: string
          kind?: string
          user_id: string
        }
        Update: {
          date?: string
          kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "streak_days_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "streak_days_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          creator_id: string
          id: string
          status: string
          stripe_subscription_id: string | null
          subscriber_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          id?: string
          status?: string
          stripe_subscription_id?: string | null
          subscriber_id: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          id?: string
          status?: string
          stripe_subscription_id?: string | null
          subscriber_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_subscriber_id_fkey"
            columns: ["subscriber_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "subscriptions_subscriber_id_fkey"
            columns: ["subscriber_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      thread_reads: {
        Row: {
          read_at: string
          thread_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          read_at?: string
          thread_key: string
          user_id: string
        }
        Update: {
          read_at?: string
          thread_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thread_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "thread_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tip_upvotes: {
        Row: {
          created_at: string
          id: string
          tip_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tip_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          tip_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tip_upvotes_tip_id_fkey"
            columns: ["tip_id"]
            isOneToOne: false
            referencedRelation: "content_tips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tip_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "tip_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_compatibility: {
        Row: {
          content_id: string
          id: string
          notes: string | null
          status: string
          tool_name: string
          tool_version: string | null
          verified_at: string
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          id?: string
          notes?: string | null
          status?: string
          tool_name: string
          tool_version?: string | null
          verified_at?: string
          verified_by?: string | null
        }
        Update: {
          content_id?: string
          id?: string
          notes?: string | null
          status?: string
          tool_name?: string
          tool_version?: string | null
          verified_at?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tool_compatibility_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_compatibility_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "tool_compatibility_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_follows: {
        Row: {
          created_at: string
          slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          slug?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "topic_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_reads: {
        Row: {
          root_id: string
          seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          root_id: string
          seen_at?: string
          user_id: string
        }
        Update: {
          root_id?: string
          seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_reads_root_id_fkey"
            columns: ["root_id"]
            isOneToOne: false
            referencedRelation: "openbuild_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "topic_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_key: string
          created_at: string
          description: string | null
          earned_at: string
          id: string
          metadata: NonNullable<Json>
          revealed_at: string | null
          state: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_key: string
          created_at?: string
          description?: string | null
          earned_at?: string
          id?: string
          metadata?: NonNullable<Json>
          revealed_at?: string | null
          state?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          badge_key?: string
          created_at?: string
          description?: string | null
          earned_at?: string
          id?: string
          metadata?: NonNullable<Json>
          revealed_at?: string | null
          state?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_interactions: {
        Row: {
          content_id: string
          created_at: string
          id: string
          interaction_meta: Json | null
          interaction_type: string
          project_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          id?: string
          interaction_meta?: Json | null
          interaction_type: string
          project_id?: string | null
          user_id: string
        }
        Update: {
          content_id?: string
          created_at?: string
          id?: string
          interaction_meta?: Json | null
          interaction_type?: string
          project_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_interactions_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_interactions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_interactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_interactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_library: {
        Row: {
          added_at: string | null
          content_id: string
          folder_id: string | null
          has_update: boolean | null
          id: string
          last_seen_version: string | null
          project_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string | null
          content_id: string
          folder_id?: string | null
          has_update?: boolean | null
          id?: string
          last_seen_version?: string | null
          project_id?: string | null
          user_id: string
        }
        Update: {
          added_at?: string | null
          content_id?: string
          folder_id?: string | null
          has_update?: boolean | null
          id?: string
          last_seen_version?: string | null
          project_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_library_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_library_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "library_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_library_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_library_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_library_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_perks: {
        Row: {
          earned_at: string
          perk_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          earned_at?: string
          perk_slug: string
          user_id: string
        }
        Update: {
          earned_at?: string
          perk_slug?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_perks_perk_slug_fkey"
            columns: ["perk_slug"]
            isOneToOne: false
            referencedRelation: "perks"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "user_perks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_perks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_progress: {
        Row: {
          counters: NonNullable<Json>
          created_at: string
          depth_revealed_at: string | null
          eligible_at: string | null
          freezes_used_month: number
          last_active_date: string | null
          last_respec_at: string | null
          level: number
          quest_state: NonNullable<Json>
          streak_best: number
          streak_current: number
          streak_days: number
          track: string | null
          track_xp: number
          updated_at: string
          user_id: string
          welcome_xp_shown_at: string | null
          xp_total: number
        }
        ComputedFields: never
        Insert: {
          counters?: NonNullable<Json>
          created_at?: string
          depth_revealed_at?: string | null
          eligible_at?: string | null
          freezes_used_month?: number
          last_active_date?: string | null
          last_respec_at?: string | null
          level?: number
          quest_state?: NonNullable<Json>
          streak_best?: number
          streak_current?: number
          streak_days?: number
          track?: string | null
          track_xp?: number
          updated_at?: string
          user_id: string
          welcome_xp_shown_at?: string | null
          xp_total?: number
        }
        Update: {
          counters?: NonNullable<Json>
          created_at?: string
          depth_revealed_at?: string | null
          eligible_at?: string | null
          freezes_used_month?: number
          last_active_date?: string | null
          last_respec_at?: string | null
          level?: number
          quest_state?: NonNullable<Json>
          streak_best?: number
          streak_current?: number
          streak_days?: number
          track?: string | null
          track_xp?: number
          updated_at?: string
          user_id?: string
          welcome_xp_shown_at?: string | null
          xp_total?: number
        }
        Relationships: []
      }
      user_saves: {
        Row: {
          content_id: string
          id: string
          project_id: string | null
          saved_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          id?: string
          project_id?: string | null
          saved_at?: string
          user_id: string
        }
        Update: {
          content_id?: string
          id?: string
          project_id?: string | null
          saved_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_saves_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_saves_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      watches: {
        Row: {
          address: string
          created_at: string
          level: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          level?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          created_at?: string
          level?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "watches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_emails: {
        Row: {
          user_id: string
          week: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
          week: string
        }
        Update: {
          user_id?: string
          week?: string
        }
        Relationships: []
      }
      work_reports: {
        Row: {
          created_at: string
          id: string
          kind: string
          note: string | null
          position: number
          post_id: string
          reason: string
          reporter_id: string
          status: string
          work_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          position: number
          post_id: string
          reason: string
          reporter_id: string
          status?: string
          work_key: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          position?: number
          post_id?: string
          reason?: string
          reporter_id?: string
          status?: string
          work_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_reports_post_id_position_fkey"
            columns: ["post_id", "position"]
            isOneToOne: false
            referencedRelation: "post_attachments"
            referencedColumns: ["post_id", "position"]
          },
          {
            foreignKeyName: "work_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profile_stats"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "work_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_events: {
        Row: {
          amount: number
          created_at: string
          id: string
          metadata: NonNullable<Json>
          reason: string
          source_id: string | null
          source_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          reason: string
          source_id?: string | null
          source_type?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          reason?: string
          source_id?: string | null
          source_type?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      classification_custom_entries: {
        Row: {
          count: number | null
          facet: string | null
          text: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      custom_entry_names: {
        Row: {
          kind: string | null
          makers: number | null
          name: string | null
          normalised_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      piece_relations: {
        Row: {
          at: string | null
          by: string | null
          from_address: string | null
          from_build_id: string | null
          kind: string | null
          to_address: string | null
          to_build_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      profile_stats: {
        Row: {
          avg_reading_minutes: number | null
          blogs_count: number | null
          blueprints_count: number | null
          bounties_posted: number | null
          bounties_solved: number | null
          total_views: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_bounty_solution: {
        Args: {
          p_bounty_id: string
          p_solution_id: string
          p_solved_node_id?: string
        }
        Returns: Json
      }
      accept_legal_terms: {
        Args: { p_privacy_version: string; p_terms_version: string }
        Returns: undefined
      }
      add_build_comment: { Args: { p: Json }; Returns: string }
      add_to_thread: { Args: { _first: string; p: Json }; Returns: string }
      admin_set_curator: {
        Args: { _user_id: string; _value: boolean }
        Returns: undefined
      }
      admin_set_runner: {
        Args: { _space: string; _to: string }
        Returns: undefined
      }
      admin_spaces_without_runner: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          slug: string
        }[]
      }
      ask_work_review: {
        Args: { _position: number; _post: string }
        Returns: undefined
      }
      block_connector: {
        Args: { _client_id: string; _reason?: string }
        Returns: undefined
      }
      build_has_session: {
        Args: { _build: string; _session: string }
        Returns: boolean
      }
      build_is_served: { Args: { _build_id: string }; Returns: boolean }
      build_licence_status: { Args: { _facets: string[] }; Returns: string }
      build_maker: { Args: { _build: string }; Returns: string }
      build_media_is_served: { Args: { _name: string }; Returns: boolean }
      builds_count_spread: {
        Args: Record<PropertyKey, never>
        Returns: {
          builds: number
          kind: string
          value: number
        }[]
      }
      calc_level_from_xp: { Args: { _xp: number }; Returns: number }
      can_delete_primitive_comment: {
        Args: { _comment_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_item: { Args: { _item: string }; Returns: boolean }
      can_read_item_body: { Args: { _item: string }; Returns: boolean }
      check_draft_file: {
        Args: { _draft_id: string; _matched: boolean; _sha256: string }
        Returns: string
      }
      claim_post_proposal: {
        Args: { _id: string; _revision: number }
        Returns: Json
      }
      claim_weekly_watched: {
        Args: { _limit?: number }
        Returns: {
          builds: Json
          email: string
        }[]
      }
      classification_facets: { Args: { thresholds?: Json }; Returns: Json }
      cn_comment_thread: {
        Args: {
          _comment: Omit<
            Database["public"]["Tables"]["build_comments"]["Row"],
            Database["public"]["Tables"]["build_comments"]["ComputedFields"]
          >
        }
        Returns: string
      }
      cn_hears: {
        Args: {
          _class: string
          _direct: boolean
          _thread: string
          _user: string
        }
        Returns: boolean
      }
      collection_saved_by_count: {
        Args: { _collection_ids: string[] }
        Returns: {
          collection_id: string
          saved_by: number
        }[]
      }
      composed_line: { Args: { _build_id: string }; Returns: Json }
      connector_blocked: { Args: Record<PropertyKey, never>; Returns: boolean }
      connector_may: { Args: { _scope: string }; Returns: boolean }
      connector_may_write_bucket: {
        Args: { _bucket: string }
        Returns: boolean
      }
      connector_switch_on: { Args: { _scope: string }; Returns: boolean }
      connector_switches: { Args: Record<PropertyKey, never>; Returns: Json }
      connector_tool_name: { Args: { _client: string }; Returns: string }
      content_file_item: { Args: { _name: string }; Returns: string }
      create_composed_draft: {
        Args: {
          _check: Json
          _composed_by?: string
          _idempotency_key?: string
          _rows: Json
          _source_ids?: string[]
        }
        Returns: Json
      }
      create_post: { Args: { p: Json }; Returns: string }
      create_repost: { Args: { p: Json }; Returns: string }
      credit_composed_rebuild: {
        Args: { _draft_id: string; _slug: string }
        Returns: Json
      }
      data_export_done: { Args: Record<PropertyKey, never>; Returns: undefined }
      data_export_wait_seconds: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      declare_draft_file: {
        Args: {
          _draft_id: string
          _media_type: string
          _name: string
          _sha256: string
          _size: number
        }
        Returns: Json
      }
      decline_space_proposal: {
        Args: { _proposal: string; _reason: string }
        Returns: undefined
      }
      delete_account_rows: { Args: { _uid: string }; Returns: undefined }
      delete_build_comment: { Args: { _comment_id: string }; Returns: string }
      delete_own_post: { Args: { _id: string }; Returns: string }
      discard_post_proposal: { Args: { _id: string }; Returns: string }
      edge_rate_limit_hit: {
        Args: { _bucket: string; _limit: number; _window_seconds: number }
        Returns: boolean
      }
      expire_import_sessions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finish_post_proposal: {
        Args: {
          _id: string
          _label: string
          _post_id: string
          _revision: number
        }
        Returns: undefined
      }
      following_posts: {
        Args: { _before: string; _n: number }
        Returns: {
          created_at: string
          id: string
        }[]
      }
      following_reposters: {
        Args: { _key: string }
        Returns: {
          avatar_url: string
          display_name: string
          first_at: string
          place: number
          user_id: string
          username: string
        }[]
      }
      following_reposts: {
        Args: { _before: string; _n: number }
        Returns: {
          build_id: string
          first_at: string
          id: string
          post_id: string
          target_kind: string
        }[]
      }
      gallery_facets: { Args: { thresholds?: Json }; Returns: Json }
      gallery_facets_base: { Args: { thresholds?: Json }; Returns: Json }
      get_build_feed: {
        Args: { before?: string; only_following?: boolean; page_size?: number }
        Returns: {
          bounty_gap_title: string
          bounty_id: string
          bounty_reward_gbp: number
          build_id: string
          cover_bucket: string
          cover_kind: string
          cover_media_id: string
          cover_path: string
          cover_poster_path: string
          creator_avatar: string
          creator_display: string
          creator_id: string
          creator_username: string
          item_at: string
          item_kind: string
          last_confirmed_at: string
          last_confirmed_model: string
          made_for: string[]
          outcome: string
          parent_build_id: string
          post_author_avatar: string
          post_author_display: string
          post_author_id: string
          post_author_username: string
          post_body: string
          post_created_at: string
          post_id: string
          post_reply_count: number
          post_reward_gbp: number
          post_still_open: boolean
          rebuild_count: number
          rebuild_note: string
          reply_at: string
          reply_author_avatar: string
          reply_author_display: string
          reply_author_id: string
          reply_author_username: string
          reply_body: string
          reply_id: string
          reply_new_count: number
          repost_node_id: string
          repost_original_at: string
          repost_piece_title: string
          repost_session_key: string
          repost_target_key: string
          repost_target_kind: string
          reposter_count: number
          reposters: Json
          repro_model: string
          repro_note: string
          repro_user_username: string
          repro_worked: boolean
          reproduction_count: number
          shape: string
          slug: string
          source_handle_at_fork: string
          source_title_at_fork: string
          status: string
          title: string
        }[]
      }
      get_email_by_username: { Args: { _username: string }; Returns: string }
      get_most_used_step: {
        Args: { p_username: string }
        Returns: {
          build_id: string
          builds: number
          node_id: string
          slug: string
        }[]
      }
      get_post_lineage: {
        Args: { _root_id: string }
        Returns: {
          creator_id: string
          depth: number
          parent_post_id: string
          post_id: string
          root_post_id: string
          slug: string
          title: string
        }[]
      }
      get_profile_feed: {
        Args: {
          p_cursor?: string
          p_filter?: string
          p_limit?: number
          p_username: string
        }
        Returns: {
          created_at: string
          id: string
          kind: string
          pinned_position: number
        }[]
      }
      get_profile_side: { Args: { p_username: string }; Returns: Json }
      get_quest_state: { Args: { _user_id?: string }; Returns: Json }
      get_repost_cards: {
        Args: { p_ids: string[] }
        Returns: {
          earlier: Json
          original: Json
          post_id: string
        }[]
      }
      get_repost_state: {
        Args: { p_keys: string[] }
        Returns: {
          repost_count: number
          reposted: boolean
          target_key: string
        }[]
      }
      get_visible_surfaces: { Args: { _user_id?: string }; Returns: Json }
      group_sources: {
        Args: { _group_id?: string; _name?: string; _source_ids: string[] }
        Returns: Json
      }
      hand_over_space: {
        Args: { _space: string; _to: string }
        Returns: undefined
      }
      has_open_ask: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["builds"]["Row"],
            Database["public"]["Tables"]["builds"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      has_perk: { Args: { _slug: string; _user_id: string }; Returns: boolean }
      hide_work: {
        Args: { _position: number; _post: string; _reason: string }
        Returns: number
      }
      import_append: {
        Args: {
          _bytes: number
          _chars: number
          _findings?: Json
          _import_id: string
          _sent_sha256: string
          _seq: number
          _stored_sha256: string
        }
        Returns: Json
      }
      import_begin: {
        Args: {
          _client?: string
          _declared_chars?: number
          _declared_turns?: number
          _fingerprint?: string
          _model?: string
          _source_hint?: string
          _target_build_id?: string
        }
        Returns: Json
      }
      import_complete: {
        Args: {
          _import_id: string
          _lease: string
          _outcome: string
          _result?: Json
        }
        Returns: Json
      }
      import_complete_source: {
        Args: {
          _import_id: string
          _lease: string
          _outcome: string
          _result?: Json
          _source?: Json
        }
        Returns: Json
      }
      import_pipe_on: { Args: Record<PropertyKey, never>; Returns: boolean }
      import_rate_hit: { Args: { _action: string }; Returns: boolean }
      import_raw_overdue: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      import_seal: {
        Args: { _expected_chunks: number; _import_id: string }
        Returns: Json
      }
      increment_content_view_count: {
        Args: { _content_id: string }
        Returns: undefined
      }
      increment_download_count: {
        Args: { _content_id: string }
        Returns: undefined
      }
      increment_project_view_count: {
        Args: { _project_id: string }
        Returns: undefined
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean }
      is_connector: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_thread_admin: {
        Args: { _thread_id: string; _user_id: string }
        Returns: boolean
      }
      is_thread_member: {
        Args: { _thread_id: string; _user_id: string }
        Returns: boolean
      }
      keep_step_copy: {
        Args: { _node: string; _snapshot: Json; _stamp: string }
        Returns: undefined
      }
      legal_versions: {
        Args: Record<PropertyKey, never>
        Returns: {
          privacy_version: string
          terms_version: string
        }[]
      }
      list_account_objects: {
        Args: { _uid: string }
        Returns: {
          bucket_id: string
          name: string
        }[]
      }
      list_filter_set_groups: {
        Args: { p_limit?: number }
        Returns: {
          id: string
          is_member: boolean
          is_owner: boolean
          members: number
          name: string
          search: string
        }[]
      }
      list_profile_follows: {
        Args: {
          p_cursor?: string
          p_limit?: number
          p_username: string
          p_which: string
        }
        Returns: {
          avatar_url: string
          bio: string
          display_name: string
          followed_at: string
          reader_follows: boolean
          user_id: string
          username: string
        }[]
      }
      log_source_read: {
        Args: { _group_id?: string; _kind: string; _source_ids?: string[] }
        Returns: Json
      }
      maker_build_metrics: {
        Args: { uid: string }
        Returns: {
          build_id: string
          failed_last_30_days: number
          open_bounties: number
          runs: number
          solutions_waiting: number
          worked: number
        }[]
      }
      maker_stats: {
        Args: { uid: string }
        Returns: {
          builds: number
          gaps_solved: number
          rebuilds_of_their_work: number
          reproductions_received: number
        }[]
      }
      mark_welcome_xp_shown: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      model_key: { Args: { raw: string }; Returns: string }
      move_post: {
        Args: { _post: string; _reason: string; _to: string }
        Returns: undefined
      }
      moved_by_repost: { Args: { _at: string; _key: string }; Returns: boolean }
      notification_pref_key: {
        Args: { kind: string; target_type: string }
        Returns: string
      }
      open_space_proposal: {
        Args: { _proposal: string; _slug: string }
        Returns: string
      }
      piece_is_served: {
        Args: { _build_id: string; _piece_id: string }
        Returns: boolean
      }
      post_attachment_owner: {
        Args: { _build: string; _kind: string; _node: string; _session: string }
        Returns: string
      }
      post_author: { Args: { _post: string }; Returns: string }
      post_follow_level: {
        Args: { _root: string; _user: string }
        Returns: string
      }
      post_from_proposal: {
        Args: { _id: string; _label: string; _revision: number; p: Json }
        Returns: string
      }
      posts_tags_ok: { Args: { tags: string[] }; Returns: boolean }
      prepare_post_proposal: {
        Args: {
          _attachment_ids: string[]
          _body: string
          _content_origin: string
          _fields: Json
          _idempotency_key: string
          _kind: string
          _piece_refs: Json
          _target: Json
          _title: string
        }
        Returns: Json
      }
      profile_crop_ok: { Args: { c: Json }; Returns: boolean }
      profile_level_of: { Args: { p_user: string }; Returns: number }
      profile_links_ok: { Args: { l: string[] }; Returns: boolean }
      profile_notes_shown: {
        Args: { follows: boolean; notes_visible: string; own: boolean }
        Returns: boolean
      }
      profile_reader_view: {
        Args: { p_username: string }
        Returns: {
          follows: boolean
          level_visible: string
          notes_visible: string
          own: boolean
          user_id: string
        }[]
      }
      profile_settings_ok: { Args: { s: Json }; Returns: boolean }
      proposal_examples_ok: { Args: { examples: string[] }; Returns: boolean }
      proposal_piece_ref: { Args: { _ref: Json; _uid: string }; Returns: Json }
      proposal_target_open: {
        Args: { _reply_to: string; _thread: string }
        Returns: boolean
      }
      published_build: {
        Args: { _build_id: string; _limit?: number; _offset?: number }
        Returns: Json
      }
      published_piece: { Args: { _piece_id: string }; Returns: Json }
      published_search: {
        Args: {
          _filters?: Json
          _kinds?: string[]
          _limit?: number
          _offset?: number
          _query: string
        }
        Returns: Json
      }
      published_setup: {
        Args: { _build_id: string; _session_key: string }
        Returns: Json
      }
      purpose_examples_ok: { Args: { examples: string[] }; Returns: boolean }
      rc_notify: {
        Args: {
          actor: string
          build: string
          kind: string
          message: string
          meta?: Json
          recipient: string
          target: string
          target_type: string
        }
        Returns: undefined
      }
      rc_notify_savers: {
        Args: {
          _actor: string
          _build: string
          _kind: string
          _message: string
          _skip?: string
        }
        Returns: undefined
      }
      rebuild_tree: {
        Args: { max_nodes?: number; root: string }
        Returns: {
          creator_id: string
          depth: number
          id: string
          parent_build_id: string
          published_at: string
          rebuild_note: string
          reproduction_count: number
          slug: string
          title: string
        }[]
      }
      refuse_connector: { Args: Record<PropertyKey, never>; Returns: undefined }
      release_check: {
        Args: Record<PropertyKey, never>
        Returns: {
          bars: Json
          fails: number
          model_id: string
          next_slug: string
          released_on: string
          untested: number
          works: number
        }[]
      }
      release_draft_file: { Args: { _file_id: string }; Returns: string }
      remove_my_work: {
        Args: { _position: number; _post: string }
        Returns: undefined
      }
      repost_add_pieces: {
        Args: { _from: number; _post: string; p: Json }
        Returns: undefined
      }
      repost_empty: { Args: { _id: string }; Returns: undefined }
      repost_target_problem: {
        Args: {
          _build: string
          _kind: string
          _node: string
          _post: string
          _session: string
        }
        Returns: string
      }
      repost_target_shown: {
        Args: {
          _build: string
          _kind: string
          _node: string
          _post: string
          _session: string
        }
        Returns: boolean
      }
      repost_words: { Args: { _id: string }; Returns: Json }
      repost_words_withheld: {
        Args: {
          _post: Omit<
            Database["public"]["Tables"]["openbuild_posts"]["Row"],
            Database["public"]["Tables"]["openbuild_posts"]["ComputedFields"]
          >
        }
        Returns: string
      }
      request_ip: { Args: Record<PropertyKey, never>; Returns: string }
      resolve_report: {
        Args: { action: string; report: string }
        Returns: undefined
      }
      respec_track: { Args: { _track: string }; Returns: string }
      revise_post_proposal: {
        Args: {
          _attachment_ids?: string[]
          _body: string
          _id: string
          _piece_refs?: Json
          _revision: number
          _title: string
        }
        Returns: Json
      }
      revoke_user_session: {
        Args: { _session_id: string; _user_id: string }
        Returns: boolean
      }
      save_profile: { Args: { p: Json }; Returns: undefined }
      saved_items_used_in: {
        Args: Record<PropertyKey, never>
        Returns: {
          builds: number
          saved_item_id: string
          topics: number
        }[]
      }
      search_build_ids: {
        Args: { max_results?: number; q: string }
        Returns: {
          build_id: string
        }[]
      }
      semantic_search: {
        Args: { match_count: number; query_embedding: string }
        Returns: {
          id: string
          similarity: number
          title: string
        }[]
      }
      served_node_ids: {
        Args: { _build_id: string }
        Returns: {
          depth: number
          id: string
          parent_id: string
          sort_path: number[]
        }[]
      }
      sessions_of_user: { Args: { _user_id: string }; Returns: Json[] }
      set_build_post_media: {
        Args: { p_build_id: string; p_media_ids: string[] }
        Returns: {
          bucket: string
          build_id: string
          bytes: number | null
          caption: string | null
          created_at: string
          duration: number | null
          filename: string | null
          height: number | null
          id: string
          kind: string
          metadata: Json | null
          mime: string | null
          node_id: string | null
          path: string
          post_position: number | null
          post_text: string | null
          poster_path: string | null
          width: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "build_media"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      set_notification_preference: {
        Args: { _key: string; _on: boolean }
        Returns: undefined
      }
      set_post_answered:
        | { Args: { _answered: boolean; _post_id: string }; Returns: string }
        | {
            Args: {
              _answered: boolean
              _note: string
              _post_id: string
              _reply_ids: string[]
            }
            Returns: string
          }
      set_space_info: {
        Args: { _info: Json; _space: string }
        Returns: undefined
      }
      set_space_moderator: {
        Args: { _on: boolean; _space: string; _user: string }
        Returns: undefined
      }
      set_user_track: { Args: { _track: string }; Returns: undefined }
      settle_composed_rebuilt: {
        Args: { _choice: string; _draft_id: string; _node_id: string }
        Returns: undefined
      }
      site_hidden_posts_of: {
        Args: { _root: string }
        Returns: {
          heading: string
          hidden_at: string
          id: string
          parent_id: string
        }[]
      }
      soft_delete_primitive_comment: {
        Args: { _comment_id: string }
        Returns: undefined
      }
      space_info_ok: { Args: { info: Json }; Returns: boolean }
      step_copy_source: { Args: { _node: string }; Returns: Json }
      still_open_topic_count: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["builds"]["Row"],
            Database["public"]["Tables"]["builds"]["ComputedFields"]
          >
        }
        Returns: number
      }
      suggest_source_groups: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sv01_lineage_visible: {
        Args: { _creator: string; _status: string; _visibility: string }
        Returns: boolean
      }
      toggle_repost: {
        Args: {
          _build?: string
          _kind: string
          _node?: string
          _on?: boolean
          _post?: string
          _session?: string
        }
        Returns: boolean
      }
      top_solvers: {
        Args: { max_results?: number; since_days?: number }
        Returns: {
          last_solved_at: string
          reward_total: number
          solved: number
          user_id: string
        }[]
      }
      try_uuid: { Args: { _text: string }; Returns: string }
      unhide_work: {
        Args: { _position: number; _post: string }
        Returns: undefined
      }
      update_composed_draft: {
        Args: { _base_revision: number; _draft_id: string; _patches: Json }
        Returns: Json
      }
      use_build_suggestion: { Args: { _comment_id: string }; Returns: string }
      use_post_suggestion: {
        Args: { _position: number; _post_id: string }
        Returns: string
      }
      viewer_can_post_in: { Args: { _space: string }; Returns: boolean }
      viewer_can_reply_in: { Args: { _root: string }; Returns: boolean }
      viewer_moderates_post: { Args: { _root: string }; Returns: boolean }
      viewer_moderates_space: { Args: { _space: string }; Returns: boolean }
      viewer_owns_root: { Args: { _root: string }; Returns: boolean }
      viewer_reads_profile: { Args: { _user: string }; Returns: boolean }
      viewer_runs_space: { Args: { _space: string }; Returns: boolean }
      viewer_sees_hidden_work: { Args: { _post: string }; Returns: boolean }
      work_appearances: {
        Args: { _position: number; _post: string }
        Returns: {
          hidden: boolean
          position: number
          post_id: string
          root_id: string
        }[]
      }
      work_hidden_together: {
        Args: { _position: number; _post: string; _site: boolean }
        Returns: {
          position: number
          post_id: string
        }[]
      }
      works_on_model_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          builds: number
          model_key: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
