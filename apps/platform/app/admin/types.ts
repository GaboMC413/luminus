export type AdminUser = {
  id: string;
  email: string;
  role: "USER" | "ADMIN";
  status: "active" | "disabled" | "deleted";
  tier?: "FREE" | "MECENAS" | string;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  memberSince?: string | null;
  paidUntil?: string | null;
  closedAt?: string | null;
  purgeAt?: string | null;
  closureReason?: string | null;
  closureFeedback?: string | null;
  isGhost?: boolean;
  emailVerified: boolean;
  authProvider: string;
  createdAt: string | null;
  lastLoginAt: string | null;
  profile: {
    firstName: string;
    lastName: string;
    fullName: string;
    avatarUrl: string;
    profession: string;
    city: string;
    country: string;
    phoneNumber: string;
    gender?: string;
    birthdate: string;
    bio: string;
    intention: string;
    selectedPlan: string;
    isOnboarded: boolean;
  };
  interests: Array<{
    id: string;
    name: string;
    slug: string;
    category: string;
  }>;
  prompts?: Array<{
    id: string;
    question: string;
    answer: string;
  }>;
};

export type AdminChat = {
  id: string;
  createdAt: string | null;
  updatedAt: string | null;
  user1: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string;
  } | null;
  user2: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string;
  } | null;
  lastMessage: {
    body: string;
    createdAt: string | null;
  } | null;
  messagesCount: number;
  messages: Array<{
    id: string;
    body: string;
    senderId: string;
    createdAt: string | null;
  }>;
};

export type AdminLog = {
  id: string;
  userId: string;
  action: string;
  details: string | null;
  createdAt: string;
  user: {
    email: string;
    profile: {
      firstName: string;
      lastName: string;
      fullName: string;
      avatarUrl: string;
    };
  };
};

export type AdminEmailLog = {
  id: string;
  recipient: string;
  subject: string;
  htmlBody: string;
  status?: string | null;
  messageId?: string | null;
  errorDetails?: string | null;
  metadata?: string | null;
  createdAt: string;
};

export type AdminSearch = {
  id: string;
  userId: string;
  query: string;
  createdAt: string;
  user: {
    email: string;
    profile: {
      firstName: string;
      lastName: string;
      fullName: string;
      avatarUrl: string;
    };
  };
};

export type AdminSpace = {
  id: string;
  userId: string | null;
  name: string;
  spaceType: string | null;
  customSpaceType: string | null;
  categoryArea: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  lat: number | null;
  lng: number | null;
  googlePlaceId: string | null;
  googleMapsUrl: string | null;
  phone: string | null;
  website: string | null;
  coverUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  spaceCategories: Array<{
    categoryId: string;
    category: { id: string; name: string } | null;
  }>;
  services: Array<{
    id: string;
    name: string;
    isCustom: boolean;
    category: { id: string; name: string } | null;
  }>;
  specialist: {
    userId: string;
    specialty: string;
    title: string;
    user: {
      email: string;
      profile: {
        firstName: string;
        lastName: string;
        fullName: string;
        avatarUrl: string;
      };
    };
  } | null;
};

export type AdminSpecialist = {
  userId: string;
  specialty: string;
  title: string;
  clinicName: string;
  bio: string;
  linkedinUrl: string;
  instagramUrl: string;
  websiteUrl: string;
  sessionTimezone?: string | null;
  institution: string | null;
  selectedAreas: any;
  resumeUrl: string | null;
  availability?: Array<{
    id?: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isActive?: boolean;
  }>;
  spaces?: any[];
  courses?: any[];
  createdAt: string;
  user: {
    email: string;
    profile: {
      firstName: string;
      lastName: string;
      fullName: string;
      avatarUrl: string;
      city?: string;
    };
  };
};

export type AdminPostulation = {
  id: string;
  userId: string;
  specialty: string;
  title: string;
  clinicName: string;
  bio: string;
  linkedinUrl: string;
  instagramUrl: string;
  websiteUrl: string;
  institution: string | null;
  selectedAreas: any;
  resumeUrl: string | null;
  clinicData?: any;
  sessionsData?: any;
  courses?: any;
  status: string;
  createdAt: string;
  user: {
    email: string;
    profile: {
      firstName: string;
      lastName: string;
      fullName: string;
      avatarUrl: string;
      city?: string;
    };
  };
};

