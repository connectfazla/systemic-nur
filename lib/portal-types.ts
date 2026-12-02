import type { Locale } from "./language";

export type Product = "playbook" | "membership";
export type AssetKind = "workbook" | "video" | "recording";
export type MaterialKind = Exclude<AssetKind, "recording">;
export type OrderStatus =
  "creating" | "pending" | "paid" | "failed" | "cancelled" | "review";
export type OrderSummary = {
  id: string;
  buyer_email: string;
  amount: number;
  currency: string;
  product: Product;
  status: OrderStatus;
  created_at: string;
  paid_at: string | null;
  bank_reference: string | null;
};
export type PortalSession = {
  id: string;
  start: number;
  topic: string;
  meeting: string;
  recording: boolean | string;
};
export type PortalState = {
  profile: string;
  accounts: Record<string, { expires: number; ownsBook: boolean }>;
  sessions: PortalSession[];
  questions: {
    profile: string;
    session: string;
    text: string;
    updated: number;
    selected?: boolean;
  }[];
  admin?: boolean;
  email?: string;
  materials?: MaterialKind[];
  orders?: OrderSummary[];
};
export type Translate = (bn: string, en: string) => string;
export type MemberViewProps = {
  locale: Locale;
  t: Translate;
  state: PortalState;
  now: number;
};
export type PortalAction =
  | { action: "refreshOrder"; id: string }
  | { action: "question"; session: string; text: string }
  | {
      action: "session";
      id?: string;
      topic: string;
      start: number;
      meeting: string;
    }
  | { action: "select"; session: string; profile: string; selected: boolean }
  | {
      action: "legacy";
      email: string;
      reference: string;
      ownsBook: boolean;
      until: string | null;
    }
  | { action: "publish"; kind: AssetKind; path: string; session?: string };
export type AssetRequest = { action: "asset"; kind: AssetKind; id?: string };
export type UploadRequest = { action: "upload"; kind: AssetKind; ext: string };
export type BillingDetails = {
  name: string;
  phone: string;
  address: string;
  city: string;
  country: string;
};
export type CheckoutRequest = BillingDetails & {
  product: Product;
  requestKey: string;
  consent: boolean;
  locale: Locale;
};
export type CheckoutResult = { paid: true } | { url: string };
