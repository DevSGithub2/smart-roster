// [BACKEND · generated TypeScript types of the database]
// What: TypeScript types for every table, column and enum, generated from the live Supabase schema
//       by 'npm run db:types'.
// Why:  TypeScript catches a wrong table or column name before the app runs. Generated: rerunning
//       db:types replaces this file (and this comment).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      activity_log: {
        Row: {
          created_at: string;
          detail: string | null;
          id: string;
          kind: string;
          month: string | null;
          read_at: string | null;
          title: string;
          tone: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          detail?: string | null;
          id?: string;
          kind: string;
          month?: string | null;
          read_at?: string | null;
          title: string;
          tone?: string;
        };
        Update: {
          created_at?: string;
          detail?: string | null;
          id?: string;
          kind?: string;
          month?: string | null;
          read_at?: string | null;
          title?: string;
          tone?: string;
        };
        Relationships: [];
      };
      assignments: {
        Row: {
          brand_process_id: string;
          created_at: string;
          employee_id: string;
          id: string;
          kind: Database["public"]["Enums"]["assignment_kind"];
        };
        ComputedFields: never;
        Insert: {
          brand_process_id: string;
          created_at?: string;
          employee_id: string;
          id?: string;
          kind?: Database["public"]["Enums"]["assignment_kind"];
        };
        Update: {
          brand_process_id?: string;
          created_at?: string;
          employee_id?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["assignment_kind"];
        };
        Relationships: [
          {
            foreignKeyName: "assignments_brand_process_id_fkey";
            columns: ["brand_process_id"];
            isOneToOne: false;
            referencedRelation: "brand_processes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assignments_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
        ];
      };
      availability: {
        Row: {
          available: boolean;
          created_at: string;
          date: string;
          employee_id: string;
          id: string;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          available?: boolean;
          created_at?: string;
          date: string;
          employee_id: string;
          id?: string;
          note?: string | null;
        };
        Update: {
          available?: boolean;
          created_at?: string;
          date?: string;
          employee_id?: string;
          id?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "availability_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_processes: {
        Row: {
          active: boolean;
          brand_id: string;
          calendar_rule: Database["public"]["Enums"]["calendar_rule"];
          created_at: string;
          custom_days: Database["public"]["Enums"]["weekday"][] | null;
          custom_holidays_off: boolean;
          day_rules: NonNullable<Json>;
          id: string;
          min_staff: number;
          process_id: string;
          shift: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          brand_id: string;
          calendar_rule?: Database["public"]["Enums"]["calendar_rule"];
          created_at?: string;
          custom_days?: Database["public"]["Enums"]["weekday"][] | null;
          custom_holidays_off?: boolean;
          day_rules?: NonNullable<Json>;
          id?: string;
          min_staff?: number;
          process_id: string;
          shift?: string;
        };
        Update: {
          active?: boolean;
          brand_id?: string;
          calendar_rule?: Database["public"]["Enums"]["calendar_rule"];
          created_at?: string;
          custom_days?: Database["public"]["Enums"]["weekday"][] | null;
          custom_holidays_off?: boolean;
          day_rules?: NonNullable<Json>;
          id?: string;
          min_staff?: number;
          process_id?: string;
          shift?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brand_processes_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "brand_processes_process_id_fkey";
            columns: ["process_id"];
            isOneToOne: false;
            referencedRelation: "processes";
            referencedColumns: ["id"];
          },
        ];
      };
      brands: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          name: string;
          pod_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name: string;
          pod_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name?: string;
          pod_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brands_pod_id_fkey";
            columns: ["pod_id"];
            isOneToOne: false;
            referencedRelation: "pods";
            referencedColumns: ["id"];
          },
        ];
      };
      comp_offs: {
        Row: {
          created_at: string;
          earned_on: string;
          employee_id: string;
          id: string;
          leave_id: string | null;
          reason: string | null;
          roster_id: string | null;
          used_on: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          earned_on: string;
          employee_id: string;
          id?: string;
          leave_id?: string | null;
          reason?: string | null;
          roster_id?: string | null;
          used_on?: string | null;
        };
        Update: {
          created_at?: string;
          earned_on?: string;
          employee_id?: string;
          id?: string;
          leave_id?: string | null;
          reason?: string | null;
          roster_id?: string | null;
          used_on?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "comp_offs_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comp_offs_leave_id_fkey";
            columns: ["leave_id"];
            isOneToOne: false;
            referencedRelation: "leaves";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comp_offs_roster_id_fkey";
            columns: ["roster_id"];
            isOneToOne: false;
            referencedRelation: "rosters";
            referencedColumns: ["id"];
          },
        ];
      };
      company_settings: {
        Row: {
          id: boolean;
          max_consecutive_work_days: number;
        };
        ComputedFields: never;
        Insert: {
          id?: boolean;
          max_consecutive_work_days?: number;
        };
        Update: {
          id?: boolean;
          max_consecutive_work_days?: number;
        };
        Relationships: [];
      };
      conflicts: {
        Row: {
          brand_process_id: string | null;
          created_at: string;
          date: string;
          employee_id: string | null;
          id: string;
          message: string;
          roster_id: string;
          severity: Database["public"]["Enums"]["conflict_severity"];
          suggestion: Json | null;
          type: Database["public"]["Enums"]["conflict_type"];
        };
        ComputedFields: never;
        Insert: {
          brand_process_id?: string | null;
          created_at?: string;
          date: string;
          employee_id?: string | null;
          id?: string;
          message: string;
          roster_id: string;
          severity: Database["public"]["Enums"]["conflict_severity"];
          suggestion?: Json | null;
          type: Database["public"]["Enums"]["conflict_type"];
        };
        Update: {
          brand_process_id?: string | null;
          created_at?: string;
          date?: string;
          employee_id?: string | null;
          id?: string;
          message?: string;
          roster_id?: string;
          severity?: Database["public"]["Enums"]["conflict_severity"];
          suggestion?: Json | null;
          type?: Database["public"]["Enums"]["conflict_type"];
        };
        Relationships: [
          {
            foreignKeyName: "conflicts_brand_process_id_fkey";
            columns: ["brand_process_id"];
            isOneToOne: false;
            referencedRelation: "brand_processes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conflicts_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conflicts_roster_id_fkey";
            columns: ["roster_id"];
            isOneToOne: false;
            referencedRelation: "rosters";
            referencedColumns: ["id"];
          },
        ];
      };
      coverage_overrides: {
        Row: {
          brand_process_id: string;
          created_at: string;
          date: string;
          id: string;
          min_staff: number;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          brand_process_id: string;
          created_at?: string;
          date: string;
          id?: string;
          min_staff: number;
          note?: string | null;
        };
        Update: {
          brand_process_id?: string;
          created_at?: string;
          date?: string;
          id?: string;
          min_staff?: number;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "coverage_overrides_brand_process_id_fkey";
            columns: ["brand_process_id"];
            isOneToOne: false;
            referencedRelation: "brand_processes";
            referencedColumns: ["id"];
          },
        ];
      };
      employees: {
        Row: {
          active: boolean;
          created_at: string;
          email: string | null;
          id: string;
          max_brand_processes_per_day: number;
          name: string;
          pod_id: string;
          preferred_off_days: Database["public"]["Enums"]["weekday"][];
          role: Database["public"]["Enums"]["employee_role"];
          weekly_off_count: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          email?: string | null;
          id?: string;
          max_brand_processes_per_day?: number;
          name: string;
          pod_id: string;
          preferred_off_days?: Database["public"]["Enums"]["weekday"][];
          role?: Database["public"]["Enums"]["employee_role"];
          weekly_off_count?: number;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          email?: string | null;
          id?: string;
          max_brand_processes_per_day?: number;
          name?: string;
          pod_id?: string;
          preferred_off_days?: Database["public"]["Enums"]["weekday"][];
          role?: Database["public"]["Enums"]["employee_role"];
          weekly_off_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "employees_pod_id_fkey";
            columns: ["pod_id"];
            isOneToOne: false;
            referencedRelation: "pods";
            referencedColumns: ["id"];
          },
        ];
      };
      holidays: {
        Row: {
          created_at: string;
          date: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          date?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      leaves: {
        Row: {
          created_at: string;
          employee_id: string;
          end_date: string;
          id: string;
          reason: string | null;
          start_date: string;
          status: Database["public"]["Enums"]["leave_status"];
          type: Database["public"]["Enums"]["leave_type"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          employee_id: string;
          end_date: string;
          id?: string;
          reason?: string | null;
          start_date: string;
          status?: Database["public"]["Enums"]["leave_status"];
          type?: Database["public"]["Enums"]["leave_type"];
        };
        Update: {
          created_at?: string;
          employee_id?: string;
          end_date?: string;
          id?: string;
          reason?: string | null;
          start_date?: string;
          status?: Database["public"]["Enums"]["leave_status"];
          type?: Database["public"]["Enums"]["leave_type"];
        };
        Relationships: [
          {
            foreignKeyName: "leaves_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
        ];
      };
      pods: {
        Row: {
          created_at: string;
          id: string;
          lead_employee_id: string | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          lead_employee_id?: string | null;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          lead_employee_id?: string | null;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pods_lead_employee_id_fkey";
            columns: ["lead_employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
        ];
      };
      processes: {
        Row: {
          code: string;
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      roster_entries: {
        Row: {
          brand_process_ids: string[];
          date: string;
          employee_id: string;
          id: string;
          is_manual_override: boolean;
          note: string | null;
          roster_id: string;
          status: Database["public"]["Enums"]["entry_status"];
        };
        ComputedFields: never;
        Insert: {
          brand_process_ids?: string[];
          date: string;
          employee_id: string;
          id?: string;
          is_manual_override?: boolean;
          note?: string | null;
          roster_id: string;
          status: Database["public"]["Enums"]["entry_status"];
        };
        Update: {
          brand_process_ids?: string[];
          date?: string;
          employee_id?: string;
          id?: string;
          is_manual_override?: boolean;
          note?: string | null;
          roster_id?: string;
          status?: Database["public"]["Enums"]["entry_status"];
        };
        Relationships: [
          {
            foreignKeyName: "roster_entries_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "roster_entries_roster_id_fkey";
            columns: ["roster_id"];
            isOneToOne: false;
            referencedRelation: "rosters";
            referencedColumns: ["id"];
          },
        ];
      };
      rosters: {
        Row: {
          generated_at: string;
          id: string;
          month: string;
          published_at: string | null;
          published_with_errors: boolean;
          status: Database["public"]["Enums"]["roster_status"];
          version: number;
        };
        ComputedFields: never;
        Insert: {
          generated_at?: string;
          id?: string;
          month: string;
          published_at?: string | null;
          published_with_errors?: boolean;
          status?: Database["public"]["Enums"]["roster_status"];
          version?: number;
        };
        Update: {
          generated_at?: string;
          id?: string;
          month?: string;
          published_at?: string | null;
          published_with_errors?: boolean;
          status?: Database["public"]["Enums"]["roster_status"];
          version?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      publish_roster: {
        Args: { p_comp_offs: Json; p_conflicts: Json; p_roster_id: string; p_with_errors: boolean };
        Returns: undefined;
      };
      replace_roster_conflicts: {
        Args: { p_conflicts: Json; p_roster_id: string };
        Returns: undefined;
      };
      reset_demo_data: { Args: { payload: Json }; Returns: undefined };
      save_manual_edit: {
        Args: { p_conflicts: Json; p_entry: Json; p_expected_version: number; p_roster_id: string };
        Returns: number;
      };
      save_roster_draft: {
        Args: { p_conflicts: Json; p_entries: Json; p_month: string };
        Returns: string;
      };
    };
    Enums: {
      assignment_kind: "primary" | "backup";
      calendar_rule: "ALL_DAYS" | "HOLIDAYS_OFF" | "SUNDAYS_AND_HOLIDAYS_OFF" | "CUSTOM";
      conflict_severity: "error" | "warning";
      conflict_type:
        | "NO_COVERAGE"
        | "UNDER_MIN_STAFF"
        | "OVER_CAPACITY"
        | "SHIFT_CLASH"
        | "OFF_OR_LEAVE_ON_REQUIRED_DAY"
        | "PREFERENCE_VIOLATED"
        | "MULTI_BRAND_GAP"
        | "WEEKLY_OFF_MISSING"
        | "TOO_MANY_CONSECUTIVE_DAYS";
      employee_role: "agent" | "pod_lead" | "floater";
      entry_status: "WORK" | "WEEKLY_OFF" | "LEAVE" | "COMP_OFF" | "HOLIDAY" | "UNAVAILABLE";
      leave_status: "pending" | "approved" | "rejected";
      leave_type: "planned" | "sick" | "comp_off";
      roster_status: "draft" | "published";
      weekday: "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      assignment_kind: ["primary", "backup"],
      calendar_rule: ["ALL_DAYS", "HOLIDAYS_OFF", "SUNDAYS_AND_HOLIDAYS_OFF", "CUSTOM"],
      conflict_severity: ["error", "warning"],
      conflict_type: [
        "NO_COVERAGE",
        "UNDER_MIN_STAFF",
        "OVER_CAPACITY",
        "SHIFT_CLASH",
        "OFF_OR_LEAVE_ON_REQUIRED_DAY",
        "PREFERENCE_VIOLATED",
        "MULTI_BRAND_GAP",
        "WEEKLY_OFF_MISSING",
        "TOO_MANY_CONSECUTIVE_DAYS",
      ],
      employee_role: ["agent", "pod_lead", "floater"],
      entry_status: ["WORK", "WEEKLY_OFF", "LEAVE", "COMP_OFF", "HOLIDAY", "UNAVAILABLE"],
      leave_status: ["pending", "approved", "rejected"],
      leave_type: ["planned", "sick", "comp_off"],
      roster_status: ["draft", "published"],
      weekday: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
    },
  },
} as const;
