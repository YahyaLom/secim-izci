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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      aday_oylari: {
        Row: {
          aday_id: string
          created_at: string
          id: string
          oy_sayisi: number
          sandik_id: string
          secim_turu: Database["public"]["Enums"]["secim_turu"]
        }
        Insert: {
          aday_id: string
          created_at?: string
          id?: string
          oy_sayisi?: number
          sandik_id: string
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
        }
        Update: {
          aday_id?: string
          created_at?: string
          id?: string
          oy_sayisi?: number
          sandik_id?: string
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
        }
        Relationships: [
          {
            foreignKeyName: "aday_oylari_aday_id_fkey"
            columns: ["aday_id"]
            isOneToOne: false
            referencedRelation: "adaylar"
            referencedColumns: ["id"]
          },
        ]
      }
      aday_partileri: {
        Row: {
          aday_id: string
          created_at: string
          id: string
          parti_id: string
        }
        Insert: {
          aday_id: string
          created_at?: string
          id?: string
          parti_id: string
        }
        Update: {
          aday_id?: string
          created_at?: string
          id?: string
          parti_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aday_partileri_aday_id_fkey"
            columns: ["aday_id"]
            isOneToOne: false
            referencedRelation: "adaylar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aday_partileri_parti_id_fkey"
            columns: ["parti_id"]
            isOneToOne: false
            referencedRelation: "partiler"
            referencedColumns: ["id"]
          },
        ]
      }
      adaylar: {
        Row: {
          ad: string
          bagimsiz: boolean
          bolge_id: string | null
          created_at: string
          foto_url: string | null
          id: string
          il_id: string | null
          ittifak_id: string | null
          renk: string | null
          secim_turu: Database["public"]["Enums"]["secim_turu"]
          sira: number | null
        }
        Insert: {
          ad: string
          bagimsiz?: boolean
          bolge_id?: string | null
          created_at?: string
          foto_url?: string | null
          id?: string
          il_id?: string | null
          ittifak_id?: string | null
          renk?: string | null
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
          sira?: number | null
        }
        Update: {
          ad?: string
          bagimsiz?: boolean
          bolge_id?: string | null
          created_at?: string
          foto_url?: string | null
          id?: string
          il_id?: string | null
          ittifak_id?: string | null
          renk?: string | null
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
          sira?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "adaylar_bolge_id_fkey"
            columns: ["bolge_id"]
            isOneToOne: false
            referencedRelation: "secim_bolgeleri"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adaylar_il_id_fkey"
            columns: ["il_id"]
            isOneToOne: false
            referencedRelation: "iller"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adaylar_ittifak_id_fkey"
            columns: ["ittifak_id"]
            isOneToOne: false
            referencedRelation: "ittifaklar"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          active_mode: Database["public"]["Enums"]["app_mode"]
          aktif_marka: string
          genel_enabled: boolean
          id: boolean
          updated_at: string
          yerel_enabled: boolean
        }
        Insert: {
          active_mode?: Database["public"]["Enums"]["app_mode"]
          aktif_marka?: string
          genel_enabled?: boolean
          id?: boolean
          updated_at?: string
          yerel_enabled?: boolean
        }
        Update: {
          active_mode?: Database["public"]["Enums"]["app_mode"]
          aktif_marka?: string
          genel_enabled?: boolean
          id?: boolean
          updated_at?: string
          yerel_enabled?: boolean
        }
        Relationships: []
      }
      belediye_adaylari: {
        Row: {
          ad: string
          bagimsiz: boolean
          created_at: string
          foto_url: string | null
          id: string
          il_id: string | null
          ilce_id: string | null
          parti_id: string | null
          secim_turu: Database["public"]["Enums"]["secim_turu"]
          updated_at: string
        }
        Insert: {
          ad: string
          bagimsiz?: boolean
          created_at?: string
          foto_url?: string | null
          id?: string
          il_id?: string | null
          ilce_id?: string | null
          parti_id?: string | null
          secim_turu: Database["public"]["Enums"]["secim_turu"]
          updated_at?: string
        }
        Update: {
          ad?: string
          bagimsiz?: boolean
          created_at?: string
          foto_url?: string | null
          id?: string
          il_id?: string | null
          ilce_id?: string | null
          parti_id?: string | null
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
          updated_at?: string
        }
        Relationships: []
      }
      il_admin_iller: {
        Row: {
          created_at: string
          id: string
          il_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          il_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          il_id?: string
          user_id?: string
        }
        Relationships: []
      }
      ilce_bolge: {
        Row: {
          bolge_id: string
          created_at: string
          ilce_id: string
        }
        Insert: {
          bolge_id: string
          created_at?: string
          ilce_id: string
        }
        Update: {
          bolge_id?: string
          created_at?: string
          ilce_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ilce_bolge_bolge_id_fkey"
            columns: ["bolge_id"]
            isOneToOne: false
            referencedRelation: "secim_bolgeleri"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ilce_bolge_ilce_id_fkey"
            columns: ["ilce_id"]
            isOneToOne: true
            referencedRelation: "ilceler"
            referencedColumns: ["id"]
          },
        ]
      }
      ilceler: {
        Row: {
          ad: string
          created_at: string
          id: string
          il_id: string
          nufus: number
        }
        Insert: {
          ad: string
          created_at?: string
          id?: string
          il_id: string
          nufus?: number
        }
        Update: {
          ad?: string
          created_at?: string
          id?: string
          il_id?: string
          nufus?: number
        }
        Relationships: [
          {
            foreignKeyName: "ilceler_il_id_fkey"
            columns: ["il_id"]
            isOneToOne: false
            referencedRelation: "iller"
            referencedColumns: ["id"]
          },
        ]
      }
      iller: {
        Row: {
          ad: string
          buyuksehir: boolean
          created_at: string
          id: string
          milletvekili_sayisi: number
          nufus: number
          plaka: number | null
        }
        Insert: {
          ad: string
          buyuksehir?: boolean
          created_at?: string
          id?: string
          milletvekili_sayisi?: number
          nufus?: number
          plaka?: number | null
        }
        Update: {
          ad?: string
          buyuksehir?: boolean
          created_at?: string
          id?: string
          milletvekili_sayisi?: number
          nufus?: number
          plaka?: number | null
        }
        Relationships: []
      }
      ittifak_oylari: {
        Row: {
          created_at: string
          id: string
          ittifak_id: string
          oy_sayisi: number
          sandik_id: string
          secim_turu: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          ittifak_id: string
          oy_sayisi?: number
          sandik_id: string
          secim_turu?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          ittifak_id?: string
          oy_sayisi?: number
          sandik_id?: string
          secim_turu?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ittifak_oylari_ittifak_id_fkey"
            columns: ["ittifak_id"]
            isOneToOne: false
            referencedRelation: "ittifaklar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ittifak_oylari_sandik_id_fkey"
            columns: ["sandik_id"]
            isOneToOne: false
            referencedRelation: "sandiklar"
            referencedColumns: ["id"]
          },
        ]
      }
      ittifak_partileri: {
        Row: {
          created_at: string
          id: string
          ittifak_id: string
          parti_id: string
          secim_turu: Database["public"]["Enums"]["secim_turu"]
        }
        Insert: {
          created_at?: string
          id?: string
          ittifak_id: string
          parti_id: string
          secim_turu: Database["public"]["Enums"]["secim_turu"]
        }
        Update: {
          created_at?: string
          id?: string
          ittifak_id?: string
          parti_id?: string
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
        }
        Relationships: [
          {
            foreignKeyName: "ittifak_partileri_ittifak_id_fkey"
            columns: ["ittifak_id"]
            isOneToOne: false
            referencedRelation: "ittifaklar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ittifak_partileri_parti_id_fkey"
            columns: ["parti_id"]
            isOneToOne: false
            referencedRelation: "partiler"
            referencedColumns: ["id"]
          },
        ]
      }
      ittifaklar: {
        Row: {
          ad: string
          created_at: string
          id: string
          kisaltma: string | null
          renk: string | null
          secim_turu: Database["public"]["Enums"]["secim_turu"]
        }
        Insert: {
          ad: string
          created_at?: string
          id?: string
          kisaltma?: string | null
          renk?: string | null
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
        }
        Update: {
          ad?: string
          created_at?: string
          id?: string
          kisaltma?: string | null
          renk?: string | null
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
        }
        Relationships: []
      }
      marka_ayarlari: {
        Row: {
          ad: string
          anahtar: string
          created_at: string
          id: string
          kare_logo_url: string | null
          kisa_ad: string
          logo_url: string | null
          renk: string
          sira: number
          updated_at: string
        }
        Insert: {
          ad: string
          anahtar: string
          created_at?: string
          id?: string
          kare_logo_url?: string | null
          kisa_ad: string
          logo_url?: string | null
          renk?: string
          sira?: number
          updated_at?: string
        }
        Update: {
          ad?: string
          anahtar?: string
          created_at?: string
          id?: string
          kare_logo_url?: string | null
          kisa_ad?: string
          logo_url?: string | null
          renk?: string
          sira?: number
          updated_at?: string
        }
        Relationships: []
      }
      meclis_kapasite: {
        Row: {
          created_at: string
          id: string
          il_id: string | null
          ilce_id: string | null
          kontenjan: number
          kontenjan_override: number | null
          manuel: boolean
          secim_turu: Database["public"]["Enums"]["secim_turu"]
          toplam_uye: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          il_id?: string | null
          ilce_id?: string | null
          kontenjan?: number
          kontenjan_override?: number | null
          manuel?: boolean
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
          toplam_uye?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          il_id?: string | null
          ilce_id?: string | null
          kontenjan?: number
          kontenjan_override?: number | null
          manuel?: boolean
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
          toplam_uye?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meclis_kapasite_il_id_fkey"
            columns: ["il_id"]
            isOneToOne: false
            referencedRelation: "iller"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meclis_kapasite_ilce_id_fkey"
            columns: ["ilce_id"]
            isOneToOne: false
            referencedRelation: "ilceler"
            referencedColumns: ["id"]
          },
        ]
      }
      musahit_sandik: {
        Row: {
          created_at: string
          id: string
          sandik_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          sandik_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          sandik_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "musahit_sandik_sandik_id_fkey"
            columns: ["sandik_id"]
            isOneToOne: true
            referencedRelation: "sandiklar"
            referencedColumns: ["id"]
          },
        ]
      }
      musahit_yonetici_okul: {
        Row: {
          created_at: string
          id: string
          okul_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          okul_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          okul_id?: string
          user_id?: string
        }
        Relationships: []
      }
      okullar: {
        Row: {
          ad: string
          created_at: string
          id: string
          ilce_id: string
          toplam_secmen: number | null
        }
        Insert: {
          ad: string
          created_at?: string
          id?: string
          ilce_id: string
          toplam_secmen?: number | null
        }
        Update: {
          ad?: string
          created_at?: string
          id?: string
          ilce_id?: string
          toplam_secmen?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "okullar_ilce_id_fkey"
            columns: ["ilce_id"]
            isOneToOne: false
            referencedRelation: "ilceler"
            referencedColumns: ["id"]
          },
        ]
      }
      parti_oylari: {
        Row: {
          created_at: string
          id: string
          oy_sayisi: number
          parti_id: string
          sandik_id: string
          secim_turu: Database["public"]["Enums"]["secim_turu"]
        }
        Insert: {
          created_at?: string
          id?: string
          oy_sayisi?: number
          parti_id: string
          sandik_id: string
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
        }
        Update: {
          created_at?: string
          id?: string
          oy_sayisi?: number
          parti_id?: string
          sandik_id?: string
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
        }
        Relationships: [
          {
            foreignKeyName: "parti_oylari_parti_id_fkey"
            columns: ["parti_id"]
            isOneToOne: false
            referencedRelation: "partiler"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parti_oylari_sandik_id_fkey"
            columns: ["sandik_id"]
            isOneToOne: false
            referencedRelation: "sandiklar"
            referencedColumns: ["id"]
          },
        ]
      }
      parti_secim_kapsam: {
        Row: {
          created_at: string
          id: string
          il_id: string | null
          ilce_id: string | null
          parti_id: string
          secim_turu: Database["public"]["Enums"]["secim_turu"]
        }
        Insert: {
          created_at?: string
          id?: string
          il_id?: string | null
          ilce_id?: string | null
          parti_id: string
          secim_turu: Database["public"]["Enums"]["secim_turu"]
        }
        Update: {
          created_at?: string
          id?: string
          il_id?: string | null
          ilce_id?: string | null
          parti_id?: string
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
        }
        Relationships: []
      }
      partiler: {
        Row: {
          ad: string
          created_at: string
          id: string
          ittifak_id: string | null
          kisaltma: string | null
          logo_url: string | null
          renk: string | null
          sira: number | null
        }
        Insert: {
          ad: string
          created_at?: string
          id?: string
          ittifak_id?: string | null
          kisaltma?: string | null
          logo_url?: string | null
          renk?: string | null
          sira?: number | null
        }
        Update: {
          ad?: string
          created_at?: string
          id?: string
          ittifak_id?: string | null
          kisaltma?: string | null
          logo_url?: string | null
          renk?: string | null
          sira?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "partiler_ittifak_id_fkey"
            columns: ["ittifak_id"]
            isOneToOne: false
            referencedRelation: "ittifaklar"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          is_locked: boolean
          login_count: number
          plain_password: string | null
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          created_at?: string
          full_name?: string | null
          id?: string
          is_locked?: boolean
          login_count?: number
          plain_password?: string | null
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          is_locked?: boolean
          login_count?: number
          plain_password?: string | null
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      sandik_sonuclari: {
        Row: {
          created_at: string
          gecersiz_oy: number
          giren_user_id: string | null
          id: string
          kullanilan_oy: number
          sandik_id: string
          secim_turu: Database["public"]["Enums"]["secim_turu"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          gecersiz_oy?: number
          giren_user_id?: string | null
          id?: string
          kullanilan_oy?: number
          sandik_id: string
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          gecersiz_oy?: number
          giren_user_id?: string | null
          id?: string
          kullanilan_oy?: number
          sandik_id?: string
          secim_turu?: Database["public"]["Enums"]["secim_turu"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sandik_sonuclari_sandik_id_fkey"
            columns: ["sandik_id"]
            isOneToOne: false
            referencedRelation: "sandiklar"
            referencedColumns: ["id"]
          },
        ]
      }
      sandiklar: {
        Row: {
          created_at: string
          id: string
          okul_id: string
          sandik_no: string
          toplam_secmen: number
          toplam_secmen_locked: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          okul_id: string
          sandik_no: string
          toplam_secmen?: number
          toplam_secmen_locked?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          okul_id?: string
          sandik_no?: string
          toplam_secmen?: number
          toplam_secmen_locked?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sandiklar_okul_id_fkey"
            columns: ["okul_id"]
            isOneToOne: false
            referencedRelation: "okullar"
            referencedColumns: ["id"]
          },
        ]
      }
      secim_bolgeleri: {
        Row: {
          ad: string
          created_at: string
          id: string
          il_id: string
          sira: number
          updated_at: string
          vekil_sayisi: number
        }
        Insert: {
          ad: string
          created_at?: string
          id?: string
          il_id: string
          sira: number
          updated_at?: string
          vekil_sayisi?: number
        }
        Update: {
          ad?: string
          created_at?: string
          id?: string
          il_id?: string
          sira?: number
          updated_at?: string
          vekil_sayisi?: number
        }
        Relationships: [
          {
            foreignKeyName: "secim_bolgeleri_il_id_fkey"
            columns: ["il_id"]
            isOneToOne: false
            referencedRelation: "iller"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      get_my_role: {
        Args: never
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_login: {
        Args: never
        Returns: {
          is_locked: boolean
          login_count: number
          role: Database["public"]["Enums"]["app_role"]
        }[]
      }
      is_yonetici_for_sandik: {
        Args: { _sandik_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_mode: "yerel" | "genel"
      app_role:
        | "superadmin"
        | "admin"
        | "musahit"
        | "musahit_yonetici"
        | "il_admin"
      secim_turu:
        | "il_belediye"
        | "ilce_belediye"
        | "meclis"
        | "cumhurbaskanligi"
        | "milletvekili"
        | "il_meclis"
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
      app_mode: ["yerel", "genel"],
      app_role: [
        "superadmin",
        "admin",
        "musahit",
        "musahit_yonetici",
        "il_admin",
      ],
      secim_turu: [
        "il_belediye",
        "ilce_belediye",
        "meclis",
        "cumhurbaskanligi",
        "milletvekili",
        "il_meclis",
      ],
    },
  },
} as const
