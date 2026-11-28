export type MarketingContactStatus = "ACTIVE" | "UNSUBSCRIBED" | "BOUNCED" | "COMPLAINT";
export type MarketingCampaignStatus = "DRAFT" | "SENDING" | "PAUSED" | "COMPLETED";

export interface AudienceFilters {
  // 1. Platform Registration
  registrationStatus?: "ALL" | "REGISTERED" | "NOT_REGISTERED";

  // 2. Platform Profile, Plan, Role & Interests
  onboardingStatus?: "ALL" | "ONBOARDED" | "INCOMPLETE";
  userTier?: "ALL" | "FREE" | "MECENAS";
  specialistRole?: "ALL" | "SPECIALIST" | "NON_SPECIALIST" | "POSTULATION_PENDING";
  interestCategoryIds?: string[];

  // 3. Event Participation
  eventParticipation?:
    | "ALL"
    | "ANY_EVENT"
    | "UPCOMING_EVENTS"
    | "PAST_EVENTS"
    | "SPECIFIC_EVENTS"
    | "NO_EVENTS";
  includeEventIds?: string[];
  excludeEventIds?: string[];
  eventAttendance?: "ALL" | "ATTENDED" | "NO_SHOW";

  // 4. Location & Profession
  countries?: string[];
  cities?: string[];
  professions?: string[];

  // 5. Source & Tags
  sources?: string[];
  tags?: string[];
  excludeTags?: string[];

  // 6. Email Engagement & Recency
  engagement?: "ALL" | "OPENED_ANY" | "CLICKED_ANY" | "NEVER_OPENED";
  createdAfter?: string;
  createdBefore?: string;

  // Legacy compatibility fields (normalized in parseAudienceFilters)
  isSpecialist?: boolean;
  eventId?: string;
}

export interface AudienceEventOption {
  id: string;
  title: string;
  date: string;
  isUpcoming: boolean;
  inscriptionCount: number;
}

export interface AudienceInterestCategoryOption {
  id: string;
  name: string;
}

export interface AudienceBuilderCatalog {
  events: AudienceEventOption[];
  interestCategories: AudienceInterestCategoryOption[];
  countries: string[];
  cities: string[];
  professions: string[];
  sources: string[];
  tags: string[];
}

export interface MarketingContactDTO {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  country: string | null;
  city: string | null;
  profession: string | null;
  source: string | null;
  tags: string[];
  status: MarketingContactStatus;
  bounceReason: string | null;
  notes: string | null;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
  isPlatformUser?: boolean;
  isOnboarded?: boolean | null;
  userTier?: string | null;
  isSpecialist?: boolean;
  eventsCount?: number;
}

export interface MarketingAudienceDTO {
  id: string;
  legacyId: string | null;
  name: string;
  description: string | null;
  filters: AudienceFilters;
  isSystem: boolean;
  contactCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MarketingCampaignDTO {
  id: string;
  legacyId: string | null;
  name: string | null;
  subject: string;
  previewText: string | null;
  fromName: string;
  fromEmail: string;
  htmlContent: string;
  audienceId: string | null;
  audienceName: string | null;
  targetTags: string[];
  status: MarketingCampaignStatus;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  deliveredCount?: number;
  openedCount?: number;
  clickedCount?: number;
  bouncedCount?: number;
  lastSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignMetricsSummary {
  campaignId: string;
  totalSent: number;
  delivered: number;
  bounced: number;
  complained: number;
  uniqueOpens: number;
  totalOpens: number;
  uniqueClicks: number;
  totalClicks: number;
  deliveryRate: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
  topLinks: Array<{ url: string; clicks: number }>;
}

export interface CampaignSendLogDTO {
  id: string;
  campaignId: string | null;
  recipient: string;
  subject: string;
  status: string | null;
  messageId: string | null;
  errorDetails: string | null;
  openedAt: string | null;
  openCount: number;
  clickedAt: string | null;
  clickCount: number;
  lastClickedUrl: string | null;
  bounceType: string | null;
  createdAt: string;
}

export interface MarketingDashboardSummary {
  contacts: {
    total: number;
    active: number;
    unsubscribed: number;
    bounced: number;
    complaint: number;
  };
  audiencesCount: number;
  campaignsCount: number;
  recentCampaigns: MarketingCampaignDTO[];
}
