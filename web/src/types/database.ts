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
    PostgrestVersion: "17.1"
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
      answer_votes: {
        Row: {
          answer_id: string
          created_at: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          answer_id: string
          created_at?: string
          user_id: string
          value?: number
        }
        Update: {
          answer_id?: string
          created_at?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "answer_votes_answer_id_fkey"
            columns: ["answer_id"]
            isOneToOne: false
            referencedRelation: "answers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answer_votes_answer_id_fkey"
            columns: ["answer_id"]
            isOneToOne: false
            referencedRelation: "answers_with_votes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answer_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answer_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      answers: {
        Row: {
          author_id: string
          body: string
          created_at: string
          doubt_id: string
          id: string
          is_deleted: boolean
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          doubt_id: string
          id?: string
          is_deleted?: boolean
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          doubt_id?: string
          id?: string
          is_deleted?: boolean
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts_feed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "answers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "answers_with_votes"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_reveals: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          viewer_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_reveals_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_reveals_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings_browse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_reveals_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_reveals_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      doubt_attachments: {
        Row: {
          answer_id: string | null
          created_at: string
          doubt_id: string | null
          file_path: string
          id: string
          mime: string
          size_bytes: number
          uploader_id: string
        }
        ComputedFields: never
        Insert: {
          answer_id?: string | null
          created_at?: string
          doubt_id?: string | null
          file_path: string
          id?: string
          mime: string
          size_bytes: number
          uploader_id?: string
        }
        Update: {
          answer_id?: string | null
          created_at?: string
          doubt_id?: string | null
          file_path?: string
          id?: string
          mime?: string
          size_bytes?: number
          uploader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doubt_attachments_answer_id_fkey"
            columns: ["answer_id"]
            isOneToOne: false
            referencedRelation: "answers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_attachments_answer_id_fkey"
            columns: ["answer_id"]
            isOneToOne: false
            referencedRelation: "answers_with_votes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_attachments_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_attachments_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts_feed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_attachments_uploader_id_fkey"
            columns: ["uploader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_attachments_uploader_id_fkey"
            columns: ["uploader_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      doubt_votes: {
        Row: {
          created_at: string
          doubt_id: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doubt_id: string
          user_id: string
          value?: number
        }
        Update: {
          created_at?: string
          doubt_id?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "doubt_votes_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_votes_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts_feed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      doubts: {
        Row: {
          accepted_answer_id: string | null
          author_id: string
          body: string
          category: string
          created_at: string
          id: string
          is_deleted: boolean
          last_activity_at: string
          my_approach: string | null
          problem_url: string | null
          subject_id: string | null
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_answer_id?: string | null
          author_id?: string
          body: string
          category: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          last_activity_at?: string
          my_approach?: string | null
          problem_url?: string | null
          subject_id?: string | null
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          accepted_answer_id?: string | null
          author_id?: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          last_activity_at?: string
          my_approach?: string | null
          problem_url?: string | null
          subject_id?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doubts_accepted_answer_fk"
            columns: ["accepted_answer_id"]
            isOneToOne: false
            referencedRelation: "answers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_accepted_answer_fk"
            columns: ["accepted_answer_id"]
            isOneToOne: false
            referencedRelation: "answers_with_votes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          category: string
          condition: string
          contact_methods: string[]
          cost_price: number | null
          created_at: string
          description: string
          expires_at: string
          id: string
          images: string[]
          kind: string
          owner_id: string
          pickup_location: string
          reason: string | null
          renewal_count: number
          rent_price: number | null
          selling_price: number | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          condition: string
          contact_methods: string[]
          cost_price?: number | null
          created_at?: string
          description: string
          expires_at?: string
          id?: string
          images?: string[]
          kind: string
          owner_id?: string
          pickup_location: string
          reason?: string | null
          renewal_count?: number
          rent_price?: number | null
          selling_price?: number | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          condition?: string
          contact_methods?: string[]
          cost_price?: number | null
          created_at?: string
          description?: string
          expires_at?: string
          id?: string
          images?: string[]
          kind?: string
          owner_id?: string
          pickup_location?: string
          reason?: string | null
          renewal_count?: number
          rent_price?: number | null
          selling_price?: number | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          contact_methods: string[]
          created_at: string
          id: string
          message: string | null
          offer_type: string
          price: number | null
          responder_id: string
          status: string
          wanted_id: string
        }
        ComputedFields: never
        Insert: {
          contact_methods: string[]
          created_at?: string
          id?: string
          message?: string | null
          offer_type: string
          price?: number | null
          responder_id?: string
          status?: string
          wanted_id: string
        }
        Update: {
          contact_methods?: string[]
          created_at?: string
          id?: string
          message?: string | null
          offer_type?: string
          price?: number | null
          responder_id?: string
          status?: string
          wanted_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offers_responder_id_fkey"
            columns: ["responder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_responder_id_fkey"
            columns: ["responder_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_wanted_id_fkey"
            columns: ["wanted_id"]
            isOneToOne: false
            referencedRelation: "wanted_browse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_wanted_id_fkey"
            columns: ["wanted_id"]
            isOneToOne: false
            referencedRelation: "wanted_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      prep_progress: {
        Row: {
          data: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profile_private: {
        Row: {
          email: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          email?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          department: string | null
          full_name: string | null
          id: string
          looking_for_team: boolean
          onboarded: boolean | null
          skills: string[] | null
          usn: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          department?: string | null
          full_name?: string | null
          id: string
          looking_for_team?: boolean
          onboarded?: boolean | null
          skills?: string[] | null
          usn?: string | null
          year?: number | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          department?: string | null
          full_name?: string | null
          id?: string
          looking_for_team?: boolean
          onboarded?: boolean | null
          skills?: string[] | null
          usn?: string | null
          year?: number | null
        }
        Relationships: []
      }
      projects: {
        Row: {
          created_at: string
          description: string | null
          id: string
          live_url: string | null
          owner_id: string
          repo_url: string | null
          tech: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          live_url?: string | null
          owner_id?: string
          repo_url?: string | null
          tech?: string[]
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          live_url?: string | null
          owner_id?: string
          repo_url?: string | null
          tech?: string[]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reporter_id: string
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reporter_id?: string
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_bookmarks: {
        Row: {
          created_at: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          resource_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_bookmarks_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_bookmarks_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_items: {
        Row: {
          created_at: string
          file_path: string | null
          id: string
          kind: string
          label: string
          resource_id: string
          size_bytes: number | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_path?: string | null
          id?: string
          kind: string
          label: string
          resource_id: string
          size_bytes?: number | null
          url?: string | null
        }
        Update: {
          created_at?: string
          file_path?: string | null
          id?: string
          kind?: string
          label?: string
          resource_id?: string
          size_bytes?: number | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resource_items_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_items_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_votes: {
        Row: {
          created_at: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          resource_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_votes_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_votes_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_hidden: boolean
          subject_id: string
          tags: string[]
          title: string
          type: string
          updated_at: string
          uploader_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_hidden?: boolean
          subject_id: string
          tags?: string[]
          title: string
          type: string
          updated_at?: string
          uploader_id?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_hidden?: boolean
          subject_id?: string
          tags?: string[]
          title?: string
          type?: string
          updated_at?: string
          uploader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resources_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_uploader_id_fkey"
            columns: ["uploader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_uploader_id_fkey"
            columns: ["uploader_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          branches: string[]
          credits: number | null
          cycle: string | null
          id: string
          name: string
          parent_id: string | null
          semester: number | null
          sort_order: number
          year: number
        }
        ComputedFields: never
        Insert: {
          branches?: string[]
          credits?: number | null
          cycle?: string | null
          id?: string
          name: string
          parent_id?: string | null
          semester?: number | null
          sort_order?: number
          year: number
        }
        Update: {
          branches?: string[]
          credits?: number | null
          cycle?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          semester?: number | null
          sort_order?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "subjects_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          joined_at: string
          role: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          role?: string
          team_id: string
          user_id: string
        }
        Update: {
          joined_at?: string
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
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      team_requests: {
        Row: {
          created_at: string
          id: string
          kind: string
          message: string | null
          responded_at: string | null
          status: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          message?: string | null
          responded_at?: string | null
          status?: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          message?: string | null
          responded_at?: string | null
          status?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          description: string | null
          id: string
          looking: boolean
          max_size: number
          name: string
          needed_skills: string[]
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          looking?: boolean
          max_size?: number
          name: string
          needed_skills?: string[]
          owner_id?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          looking?: boolean
          max_size?: number
          name?: string
          needed_skills?: string[]
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      wanted_posts: {
        Row: {
          accepts: string[]
          budget: number | null
          category: string
          contact_methods: string[]
          created_at: string
          description: string
          expires_at: string
          id: string
          needed_by: string
          owner_id: string
          reason: string | null
          status: string
          title: string
          updated_at: string
          urgent: boolean
        }
        ComputedFields: never
        Insert: {
          accepts: string[]
          budget?: number | null
          category: string
          contact_methods: string[]
          created_at?: string
          description: string
          expires_at: string
          id?: string
          needed_by: string
          owner_id?: string
          reason?: string | null
          status?: string
          title: string
          updated_at?: string
          urgent?: boolean
        }
        Update: {
          accepts?: string[]
          budget?: number | null
          category?: string
          contact_methods?: string[]
          created_at?: string
          description?: string
          expires_at?: string
          id?: string
          needed_by?: string
          owner_id?: string
          reason?: string | null
          status?: string
          title?: string
          updated_at?: string
          urgent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "wanted_posts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wanted_posts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      answers_with_votes: {
        Row: {
          author_avatar_url: string | null
          author_department: string | null
          author_id: string | null
          author_name: string | null
          author_year: number | null
          body: string | null
          created_at: string | null
          doubt_id: string | null
          id: string | null
          is_accepted: boolean | null
          is_deleted: boolean | null
          my_vote: boolean | null
          parent_id: string | null
          updated_at: string | null
          vote_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts_feed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "answers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "answers_with_votes"
            referencedColumns: ["id"]
          },
        ]
      }
      doubts_feed: {
        Row: {
          accepted_answer_id: string | null
          answer_count: number | null
          attachment_count: number | null
          author_avatar_url: string | null
          author_department: string | null
          author_id: string | null
          author_name: string | null
          author_year: number | null
          body: string | null
          category: string | null
          created_at: string | null
          first_image_path: string | null
          has_accepted: boolean | null
          has_my_answer: boolean | null
          id: string | null
          is_deleted: boolean | null
          last_activity_at: string | null
          my_approach: string | null
          my_vote: boolean | null
          problem_url: string | null
          subject_cycle: string | null
          subject_id: string | null
          subject_name: string | null
          subject_year: number | null
          tags: string[] | null
          tags_text: string | null
          title: string | null
          updated_at: string | null
          vote_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "doubts_accepted_answer_fk"
            columns: ["accepted_answer_id"]
            isOneToOne: false
            referencedRelation: "answers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_accepted_answer_fk"
            columns: ["accepted_answer_id"]
            isOneToOne: false
            referencedRelation: "answers_with_votes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubts_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_reveals_view: {
        Row: {
          created_at: string | null
          id: string | null
          listing_id: string | null
          viewer_department: string | null
          viewer_id: string | null
          viewer_name: string | null
          viewer_year: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contact_reveals_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_reveals_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings_browse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_reveals_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_reveals_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      listings_browse: {
        Row: {
          category: string | null
          condition: string | null
          contact_methods: string[] | null
          cost_price: number | null
          created_at: string | null
          description: string | null
          expires_at: string | null
          has_revealed: boolean | null
          id: string | null
          images: string[] | null
          kind: string | null
          owner_avatar_url: string | null
          owner_department: string | null
          owner_id: string | null
          owner_name: string | null
          owner_year: number | null
          pickup_location: string | null
          reason: string | null
          renewal_count: number | null
          rent_price: number | null
          reveal_count: number | null
          selling_price: number | null
          status: string | null
          title: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      resources_with_stats: {
        Row: {
          created_at: string | null
          description: string | null
          has_bookmarked: boolean | null
          has_voted: boolean | null
          id: string | null
          is_hidden: boolean | null
          item_count: number | null
          subject_cycle: string | null
          subject_id: string | null
          subject_name: string | null
          subject_year: number | null
          tags: string[] | null
          title: string | null
          type: string | null
          updated_at: string | null
          uploader_department: string | null
          uploader_id: string | null
          uploader_name: string | null
          uploader_usn: string | null
          uploader_year: number | null
          vote_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "resources_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_uploader_id_fkey"
            columns: ["uploader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_uploader_id_fkey"
            columns: ["uploader_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      students_directory: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          department: string | null
          full_name: string | null
          id: string | null
          looking_for_team: boolean | null
          skills: string[] | null
          skills_search: string | null
          usn: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          department?: string | null
          full_name?: string | null
          id?: string | null
          looking_for_team?: boolean | null
          skills?: string[] | null
          skills_search?: never
          usn?: string | null
          year?: number | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          department?: string | null
          full_name?: string | null
          id?: string | null
          looking_for_team?: boolean | null
          skills?: string[] | null
          skills_search?: never
          usn?: string | null
          year?: number | null
        }
        Relationships: []
      }
      teams_directory: {
        Row: {
          created_at: string | null
          description: string | null
          id: string | null
          looking: boolean | null
          max_size: number | null
          member_count: number | null
          name: string | null
          needed_skills: string[] | null
          owner_avatar_url: string | null
          owner_department: string | null
          owner_id: string | null
          owner_name: string | null
          owner_usn: string | null
          owner_year: number | null
          skills_search: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "teams_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      wanted_browse: {
        Row: {
          accepts: string[] | null
          budget: number | null
          category: string | null
          contact_methods: string[] | null
          created_at: string | null
          description: string | null
          expires_at: string | null
          has_my_offer: boolean | null
          id: string | null
          needed_by: string | null
          offer_count: number | null
          owner_avatar_url: string | null
          owner_department: string | null
          owner_id: string | null
          owner_name: string | null
          owner_year: number | null
          reason: string | null
          status: string | null
          title: string | null
          updated_at: string | null
          urgent: boolean | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "wanted_posts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wanted_posts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "students_directory"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _assert_complete_market_profile: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      _insert_validated_doubt_attachments: {
        Args: {
          p_answer_id: string
          p_attachments: Json
          p_doubt_id: string
          p_user_id: string
        }
        Returns: undefined
      }
      accept_answer: {
        Args: { p_answer_id?: string; p_doubt_id: string }
        Returns: undefined
      }
      cancel_request: { Args: { p_request_id: string }; Returns: undefined }
      clear_expired_listing_images: {
        Args: { p_listing_id: string }
        Returns: string[]
      }
      create_answer: {
        Args: {
          p_attachments?: Json
          p_body?: string
          p_doubt_id: string
          p_parent_id?: string
        }
        Returns: string
      }
      create_doubt: {
        Args: {
          p_attachments?: Json
          p_body: string
          p_category: string
          p_my_approach?: string
          p_problem_url?: string
          p_subject_id?: string
          p_tags?: string[]
          p_title: string
        }
        Returns: string
      }
      create_listing: {
        Args: {
          p_category: string
          p_condition?: string
          p_contact_methods?: string[]
          p_cost_price?: number
          p_description: string
          p_images?: string[]
          p_kind: string
          p_pickup_location?: string
          p_reason?: string
          p_rent_price?: number
          p_selling_price?: number
          p_title: string
        }
        Returns: string
      }
      create_offer: {
        Args: {
          p_contact_methods?: string[]
          p_message?: string
          p_offer_type: string
          p_price?: number
          p_wanted_id: string
        }
        Returns: string
      }
      create_resource_with_items: {
        Args: {
          p_description: string
          p_items: Json
          p_subject_id: string
          p_tags: string[]
          p_title: string
          p_type: string
        }
        Returns: string
      }
      create_team: {
        Args: {
          p_description?: string
          p_looking?: boolean
          p_max_size?: number
          p_name: string
          p_needed_skills?: string[]
        }
        Returns: string
      }
      create_wanted: {
        Args: {
          p_accepts?: string[]
          p_budget?: number
          p_category?: string
          p_contact_methods?: string[]
          p_description: string
          p_needed_by?: string
          p_reason?: string
          p_title: string
          p_urgent?: boolean
        }
        Returns: string
      }
      expire_stale_market_posts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      find_similar_doubts: {
        Args: {
          p_category?: string
          p_exclude_id?: string
          p_limit?: number
          p_tags?: string[]
          p_title: string
        }
        Returns: {
          answer_count: number
          category: string
          created_at: string
          has_accepted: boolean
          id: string
          similarity_score: number
          title: string
          vote_count: number
        }[]
      }
      find_similar_listings: {
        Args: { p_category?: string; p_limit?: number; p_title: string }
        Returns: {
          category: string
          condition: string
          id: string
          kind: string
          rent_price: number
          selling_price: number
          similarity_score: number
          title: string
        }[]
      }
      get_for_you_feed: {
        Args: {
          p_category?: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_subject_id?: string
          p_tag?: string
        }
        Returns: {
          accepted_answer_id: string
          answer_count: number
          attachment_count: number
          author_avatar_url: string
          author_department: string
          author_id: string
          author_name: string
          author_year: number
          body: string
          category: string
          created_at: string
          first_image_path: string
          has_accepted: boolean
          has_my_answer: boolean
          id: string
          is_deleted: boolean
          last_activity_at: string
          match_reason: string
          my_approach: string
          my_vote: boolean
          problem_url: string
          relevance_score: number
          subject_cycle: string
          subject_id: string
          subject_name: string
          subject_year: number
          tags: string[]
          tags_text: string
          title: string
          updated_at: string
          vote_count: number
        }[]
      }
      get_offers_for_wanted: {
        Args: { p_wanted_id: string }
        Returns: {
          available_methods: string[]
          contact_methods: string[]
          contact_notice: string
          created_at: string
          id: string
          message: string
          offer_type: string
          price: number
          responder_avatar_url: string
          responder_department: string
          responder_email: string
          responder_id: string
          responder_name: string
          responder_phone: string
          responder_year: number
          wanted_id: string
        }[]
      }
      get_team_member_contacts: {
        Args: { p_team_id: string }
        Returns: {
          email: string
          user_id: string
        }[]
      }
      leave_team: { Args: { p_team_id: string }; Returns: undefined }
      remove_member: {
        Args: { p_member_id: string; p_team_id: string }
        Returns: undefined
      }
      renew_listing: { Args: { p_listing_id: string }; Returns: string }
      report_content: {
        Args: { p_reason: string; p_target_id: string; p_target_type: string }
        Returns: string
      }
      respond_to_request: {
        Args: { p_action: string; p_request_id: string }
        Returns: undefined
      }
      reveal_listing_contact: { Args: { p_listing_id: string }; Returns: Json }
      send_team_invite: {
        Args: { p_message?: string; p_student_id: string; p_team_id: string }
        Returns: string
      }
      send_team_request: {
        Args: { p_message?: string; p_team_id: string }
        Returns: string
      }
      soft_delete_answer: { Args: { p_answer_id: string }; Returns: string[] }
      soft_delete_doubt: { Args: { p_doubt_id: string }; Returns: string[] }
      toggle_vote: {
        Args: { p_target_id: string; p_target_type: string }
        Returns: Json
      }
      transfer_ownership: {
        Args: { p_new_owner_id: string; p_team_id: string }
        Returns: undefined
      }
      update_listing_status: {
        Args: { p_listing_id: string; p_status: string }
        Returns: string[]
      }
      update_resource_with_items: {
        Args: {
          p_description: string
          p_items: Json
          p_resource_id: string
          p_subject_id: string
          p_tags: string[]
          p_title: string
          p_type: string
        }
        Returns: string
      }
      update_wanted_status: {
        Args: { p_status: string; p_wanted_id: string }
        Returns: undefined
      }
      withdraw_offer: { Args: { p_offer_id: string }; Returns: undefined }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
