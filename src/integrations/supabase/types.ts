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
      activity: {
        Row: {
          actor: string
          created_at: string
          id: string
          text: string
          type: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          created_at?: string
          id?: string
          text: string
          type?: string
        }
        Update: {
          actor?: string
          created_at?: string
          id?: string
          text?: string
          type?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          currency: string
          date_format: string
          id: boolean
          items_per_page: number
          notifications: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          currency?: string
          date_format?: string
          id?: boolean
          items_per_page?: number
          notifications?: NonNullable<Json>
        }
        Update: {
          currency?: string
          date_format?: string
          id?: boolean
          items_per_page?: number
          notifications?: NonNullable<Json>
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          from_name: string
          id: string
          status: string
          title: string
          to_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_name?: string
          id?: string
          status?: string
          title: string
          to_user_id: string
        }
        Update: {
          created_at?: string
          from_name?: string
          id?: string
          status?: string
          title?: string
          to_user_id?: string
        }
        Relationships: []
      }
      payment_notes: {
        Row: {
          by_id: string
          by_name: string
          created_at: string
          id: string
          kind: string
          payment_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          by_id: string
          by_name?: string
          created_at?: string
          id?: string
          kind?: string
          payment_id: string
          text: string
        }
        Update: {
          by_id?: string
          by_name?: string
          created_at?: string
          id?: string
          kind?: string
          payment_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_notes_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_nudges: {
        Row: {
          by_id: string
          created_at: string
          id: string
          payment_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          by_id: string
          created_at?: string
          id?: string
          payment_id: string
          type: string
        }
        Update: {
          by_id?: string
          created_at?: string
          id?: string
          payment_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_nudges_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          due_date: string | null
          id: string
          invoice_image_name: string
          invoice_image_path: string | null
          invoice_number: string
          notes: string
          owner_id: string
          owner_name: string
          payment_type: string
          postponed_until: string | null
          project_name: string
          request_description: string
          request_no: number
          request_ref: string
          request_title: string
          status: string
          supplier_id: string
          supplier_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          due_date?: string | null
          id?: string
          invoice_image_name?: string
          invoice_image_path?: string | null
          invoice_number?: string
          notes?: string
          owner_id: string
          owner_name?: string
          payment_type: string
          postponed_until?: string | null
          project_name: string
          request_description?: string
          request_no?: number
          request_ref?: string
          request_title?: string
          status?: string
          supplier_id: string
          supplier_name?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string | null
          id?: string
          invoice_image_name?: string
          invoice_image_path?: string | null
          invoice_number?: string
          notes?: string
          owner_id?: string
          owner_name?: string
          payment_type?: string
          postponed_until?: string | null
          project_name?: string
          request_description?: string
          request_no?: number
          request_ref?: string
          request_title?: string
          status?: string
          supplier_id?: string
          supplier_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          supplier_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id: string
          name: string
          supplier_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          supplier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_notes: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string
          supplier_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note: string
          supplier_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_notes_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          bank_name: string
          contact_number: string
          created_at: string
          created_by: string | null
          iban_number: string
          id: string
          supplier_address: string
          supplier_email: string
          supplier_name: string
          tax_number: string
        }
        ComputedFields: never
        Insert: {
          bank_name: string
          contact_number?: string
          created_at?: string
          created_by?: string | null
          iban_number: string
          id?: string
          supplier_address?: string
          supplier_email?: string
          supplier_name: string
          tax_number: string
        }
        Update: {
          bank_name?: string
          contact_number?: string
          created_at?: string
          created_by?: string | null
          iban_number?: string
          id?: string
          supplier_address?: string
          supplier_email?: string
          supplier_name?: string
          tax_number?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _actor_email: { Args: Record<PropertyKey, never>; Returns: string }
      _actor_name: { Args: Record<PropertyKey, never>; Returns: string }
      _notify_payment_owner: {
        Args: { _owner: string; _supplier: string; _title: string }
        Returns: undefined
      }
      _notify_roles: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _title: string
        }
        Returns: undefined
      }
      can_review: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      log_login: { Args: Record<PropertyKey, never>; Returns: undefined }
      my_supplier_id: { Args: Record<PropertyKey, never>; Returns: string }
      payment_stats: {
        Args: { _supplier_id?: string }
        Returns: {
          accepted: number
          accepted_amount: number
          cancel: number
          pending: number
          pending_amount: number
          total: number
          total_amount: number
        }[]
      }
      supplier_bank_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          bank_name: string
          suppliers: number
        }[]
      }
    }
    Enums: {
      app_role: "superuser" | "admin" | "approver" | "user"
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
    Enums: {
      app_role: ["superuser", "admin", "approver", "user"],
    },
  },
} as const
