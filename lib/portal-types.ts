import type { ReplayInput } from "./recordings";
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
  recordingCount?: number;
  recordingLinks?: string[];
  recordingTitles?: string[];
  recordingRevision?: number;
};
export type EditionSummary = {
  id: string;
  version: string;
  released_on: string;
  has_cover: boolean;
};
export type PlaybookEdition = EditionSummary & {
  markdown: string;
  cover_image: string | null;
};
export type LibraryCover = Pick<PlaybookEdition, "version" | "cover_image">;
export type PlaybookLibrary = {
  editions: EditionSummary[];
  edition: PlaybookEdition | null;
};
export type PublishEdition = {
  version: string;
  released_on?: string;
  cover_image?: string | null;
} & ({ id?: never; markdown: string } | { id: string; markdown?: string });
export type DirectoryMember = {
  id: string;
  email: string;
  verified: boolean;
  joined_at: string;
  member_until: string | null;
  owns_playbook: boolean;
  is_admin: boolean;
};
export type AdminOverview = {
  active_members: number;
  expiring_members: number;
  playbook_owners: number;
  revenue_30d: number;
  paid_orders_30d: number;
  review_orders: number;
};
export type MemberDirectory = {
  members: DirectoryMember[];
  total: number;
  hasMore: boolean;
};
export const MAX_MARKDOWN_BYTES = 1024 * 1024;
export const MAX_COVER_BYTES = 1024 * 1024;
export type PortalState = {
  profile: string;
  accounts: Record<
    string,
    { expires: number; ownsBook: boolean; contentUpdates?: boolean }
  >;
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
  editions?: EditionSummary[];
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
  | { action: "emailPreference"; enabled: boolean }
  | { action: "question"; session: string; text: string }
  | {
      action: "session";
      id?: string;
      topic: string;
      start: number;
      meeting: string;
      recordings?: string;
    }
  | { action: "recordings"; session: string; revision: number; replays: ReplayInput[] }
  | { action: "select"; session: string; profile: string; selected: boolean }
  | {
      action: "legacy";
      email: string;
      reference: string;
      ownsBook: boolean;
      until: string | null;
    }
  | { action: "publish"; kind: AssetKind; path: string; session?: string };
export type AssetRequest = {
  action: "asset";
  kind: AssetKind;
  id?: string;
  recordingIndex?: number;
  recordingRevision?: number;
};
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
