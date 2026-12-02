import type { Locale } from "../language";
import type {
  DirectoryMember,
  MaterialKind,
  OrderSummary,
  PlaybookEdition,
  Product,
} from "../portal-types";

// Mirrors the portal tables and RPC signatures in supabase/migrations.
type Table<Row, RequiredKeys extends keyof Row> = {
  Row: Row;
  Insert: Pick<Row, RequiredKeys> & Partial<Omit<Row, RequiredKeys>>;
  Update: Partial<Row>;
  Relationships: [];
};
export type OrderRow = OrderSummary & {
  user_id: string;
  request_key: string;
  locale: Locale;
  gateway_url: string | null;
  validation_id: string | null;
};
type SessionRow = {
  id: string;
  topic: string;
  starts_at: string;
  meeting_url: string;
  recording_path: string;
  recording_video_ids: string[];
};
type QuestionRow = {
  session_id: string;
  user_id: string;
  question: string;
  selected: boolean;
  updated_at: string;
};
type LegacyRow = {
  reference: string;
  buyer_email: string;
  owns_playbook: boolean;
  member_until: string | null;
  claimed_by: string | null;
};
export type Database = {
  public: {
    Tables: {
      sn_portal_admins: Table<{ user_id: string }, "user_id">;
      sn_portal_access: Table<
        {
          user_id: string;
          owns_playbook: boolean;
          member_until: string | null;
        },
        "user_id"
      >;
      sn_portal_orders: Table<
        OrderRow,
        | "id"
        | "user_id"
        | "buyer_email"
        | "request_key"
        | "product"
        | "amount"
        | "locale"
      >;
      sn_portal_sessions: Table<SessionRow, "topic" | "starts_at">;
      sn_portal_questions: Table<
        QuestionRow,
        "session_id" | "user_id" | "question"
      >;
      sn_portal_materials: Table<
        { kind: MaterialKind; path: string },
        "kind" | "path"
      >;
      sn_portal_playbook_editions: Table<
        PlaybookEdition & { published_at: string },
        "version" | "markdown"
      >;
      sn_portal_legacy_purchases: Table<
        LegacyRow,
        "reference" | "buyer_email" | "owns_playbook"
      >;
    };
    Views: Record<never, never>;
    Functions: {
      sn_list_portal_members: {
        Args: { p_query: string; p_page: number };
        Returns: (DirectoryMember & { total: number })[];
      };
      sn_claim_legacy_access: { Args: { p_user: string }; Returns: undefined };
      sn_save_question: {
        Args: { p_user: string; p_session: string; p_question: string };
        Returns: undefined;
      };
      sn_settle_order: {
        Args: {
          p_order: string;
          p_amount: number;
          p_currency: string;
          p_validation: string;
          p_bank: string;
          p_risky: boolean;
        };
        Returns: string;
      };
      sn_begin_checkout: {
        Args: {
          p_order: string;
          p_user: string;
          p_email: string;
          p_product: Product;
          p_amount: number;
          p_locale: Locale;
          p_request: string;
        };
        Returns: OrderRow;
        SetofOptions: {
          from: "*";
          to: "sn_portal_orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
    };
  };
};
