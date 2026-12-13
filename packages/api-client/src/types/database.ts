export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      collaborator_raffles: {
        Row: {
          collaborator_id: string;
          created_at: string;
          deleted_at: string | null;
          id: string;
          raffle_id: string;
          updated_at: string;
        };
        Insert: {
          collaborator_id: string;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          raffle_id: string;
          updated_at?: string;
        };
        Update: {
          collaborator_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          raffle_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'collaborator_raffles_collaborator_id_fkey';
            columns: ['collaborator_id'];
            isOneToOne: false;
            referencedRelation: 'collaborators';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'collaborator_raffles_raffle_id_fkey';
            columns: ['raffle_id'];
            isOneToOne: false;
            referencedRelation: 'raffles';
            referencedColumns: ['id'];
          },
        ];
      };
      collaborators: {
        Row: {
          color: string;
          created_at: string;
          deleted_at: string | null;
          email: string | null;
          id: string;
          is_active: boolean;
          name: string;
          notes: string | null;
          owner_id: string | null;
          phone: string | null;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          color?: string;
          created_at?: string;
          deleted_at?: string | null;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          notes?: string | null;
          owner_id?: string | null;
          phone?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          color?: string;
          created_at?: string;
          deleted_at?: string | null;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          notes?: string | null;
          owner_id?: string | null;
          phone?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      participants: {
        Row: {
          address: string | null;
          city: string | null;
          created_at: string;
          deleted_at: string | null;
          document: string | null;
          email: string | null;
          full_name: string;
          id: string;
          notes: string | null;
          owner_id: string | null;
          phone: string;
          updated_at: string;
        };
        Insert: {
          address?: string | null;
          city?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          document?: string | null;
          email?: string | null;
          full_name: string;
          id?: string;
          notes?: string | null;
          owner_id?: string | null;
          phone: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          city?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          document?: string | null;
          email?: string | null;
          full_name?: string;
          id?: string;
          notes?: string | null;
          owner_id?: string | null;
          phone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          deleted_at: string | null;
          full_name: string;
          id: string;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          full_name: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          full_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      raffles: {
        Row: {
          closed_at: string | null;
          cover_image: string | null;
          created_at: string;
          deleted_at: string | null;
          description: string;
          draw_date: string;
          id: string;
          lottery_name: string | null;
          lottery_result: string | null;
          lottery_result_at: string | null;
          lottery_result_url: string | null;
          organization_id: string | null;
          owner_id: string | null;
          prize: string;
          public_slug: string;
          publish_at: string | null;
          starting_number: number;
          status: Database['public']['Enums']['raffle_status'];
          ticket_price: number;
          title: string;
          total_tickets: number;
          updated_at: string;
          winner_ticket_id: string | null;
        };
        Insert: {
          closed_at?: string | null;
          cover_image?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          description?: string;
          draw_date: string;
          id?: string;
          lottery_name?: string | null;
          lottery_result?: string | null;
          lottery_result_at?: string | null;
          lottery_result_url?: string | null;
          organization_id?: string | null;
          owner_id?: string | null;
          prize?: string;
          public_slug: string;
          publish_at?: string | null;
          starting_number?: number;
          status?: Database['public']['Enums']['raffle_status'];
          ticket_price?: number;
          title: string;
          total_tickets: number;
          updated_at?: string;
          winner_ticket_id?: string | null;
        };
        Update: {
          closed_at?: string | null;
          cover_image?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          description?: string;
          draw_date?: string;
          id?: string;
          lottery_name?: string | null;
          lottery_result?: string | null;
          lottery_result_at?: string | null;
          lottery_result_url?: string | null;
          organization_id?: string | null;
          owner_id?: string | null;
          prize?: string;
          public_slug?: string;
          publish_at?: string | null;
          starting_number?: number;
          status?: Database['public']['Enums']['raffle_status'];
          ticket_price?: number;
          title?: string;
          total_tickets?: number;
          updated_at?: string;
          winner_ticket_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'raffles_winner_ticket_id_fkey';
            columns: ['winner_ticket_id'];
            isOneToOne: false;
            referencedRelation: 'tickets';
            referencedColumns: ['id'];
          },
        ];
      };
      rate_limits: {
        Row: {
          bucket: string;
          client_key: string;
          hits: number;
          window_start: string;
        };
        Insert: {
          bucket: string;
          client_key: string;
          hits?: number;
          window_start: string;
        };
        Update: {
          bucket?: string;
          client_key?: string;
          hits?: number;
          window_start?: string;
        };
        Relationships: [];
      };
      tickets: {
        Row: {
          collaborator_id: string | null;
          created_at: string;
          deleted_at: string | null;
          expires_at: string | null;
          id: string;
          number: number;
          owner_id: string | null;
          participant_id: string | null;
          raffle_id: string;
          reserved_at: string | null;
          sold_at: string | null;
          status: Database['public']['Enums']['ticket_status'];
          updated_at: string;
          winner_at: string | null;
        };
        Insert: {
          collaborator_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          expires_at?: string | null;
          id?: string;
          number: number;
          owner_id?: string | null;
          participant_id?: string | null;
          raffle_id: string;
          reserved_at?: string | null;
          sold_at?: string | null;
          status?: Database['public']['Enums']['ticket_status'];
          updated_at?: string;
          winner_at?: string | null;
        };
        Update: {
          collaborator_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          expires_at?: string | null;
          id?: string;
          number?: number;
          owner_id?: string | null;
          participant_id?: string | null;
          raffle_id?: string;
          reserved_at?: string | null;
          sold_at?: string | null;
          status?: Database['public']['Enums']['ticket_status'];
          updated_at?: string;
          winner_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'tickets_collaborator_id_fkey';
            columns: ['collaborator_id'];
            isOneToOne: false;
            referencedRelation: 'collaborators';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tickets_participant_id_fkey';
            columns: ['participant_id'];
            isOneToOne: false;
            referencedRelation: 'participants';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tickets_raffle_id_fkey';
            columns: ['raffle_id'];
            isOneToOne: false;
            referencedRelation: 'raffles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      analytics_collaborators: {
        Args: {
          p_collaborator_id?: string;
          p_end_date?: string;
          p_page?: number;
          p_page_size?: number;
          p_raffle_id?: string;
          p_start_date?: string;
        };
        Returns: Json;
      };
      analytics_dashboard: {
        Args: {
          p_collaborator_id?: string;
          p_end_date?: string;
          p_raffle_id?: string;
          p_start_date?: string;
          p_status?: Database['public']['Enums']['ticket_status'];
        };
        Returns: Json;
      };
      analytics_participants: {
        Args: {
          p_collaborator_id?: string;
          p_end_date?: string;
          p_page?: number;
          p_page_size?: number;
          p_raffle_id?: string;
          p_start_date?: string;
        };
        Returns: Json;
      };
      analytics_raffle_detail: { Args: { p_raffle_id: string }; Returns: Json };
      analytics_raffles: {
        Args: {
          p_collaborator_id?: string;
          p_end_date?: string;
          p_page?: number;
          p_page_size?: number;
          p_raffle_id?: string;
          p_raffle_status?: Database['public']['Enums']['raffle_status'];
          p_start_date?: string;
        };
        Returns: Json;
      };
      analytics_sales: {
        Args: {
          p_collaborator_id?: string;
          p_end_date?: string;
          p_raffle_id?: string;
          p_start_date?: string;
        };
        Returns: Json;
      };
      assign_ticket_participant: {
        Args: { p_participant_id: string; p_ticket_id: string };
        Returns: Json;
      };
      cancel_ticket_reservation: {
        Args: { p_ticket_id: string };
        Returns: Json;
      };
      create_collaborator: {
        Args: {
          p_color?: string;
          p_email?: string;
          p_is_active?: boolean;
          p_name: string;
          p_notes?: string;
          p_phone?: string;
          p_raffle_ids: string[];
        };
        Returns: Json;
      };
      create_participant: {
        Args: {
          p_address?: string;
          p_city?: string;
          p_document?: string;
          p_email?: string;
          p_full_name: string;
          p_notes?: string;
          p_phone: string;
        };
        Returns: Json;
      };
      create_raffle: {
        Args: {
          p_description?: string;
          p_draw_date: string;
          p_lottery_name?: string;
          p_prize?: string;
          p_publish_at?: string;
          p_starting_number?: number;
          p_ticket_price?: number;
          p_title: string;
          p_total_tickets: number;
        };
        Returns: Json;
      };
      dashboard_overview: { Args: never; Returns: Json };
      delete_collaborator: {
        Args: { p_collaborator_id: string };
        Returns: Json;
      };
      delete_participant: { Args: { p_participant_id: string }; Returns: Json };
      delete_raffle: { Args: { p_raffle_id: string }; Returns: Json };
      generate_tickets: { Args: { p_raffle_id: string }; Returns: Json };
      get_collaborator: { Args: { p_collaborator_id: string }; Returns: Json };
      get_me: { Args: never; Returns: Json };
      get_participant: { Args: { p_participant_id: string }; Returns: Json };
      get_public_raffle: { Args: { p_slug: string }; Returns: Json };
      get_referral_raffles: {
        Args: { p_collaborator_id: string };
        Returns: Json;
      };
      health: { Args: never; Returns: Json };
      list_collaborators: {
        Args: {
          p_is_active?: boolean;
          p_order?: string;
          p_page?: number;
          p_page_size?: number;
          p_raffle_id?: string;
          p_search?: string;
          p_sort?: string;
        };
        Returns: Json;
      };
      list_participants: {
        Args: { p_page?: number; p_page_size?: number; p_search?: string };
        Returns: Json;
      };
      list_public_collaborators: { Args: { p_slug: string }; Returns: Json };
      list_public_tickets: {
        Args: { p_page?: number; p_page_size?: number; p_slug: string };
        Returns: Json;
      };
      list_raffle_collaborators: {
        Args: { p_active_only?: boolean; p_raffle_id: string };
        Returns: Json;
      };
      mark_ticket_paid: { Args: { p_ticket_id: string }; Returns: Json };
      public_reserve: {
        Args: {
          p_collaborator_id: string;
          p_document?: string;
          p_email?: string;
          p_full_name: string;
          p_phone: string;
          p_slug: string;
          p_ticket_number: number;
        };
        Returns: Json;
      };
      publish_raffle: { Args: { p_raffle_id: string }; Returns: Json };
      raffle_collaborator_stats: {
        Args: { p_raffle_id: string };
        Returns: Json;
      };
      register_lottery_result: {
        Args: { p_raffle_id: string; p_result: string; p_source_url?: string };
        Returns: Json;
      };
      register_winner: {
        Args: { p_raffle_id: string; p_ticket_number: number };
        Returns: Json;
      };
      reserve_ticket: {
        Args: {
          p_collaborator_id?: string;
          p_participant_id?: string;
          p_ticket_id: string;
        };
        Returns: Json;
      };
      set_collaborator_active: {
        Args: { p_collaborator_id: string; p_is_active: boolean };
        Returns: Json;
      };
      set_raffle_collaborators: {
        Args: { p_collaborator_ids: string[]; p_raffle_id: string };
        Returns: Json;
      };
      set_raffle_cover: {
        Args: { p_cover_image?: string; p_raffle_id: string };
        Returns: Json;
      };
      set_ticket_collaborator: {
        Args: { p_collaborator_id?: string; p_ticket_id: string };
        Returns: Json;
      };
      unassign_ticket_participant: {
        Args: { p_ticket_id: string };
        Returns: Json;
      };
      update_collaborator: {
        Args: {
          p_collaborator_id: string;
          p_color?: string;
          p_email?: string;
          p_is_active?: boolean;
          p_name?: string;
          p_notes?: string;
          p_phone?: string;
          p_raffle_ids?: string[];
        };
        Returns: Json;
      };
      update_participant: {
        Args: {
          p_address?: string;
          p_city?: string;
          p_document?: string;
          p_email?: string;
          p_full_name?: string;
          p_notes?: string;
          p_participant_id: string;
          p_phone?: string;
        };
        Returns: Json;
      };
      update_raffle: {
        Args: {
          p_description?: string;
          p_draw_date?: string;
          p_lottery_name?: string;
          p_prize?: string;
          p_publish_at?: string;
          p_raffle_id: string;
          p_ticket_price?: number;
          p_title?: string;
          p_total_tickets?: number;
        };
        Returns: Json;
      };
    };
    Enums: {
      raffle_status: 'draft' | 'published' | 'closed' | 'archived';
      ticket_status: 'available' | 'reserved' | 'paid' | 'cancelled' | 'winner';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      raffle_status: ['draft', 'published', 'closed', 'archived'],
      ticket_status: ['available', 'reserved', 'paid', 'cancelled', 'winner'],
    },
  },
} as const;
