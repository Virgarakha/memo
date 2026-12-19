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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_usage_daily: {
        Row: {
          prompt_count: number
          updated_at: string
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          prompt_count?: number
          updated_at?: string
          usage_date?: string
          user_id: string
        }
        Update: {
          prompt_count?: number
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_daily_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      board_access_requests: {
        Row: {
          board_id: string
          created_at: string
          id: number
          message: string
          requested_role: string
          requester_email: string
          requester_id: string
          resolved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          id?: never
          message?: string
          requested_role?: string
          requester_email: string
          requester_id: string
          resolved_at?: string | null
          status?: string
        }
        Update: {
          board_id?: string
          created_at?: string
          id?: never
          message?: string
          requested_role?: string
          requester_email?: string
          requester_id?: string
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_access_requests_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_access_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      board_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          board_id: string
          created_at: string
          id: string
          summary: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name?: string
          board_id: string
          created_at?: string
          id?: string
          summary?: string
          target_type?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          board_id?: string
          created_at?: string
          id?: string
          summary?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_audit_logs_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
        ]
      }
      board_comments: {
        Row: {
          author_color: string
          author_id: string | null
          author_name: string
          board_id: string
          content: string
          created_at: string
          id: string
          parent_id: string | null
          resolved: boolean
          updated_at: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          author_color?: string
          author_id?: string | null
          author_name?: string
          board_id: string
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          resolved?: boolean
          updated_at?: string
          x?: number
          y?: number
        }
        Update: {
          author_color?: string
          author_id?: string | null
          author_name?: string
          board_id?: string
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          resolved?: boolean
          updated_at?: string
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "board_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_comments_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "board_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      board_forms: {
        Row: {
          board_id: string
          created_at: string
          created_by: string | null
          description: string
          fields: NonNullable<Json>
          id: string
          is_active: boolean
          sticky_color: string
          submissions_count: number
          target_kind: string
          target_widget_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          created_by?: string | null
          description?: string
          fields?: NonNullable<Json>
          id?: string
          is_active?: boolean
          sticky_color?: string
          submissions_count?: number
          target_kind?: string
          target_widget_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          board_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          fields?: NonNullable<Json>
          id?: string
          is_active?: boolean
          sticky_color?: string
          submissions_count?: number
          target_kind?: string
          target_widget_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_forms_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_forms_target_widget_id_fkey"
            columns: ["target_widget_id"]
            isOneToOne: false
            referencedRelation: "board_widgets"
            referencedColumns: ["id"]
          },
        ]
      }
      board_members: {
        Row: {
          board_id: string
          created_at: string
          id: number
          invited_email: string
          role: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          id?: never
          invited_email: string
          role?: string
          user_id?: string | null
        }
        Update: {
          board_id?: string
          created_at?: string
          id?: never
          invited_email?: string
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "board_members_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      board_stars: {
        Row: {
          board_id: string
          created_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          id?: never
          user_id: string
        }
        Update: {
          board_id?: string
          created_at?: string
          id?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_stars_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_stars_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      board_versions: {
        Row: {
          author_name: string
          board_id: string
          created_at: string
          created_by: string | null
          id: string
          label: string
          widget_count: number
          widgets_snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          board_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          widget_count?: number
          widgets_snapshot?: NonNullable<Json>
        }
        Update: {
          author_name?: string
          board_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          widget_count?: number
          widgets_snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "board_versions_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      board_webhooks: {
        Row: {
          board_id: string
          created_at: string
          created_by: string | null
          events: string[]
          id: string
          is_active: boolean
          last_status_code: number | null
          last_triggered_at: string | null
          name: string
          provider: string
          secret: string
          target_url: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          created_by?: string | null
          events?: string[]
          id?: string
          is_active?: boolean
          last_status_code?: number | null
          last_triggered_at?: string | null
          name: string
          provider?: string
          secret?: string
          target_url: string
        }
        Update: {
          board_id?: string
          created_at?: string
          created_by?: string | null
          events?: string[]
          id?: string
          is_active?: boolean
          last_status_code?: number | null
          last_triggered_at?: string | null
          name?: string
          provider?: string
          secret?: string
          target_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_webhooks_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_webhooks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      board_widgets: {
        Row: {
          author_name: string
          board_id: string
          content: string
          created_at: string
          created_by: string | null
          height: number
          id: string
          is_locked: boolean
          page_id: string
          parent_frame_id: string | null
          rotation: number
          style: NonNullable<Json>
          type: string
          updated_at: string
          width: number
          x: number
          y: number
          z_index: number
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          board_id: string
          content?: string
          created_at?: string
          created_by?: string | null
          height?: number
          id?: string
          is_locked?: boolean
          page_id?: string
          parent_frame_id?: string | null
          rotation?: number
          style?: NonNullable<Json>
          type: string
          updated_at?: string
          width?: number
          x?: number
          y?: number
          z_index?: number
        }
        Update: {
          author_name?: string
          board_id?: string
          content?: string
          created_at?: string
          created_by?: string | null
          height?: number
          id?: string
          is_locked?: boolean
          page_id?: string
          parent_frame_id?: string | null
          rotation?: number
          style?: NonNullable<Json>
          type?: string
          updated_at?: string
          width?: number
          x?: number
          y?: number
          z_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "board_widgets_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_widgets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_widgets_parent_frame_id_fkey"
            columns: ["parent_frame_id"]
            isOneToOne: false
            referencedRelation: "board_widgets"
            referencedColumns: ["id"]
          },
        ]
      }
      boards: {
        Row: {
          background_style: string
          camera_views: NonNullable<Json>
          canvas_theme: string
          created_at: string
          description: string
          id: string
          is_archived: boolean
          last_opened_at: string
          owner_id: string
          pages: NonNullable<Json>
          private_mode_active: boolean
          public_access: string
          space_id: string | null
          team_access: string
          team_id: string
          template_key: string
          thumbnail_accent: string
          thumbnail_url: string | null
          timer_ends_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_style?: string
          camera_views?: NonNullable<Json>
          canvas_theme?: string
          created_at?: string
          description?: string
          id?: string
          is_archived?: boolean
          last_opened_at?: string
          owner_id: string
          pages?: NonNullable<Json>
          private_mode_active?: boolean
          public_access?: string
          space_id?: string | null
          team_access?: string
          team_id: string
          template_key?: string
          thumbnail_accent?: string
          thumbnail_url?: string | null
          timer_ends_at?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          background_style?: string
          camera_views?: NonNullable<Json>
          canvas_theme?: string
          created_at?: string
          description?: string
          id?: string
          is_archived?: boolean
          last_opened_at?: string
          owner_id?: string
          pages?: NonNullable<Json>
          private_mode_active?: boolean
          public_access?: string
          space_id?: string | null
          team_access?: string
          team_id?: string
          template_key?: string
          thumbnail_accent?: string
          thumbnail_url?: string | null
          timer_ends_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "boards_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boards_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boards_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_payouts: {
        Row: {
          account_holder: string
          account_number: string
          amount_idr: number
          bank_name: string
          created_at: string
          creator_id: string
          id: string
          notes: string
          processed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          account_holder: string
          account_number: string
          amount_idr: number
          bank_name: string
          created_at?: string
          creator_id: string
          id?: string
          notes?: string
          processed_at?: string | null
          status?: string
        }
        Update: {
          account_holder?: string
          account_number?: string
          amount_idr?: number
          bank_name?: string
          created_at?: string
          creator_id?: string
          id?: string
          notes?: string
          processed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_payouts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_templates: {
        Row: {
          background_style: string
          category: string
          created_at: string
          creator_id: string
          creator_name: string
          description: string
          downloads_count: number
          id: string
          is_paid: boolean
          is_published: boolean
          price_idr: number
          source_board_id: string | null
          thumbnail_accent: string
          thumbnail_url: string | null
          title: string
          updated_at: string
          widget_count: number
          widgets_payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          background_style?: string
          category?: string
          created_at?: string
          creator_id: string
          creator_name?: string
          description?: string
          downloads_count?: number
          id?: string
          is_paid?: boolean
          is_published?: boolean
          price_idr?: number
          source_board_id?: string | null
          thumbnail_accent?: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          widget_count?: number
          widgets_payload?: NonNullable<Json>
        }
        Update: {
          background_style?: string
          category?: string
          created_at?: string
          creator_id?: string
          creator_name?: string
          description?: string
          downloads_count?: number
          id?: string
          is_paid?: boolean
          is_published?: boolean
          price_idr?: number
          source_board_id?: string | null
          thumbnail_accent?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          widget_count?: number
          widgets_payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_templates_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_templates_source_board_id_fkey"
            columns: ["source_board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
        ]
      }
      mcp_access_tokens: {
        Row: {
          created_at: string
          id: string
          label: string
          last_used_at: string | null
          token_hash: string
          token_prefix: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string
          last_used_at?: string | null
          token_hash: string
          token_prefix: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          last_used_at?: string | null
          token_hash?: string
          token_prefix?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mcp_access_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          actor_name: string
          board_id: string | null
          body: string
          created_at: string
          id: string
          is_read: boolean
          kind: string
          link_url: string
          recipient_id: string
          team_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_name?: string
          board_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          kind?: string
          link_url?: string
          recipient_id: string
          team_id?: string | null
          title: string
        }
        Update: {
          actor_id?: string | null
          actor_name?: string
          board_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          kind?: string
          link_url?: string
          recipient_id?: string
          team_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_orders: {
        Row: {
          billing_cycle: string | null
          buyer_id: string
          checkout_url: string | null
          created_at: string
          creator_id: string | null
          creator_net_idr: number
          expires_at: string
          gateway: string
          gateway_reference: string | null
          gross_amount_idr: number
          id: string
          order_code: string
          order_type: string
          paid_at: string | null
          payment_channel: string
          platform_fee_idr: number
          qr_string: string | null
          status: string
          target_plan: string | null
          team_id: string | null
          template_id: string | null
          template_title: string
          updated_at: string
          va_number: string | null
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string | null
          buyer_id: string
          checkout_url?: string | null
          created_at?: string
          creator_id?: string | null
          creator_net_idr?: number
          expires_at?: string
          gateway?: string
          gateway_reference?: string | null
          gross_amount_idr: number
          id?: string
          order_code: string
          order_type: string
          paid_at?: string | null
          payment_channel?: string
          platform_fee_idr?: number
          qr_string?: string | null
          status?: string
          target_plan?: string | null
          team_id?: string | null
          template_id?: string | null
          template_title?: string
          updated_at?: string
          va_number?: string | null
        }
        Update: {
          billing_cycle?: string | null
          buyer_id?: string
          checkout_url?: string | null
          created_at?: string
          creator_id?: string | null
          creator_net_idr?: number
          expires_at?: string
          gateway?: string
          gateway_reference?: string | null
          gross_amount_idr?: number
          id?: string
          order_code?: string
          order_type?: string
          paid_at?: string | null
          payment_channel?: string
          platform_fee_idr?: number
          qr_string?: string | null
          status?: string
          target_plan?: string | null
          team_id?: string | null
          template_id?: string | null
          template_title?: string
          updated_at?: string
          va_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_orders_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_orders_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_orders_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_orders_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "marketplace_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_subscriptions: {
        Row: {
          activated_by: string
          amount_idr: number
          billing_cycle: string
          created_at: string
          id: number
          payment_method: string
          plan: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          activated_by: string
          amount_idr?: number
          billing_cycle?: string
          created_at?: string
          id?: never
          payment_method?: string
          plan: string
          team_id: string
        }
        Update: {
          activated_by?: string
          amount_idr?: number
          billing_cycle?: string
          created_at?: string
          id?: never
          payment_method?: string
          plan?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_subscriptions_activated_by_fkey"
            columns: ["activated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_subscriptions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_color: string
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          onboarding_completed: boolean
          role_title: string
          updated_at: string
          use_case: string
        }
        ComputedFields: never
        Insert: {
          avatar_color?: string
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string
          id: string
          onboarding_completed?: boolean
          role_title?: string
          updated_at?: string
          use_case?: string
        }
        Update: {
          avatar_color?: string
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          onboarding_completed?: boolean
          role_title?: string
          updated_at?: string
          use_case?: string
        }
        Relationships: []
      }
      spaces: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          description: string
          icon: string
          id: string
          name: string
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          created_by?: string | null
          description?: string
          icon?: string
          id?: string
          name: string
          team_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          description?: string
          icon?: string
          id?: string
          name?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "spaces_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spaces_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      synced_blocks: {
        Row: {
          content: string
          created_at: string
          id: string
          source_type: string
          style: NonNullable<Json>
          team_id: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          source_type?: string
          style?: NonNullable<Json>
          team_id: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          source_type?: string
          style?: NonNullable<Json>
          team_id?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "synced_blocks_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_blocks_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_invitations: {
        Row: {
          created_at: string
          id: number
          invited_by: string | null
          invited_email: string
          role: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          invited_by?: string | null
          invited_email: string
          role?: string
          team_id: string
        }
        Update: {
          created_at?: string
          id?: never
          invited_by?: string | null
          invited_email?: string
          role?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_invitations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          id: number
          role: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          role?: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          role?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          plan: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          plan?: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          plan?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      template_purchases: {
        Row: {
          amount_idr: number
          buyer_id: string
          created_at: string
          id: number
          payment_method: string
          template_id: string
        }
        ComputedFields: never
        Insert: {
          amount_idr?: number
          buyer_id: string
          created_at?: string
          id?: never
          payment_method?: string
          template_id: string
        }
        Update: {
          amount_idr?: number
          buyer_id?: string
          created_at?: string
          id?: never
          payment_method?: string
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "template_purchases_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "marketplace_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_components: {
        Row: {
          category: string
          created_at: string
          creator_id: string | null
          creator_name: string
          id: string
          name: string
          team_id: string
          widget_count: number
          widgets_snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          creator_id?: string | null
          creator_name?: string
          id?: string
          name: string
          team_id: string
          widget_count?: number
          widgets_snapshot?: NonNullable<Json>
        }
        Update: {
          category?: string
          created_at?: string
          creator_id?: string | null
          creator_name?: string
          id?: string
          name?: string
          team_id?: string
          widget_count?: number
          widgets_snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "workspace_components_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_components_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      user_recent_boards: {
        Row: {
          board_id: string
          last_visited_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          last_visited_at?: string
          user_id: string
        }
        Update: {
          board_id?: string
          last_visited_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_recent_boards_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_plugins: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          html_source: string | null
          icon: string
          id: string
          is_enabled: boolean
          manifest_url: string
          name: string
          permissions: string[]
          team_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          html_source?: string | null
          icon?: string
          id?: string
          is_enabled?: boolean
          manifest_url?: string
          name: string
          permissions?: string[]
          team_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          html_source?: string | null
          icon?: string
          id?: string
          is_enabled?: boolean
          manifest_url?: string
          name?: string
          permissions?: string[]
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_plugins_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_plugins_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_board_session_info: { Args: { p_board_id: string }; Returns: Json }
      get_public_engage_widget: {
        Args: { p_board_id: string; p_widget_id: string }
        Returns: Json
      }
      increment_template_downloads: {
        Args: { p_template_id: string }
        Returns: undefined
      }
      mcp_execute_action: {
        Args: { p_action: string; p_payload?: Json; p_token_hash: string }
        Returns: Json
      }
      submit_public_board_form: {
        Args: { p_answers: Json; p_form_id: string; p_submitter_name?: string }
        Returns: Json
      }
      submit_public_engage_response: {
        Args: {
          p_board_id: string
          p_mode: string
          p_option_id?: string
          p_rating?: number
          p_widget_id: string
          p_word?: string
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