export type AdminCategory = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  iconFilled: boolean;
  color: string;
  bgColor: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  interests: Array<{
    id: string;
    categoryId: string;
    name: string;
    slug: string;
    sortOrder: number;
    isActive: boolean;
  }>;
  specialistAreas: Array<{
    id: string;
    categoryId: string;
    name: string;
    slug: string;
    sortOrder: number;
    isActive: boolean;
  }>;
};

export type AdminSuggestion = {
  id: string;
  type: "USER_INTEREST" | "SPECIALIST_AREA";
  name: string;
  status: "pending" | "approved" | "rejected";
  userId: string | null;
  categoryId: string | null;
  createdAt: string;
  user: {
    email: string;
    fullName: string;
  } | null;
  categoryName: string | null;
};

export type AdminEvent = {
  id: string;
  youtubeId: string | null;
  slug: string | null;
  title: string;
  description: string;
  date: string | null;
  timeText: string | null;
  location: string | null;
  speakerName: string | null;
  speakerBio: string | null;
  category: string | null;
  coverUrl: string | null;
  link: string | null;
  isUpcoming: boolean;
  liveNotificationSent?: boolean;
  liveNotificationSentAt?: string | null;
  createdAt: string;
  inscriptionsCount?: number;
};

export type AdminEventInscription = {
  id: string;
  eventId: string;
  userId?: string | null;
  guestFirstName?: string | null;
  guestLastName?: string | null;
  guestEmail?: string | null;
  guestCity?: string | null;
  guestState?: string | null;
  guestCountry?: string | null;
  marketingConsent?: boolean;
  notifiedLiveAt?: string | null;
  notifiedLiveStatus?: string | null;
  createdAt: string;
  user?: {
    email: string;
    profile?: {
      firstName?: string;
      lastName?: string;
      fullName?: string;
      avatarUrl?: string;
    };
  };
};

export type AdminContactMessage = {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string | null;
  pais: string | null;
  motivo: string;
  mensaje: string;
  createdAt: string;
};

export type AdminSubscriptionInvoice = {
  id: string;
  number: string;
  date: number;
  amount: number;
  currency: string;
  status: string;
  description: string;
  pdfUrl: string | null;
  hostedUrl: string | null;
};

export type AdminUserBilling = {
  userId: string;
  stripeConfigured: boolean;
  isMock: boolean;
  hasActiveSubscription: boolean;
  missingPaymentMethod: boolean;
  subscription: {
    id: string;
    planName: string;
    amount: number;
    currency: string;
    interval: string;
    currentPeriodEnd: number | null;
    cancelAtPeriodEnd: boolean;
    scheduledPlanChange?: {
      targetInterval: string;
      targetPlanName: string;
      targetAmount: number;
      effectiveDate: number | null;
    } | null;
    status: string;
  } | null;
  defaultPaymentMethod: {
    id: string;
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
    isDefault: boolean;
  } | null;
  invoices: AdminSubscriptionInvoice[];
};

export type AdminGlobalInvoice = {
  id: string;
  number: string;
  date: number;
  amount: number;
  currency: string;
  status: string;
  description: string;
  customerId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  userId: string | null;
  pdfUrl: string | null;
  hostedUrl: string | null;
};

export type AdminIntroSessionFeedback = {
  role: "requester" | "specialist";
  attended: boolean;
  resonance: "no_match" | "dim" | "warm" | "luminous" | null;
  publicNote: string;
  privateNote: string;
  createdAt: string;
};

export type AdminIntroSession = {
  id: string;
  requesterId: string;
  specialistId: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  requesterNote: string;
  specialistNote: string;
  meetingLink: string;
  hostMeetingLink: string;
  wherebyMeetingId: string | null;
  requesterTermsAcceptedAt: string | null;
  specialistTermsAcceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
  requester: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string;
  };
  specialist: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string;
    specialty: string;
  };
  feedbacks?: AdminIntroSessionFeedback[];
};

export type AdminMarketingLink = {
  id: string;
  title: string;
  url: string;
  color: string;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
};

export type AdminTab =
  | "usuarios"
  | "suscripciones"
  | "especialistas"
  | "espacios"
  | "sesiones"
  | "chats"
  | "soporte"
  | "logs"
  | "busquedas"
  | "publicaciones"
  | "marketing"
  | "emails"
  | "categorias"
  | "eventos"
  | "contacto"
  | "notificaciones"
  | "links";

