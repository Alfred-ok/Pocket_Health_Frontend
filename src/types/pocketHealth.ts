export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface UserSummary {
  userId: string;
  email: string;
  userCategory: string;
  status: string;
}

export interface Provider {
  providerId: string;
  user?: UserSummary;
  providerName: string;
  category: string | null;
  specialty: string | null;
  location: string | null;
  region: string | null;
  country?: string | null;
  isVerified: boolean;
  isAvailable: boolean;
  /** Lowest of the four rates; see utils/rates for what a visit costs. */
  rates: number | null;
  rateInPersonRegular?: number | null;
  rateInPersonReview?: number | null;
  rateVirtualRegular?: number | null;
  rateVirtualReview?: number | null;
  /** Percentage (0-100) taken off every rate. */
  discountPercent?: number | null;
}

/** Bank details for paying a provider; only the provider's own account and admins can read them. */
export interface ProviderPayee {
  payeeId: string;
  payeeName: string;
  kraPin: string | null;
  bankName: string;
  bankBranch: string | null;
  /** e.g. "••••6789"; the full number is never returned. */
  accountNumberMasked: string;
}

export interface NextOfKin {
  nextOfKinId: string;
  profileId: string;
  fullName: string;
  relationship: string;
  phone1: string;
  phone2?: string;
  emergencyType?: string;
  priority: number;
}

export interface ProviderAvailability {
  availabilityId: string;
  provider?: Provider;
  dayOfWeek: number; // 0=Sunday..6=Saturday
  startTime: string; // "HH:mm:ss"
  endTime: string;
  slotDurationMinutes: number;
  isActive: boolean;
}

export interface AvailableSlot {
  startTime: string; // ISO offset datetime
  durationMinutes: number;
}

export interface Profile {
  profileId: string;
  surname: string;
  otherNames: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  phone1: string | null;
  residence: string | null;
  region: string | null;
  country?: string | null;
  relation: string | null;
  isPrimary: boolean;
}

export interface Appointment {
  appointmentId: string;
  patientProfile: Profile;
  provider: Provider;
  scheduledAt: string;
  durationSlot: number;
  status: "pending" | "completed" | "cancelled" | string;
  attended: boolean;
  /** "regular" or "review"; older rows default to "regular". */
  visitType?: "regular" | "review" | string;
  /** Fee after discount, fixed when booked; missing on older rows. */
  agreedFee?: number | null;
}

export interface Consultation {
  consultationId: string;
  patientProfile: Profile;
  provider: Provider;
  callType: "video" | "audio" | "chat" | string;
  startedAt: string | null;
  endedAt: string | null;
  amountCharged: number | null;
  status: "scheduled" | "completed" | "cancelled" | string;
  /** "regular" or "review"; older rows default to "regular". */
  visitType?: "regular" | "review" | string;
  /** Fee after discount, fixed when booked; missing on older rows. */
  agreedFee?: number | null;
}

export interface ConsultationRoomAccess {
  ticket: string;
  role: "patient" | "provider";
  iceServers: RTCIceServer[];
}

export interface Review {
  reviewId: string;
  reviewerProfile: Profile;
  provider: Provider;
  ratingQuality: number;
  ratingHelpful: number;
  ratingTimely: number;
  ratingCare: number;
  reviewText: string | null;
}

export interface Wallet {
  walletId: string;
  user?: UserSummary;
  balanceKes: number;
  updatedAt: string;
}

export interface Transaction {
  transactionId: string;
  wallet?: Wallet;
  amount: number;
  type: "top_up" | "debit" | "refund" | string;
  paymentMethod: string | null;
  mpesaReference: string | null;
  status: "pending" | "completed" | "failed" | string;
  createdAt: string;
}

export interface HealthInfo {
  healthInfoId: string;
  profile?: Profile;
  identifier: string | null;
  bloodGroup: string | null;
  allergies: string | null;
  chronicConditions: string | null;
  mentalConditions: string | null;
  longTermMeds: string | null;
  familyHistory: string | null;
  drugUse: string | null;
}

export interface Document {
  documentId: string;
  ownerProfile?: Profile;
  docType: string | null;
  fileUrl: string;
  fileName: string | null;
  sharedWith: string | null;
  createdAt: string;
}

export interface MedicalRequest {
  requestId: string;
  consultation?: Consultation;
  requestType: "prescription" | "referral" | "lab_order" | string;
  content: string | null;
  sentToProvider?: Provider;
  createdAt: string;
}

export interface Notification {
  notificationId: string;
  user?: UserSummary;
  title: string;
  body: string | null;
  notifType: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface Insurance {
  insuranceId: string;
  profile?: Profile;
  insurerName: string;
  policyNumber: string | null;
  phone1: string | null;
  phone2: string | null;
  email: string | null;
}

export interface EmergencyContact {
  contactId: string;
  profile?: Profile;
  name: string;
  phone1: string;
  phone2: string | null;
  email: string | null;
  priority: number;
  emergencyType: string | null;
}

export interface HealthTopic {
  topicId: string;
  moduleKey: string;
  title: string;
  summary: string | null;
  body: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface EmergencyAlert {
  alertId: string;
  profile?: Profile;
  alertType: "health" | "life_in_danger" | string;
  status: "active" | "resolved" | string;
  notes: string | null;
  location: string | null;
  /** The full SOS text as sent; missing on older alerts. */
  message?: string | null;
  recordingDocument?: Document | null;
  createdAt: string;
  resolvedAt: string | null;
}
