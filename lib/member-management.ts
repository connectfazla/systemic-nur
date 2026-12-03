import type { DirectoryMember } from "./portal-types";

export const MEMBER_ACCESS_ACTIONS = ["extend", "end", "grant_book", "revoke_book"] as const;
export const MAX_ACCESS_REASON_LENGTH = 500;
export type MemberAccessAction = (typeof MEMBER_ACCESS_ACTIONS)[number];

export type MemberAccessRequest = {
  action: MemberAccessAction;
  reason: string;
  expectedUntil: string | null;
  expectedBook: boolean;
  requestId: string;
};

export type MemberAccessChange = {
  id: string;
  action: MemberAccessAction;
  reason: string;
  created_at: string;
  actor_email: string;
  member_until: string | null;
  owns_playbook: boolean;
};

export type MemberDetail = {
  member: DirectoryMember;
  history: MemberAccessChange[];
};
