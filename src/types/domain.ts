import type { Timestamp } from "firebase-admin/firestore";

export type ClinicStatus = "pending" | "active" | "suspended" | "deactivated";
export type SubscriptionStatus =
  | "not_configured"
  | "trial"
  | "active"
  | "past_due";

export type ClinicMemberRole = "owner";
export type ClinicMemberStatus = "active" | "revoked";

export interface PlatformAdminDoc {
  clerkUserId: string;
  email: string;
  name: string;
  status: "active" | "revoked";
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserAccountDoc {
  clerkUserId: string;
  email: string;
  fullName: string;
  activeClinicId: string | null;
  clinicIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ClinicDoc {
  id: string;
  name: string;
  address: string;
  contactNumber: string;
  logoStoragePath: string | null;
  logoMimeType: string | null;
  logoUpdatedAt?: Timestamp | null;
  ownerClerkUserId: string;
  status: ClinicStatus;
  statusReason: string | null;
  statusUpdatedAt: Timestamp;
  statusUpdatedBy: string | null;
  subscriptionStatus: SubscriptionStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ClinicMemberDoc {
  clerkUserId: string;
  clinicId: string;
  role: ClinicMemberRole;
  status: ClinicMemberStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ClinicAuditLogDoc {
  id: string;
  actorUserId: string;
  entityType:
    | "patient"
    | "appointment"
    | "order"
    | "report"
    | "invoice"
    | "payment"
    | "inventory"
    | "settings"
    | "export";
  entityId: string;
  action: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: Timestamp;
}

export interface SupportRequestDoc {
  id: string;
  clinicId: string;
  clinicNameSnapshot: string;
  submittedByUserId: string;
  subject: string;
  category:
    | "technical"
    | "billing"
    | "verification_help"
    | "account"
    | "other";
  message: string;
  status: "open" | "in_progress" | "resolved";
  adminNotes: string | null;
  resolvedByAdminId: string | null;
  resolvedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PlatformAuditLogDoc {
  id: string;
  actorUserId: string;
  actorType: "super_admin" | "clinic_owner" | "system";
  clinicId: string | null;
  action:
    | "clinic.registered"
    | "clinic.activated"
    | "clinic.suspended"
    | "clinic.deactivated"
    | "support.created"
    | "support.updated"
    | "export.requested";
  details: Record<string, string | number | boolean | null>;
  createdAt: Timestamp;
}

export interface ClinicSettingsDTO {
  id: string;
  name: string;
  address: string;
  contactNumber: string;
  status: ClinicStatus;
  statusReason: string | null;
  subscriptionStatus: SubscriptionStatus;
  hasLogo: boolean;
  logoVersion: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}
