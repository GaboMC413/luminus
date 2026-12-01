"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AdminUser,
  AdminChat,
  AdminLog,
  AdminEmailLog,
  AdminSearch,
  AdminSpecialist,
  AdminSpace,
  AdminPostulation,
  AdminCategory,
  AdminSuggestion,
  AdminEvent,
  AdminEventInscription,
  AdminGlobalInvoice,
  AdminIntroSession,
  AdminMarketingLink,
  AdminTab,
} from "./types";
import { AdminHeader } from "./components/AdminHeader";
import { ADMIN_TAB_LABELS, AdminSidebar } from "./components/AdminSidebar";
import { AdminFeedbackProvider, useAdminFeedback } from "./components/AdminFeedbackProvider";
import { UsersTab } from "./components/tabs/UsersTab";
import { SubscriptionsTab } from "./components/tabs/SubscriptionsTab";
import { SessionsTab } from "./components/tabs/SessionsTab";
import { ChatsTab } from "./components/tabs/ChatsTab";
import { SupportChatsTab } from "./components/tabs/SupportChatsTab";
import { LogsTab } from "./components/tabs/LogsTab";
import { SearchesTab } from "./components/tabs/SearchesTab";
import { SpecialistsTab } from "./components/tabs/SpecialistsTab";
import { SpacesTab } from "./components/tabs/SpacesTab";
import { EmailLogsTab } from "./components/tabs/EmailLogsTab";
import { MarketingTab } from "./components/tabs/MarketingTab";
import { CategoriesTab } from "./components/tabs/CategoriesTab";
import { EventsTab } from "./components/tabs/EventsTab";
import { ContactTab } from "./components/tabs/ContactTab";
import { PostsTab } from "./components/tabs/PostsTab";
import { LinksTab } from "./components/tabs/LinksTab";
import { NotificationsSettingsTab } from "./components/tabs/NotificationsSettingsTab";
import { PostItem } from "@/components/community/mockPostsData";

type AdminUsersClientProps = {
  initialUsers: AdminUser[];
  initialChats: AdminChat[];
  initialSupportChats: AdminChat[];
  initialLogs: AdminLog[];
  initialEmailLogs: AdminEmailLog[];
  initialSearches: AdminSearch[];
  initialSpecialists: AdminSpecialist[];
  initialSpaces?: AdminSpace[];
  initialPostulations: AdminPostulation[];
  initialCategories?: AdminCategory[];
  initialSuggestions?: AdminSuggestion[];
  initialEvents?: AdminEvent[];
  initialInscriptions?: AdminEventInscription[];
  initialContactMessages?: import("./types").AdminContactMessage[];
  initialIntroSessions?: AdminIntroSession[];
  initialGlobalInvoices?: AdminGlobalInvoice[];
  initialLinks?: AdminMarketingLink[];
  stripeConfigured?: boolean;
  initialLoadWarnings?: string[];
  adminUser?: {
    name: string;
    email: string;
    avatarUrl: string;
  };
};

export function AdminUsersClient(props: AdminUsersClientProps) {
  return (
    <AdminFeedbackProvider>
      <AdminUsersShell {...props} />
    </AdminFeedbackProvider>
  );
}

function AdminUsersShell({
  initialUsers,
  initialChats = [],
  initialSupportChats = [],
  initialLogs = [],
  initialEmailLogs = [],
  initialSearches = [],
  initialSpecialists = [],
  initialSpaces = [],
  initialPostulations = [],
  initialCategories = [],
  initialSuggestions = [],
  initialEvents = [],
  initialInscriptions = [],
  initialContactMessages = [],
  initialIntroSessions = [],
  initialGlobalInvoices = [],
  initialLinks = [],
  stripeConfigured = false,
  initialLoadWarnings = [],
  adminUser,
}: AdminUsersClientProps) {
  const { notify } = useAdminFeedback();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (initialLoadWarnings.length > 0) {
      notify({
        type: "warning",
        title: "Carga parcial del administrador",
        message: `No se pudieron cargar estas secciones: ${initialLoadWarnings.join(", ")}.`,
        autoCloseMs: 8000,
      });
    }
  }, [initialLoadWarnings, notify]);
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);
  const [chats] = useState<AdminChat[]>(initialChats);
  const [supportChats, setSupportChats] = useState<AdminChat[]>(initialSupportChats);
  const [logs] = useState<AdminLog[]>(initialLogs);
  const [emailLogs] = useState<AdminEmailLog[]>(initialEmailLogs);
  const [contactMessages] = useState<import("./types").AdminContactMessage[]>(initialContactMessages);
  const [searches] = useState<AdminSearch[]>(initialSearches);
  const [specialists, setSpecialists] = useState<AdminSpecialist[]>(initialSpecialists);
  const [spaces, setSpaces] = useState<AdminSpace[]>(initialSpaces);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(initialSpaces[0]?.id ?? null);
  const [postulations, setPostulations] = useState<AdminPostulation[]>(initialPostulations);
  const [categories, setCategories] = useState<AdminCategory[]>(initialCategories);
  const [suggestions, setSuggestions] = useState<AdminSuggestion[]>(initialSuggestions);
  const [events] = useState<AdminEvent[]>(initialEvents);
  const [inscriptions] = useState<AdminEventInscription[]>(initialInscriptions);
  const [introSessions, setIntroSessions] = useState<AdminIntroSession[]>(initialIntroSessions);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    initialIntroSessions[0]?.id ?? null
  );
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabFromUrl = (searchParams.get("tab") as AdminTab) || "usuarios";
  const [activeTab, setActiveTabState] = useState<AdminTab>(tabFromUrl);

  useEffect(() => {
    if (tabFromUrl && tabFromUrl !== activeTab) {
      setActiveTabState(tabFromUrl);
    }
  }, [tabFromUrl]);

  const handleTabChange = (newTab: AdminTab) => {
    setActiveTabState(newTab);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", newTab);
    router.replace(`/admin?${params.toString()}`, { scroll: false });
  };

  // Shared Specialist subtab state
  const [specialistSubTab, setSpecialistSubTab] = useState<"lista" | "postulaciones">("lista");
  const [selectedSpecialistUserId, setSelectedSpecialistUserId] = useState<string | null>(null);

  // Shared User selection state
  const [selectedId, setSelectedId] = useState<string>(initialUsers[0]?.id ?? "");
  const [userSubTab, setUserSubTab] = useState<"activos" | "mecenas" | "cerradas" | "deshabilitados">("activos");

  const pendingSuggestionsCount = useMemo(() => {
    return suggestions.filter((s) => s.status === "pending").length;
  }, [suggestions]);

  // Community Posts state for validation
  const [communityPosts, setCommunityPosts] = useState<PostItem[]>([]);

  const fetchCommunityPosts = async () => {
    try {
      const res = await fetch(`/api/admin/posts?_t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCommunityPosts(data.posts || []);
      }
    } catch (err) {
      console.error("Error loading admin community posts:", err);
    }
  };

  useEffect(() => {
    fetchCommunityPosts();
  }, []);

  const pendingPostsCount = useMemo(() => {
    return communityPosts.filter((p) => p.status === "pending").length;
  }, [communityPosts]);

  const pendingSessionsCount = useMemo(() => {
    return introSessions.filter((s) => s.status === "pending").length;
  }, [introSessions]);

  const handleOpenSession = (sessionId: string) => {
    setSelectedSessionId(sessionId);
    handleTabChange("sesiones");
  };

  const handleValidatePost = async (postId: string) => {
    setCommunityPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, status: "approved" as const } : p
      )
    );
    try {
      const res = await fetch("/api/admin/posts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId, status: "approved" }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch (err) {
      console.error("Error validating post:", err);
      notify({ type: "error", title: "Error al aprobar", message: "No se pudo aprobar la publicación." });
      fetchCommunityPosts();
    }
  };

  const handleRejectPost = async (postId: string) => {
    setCommunityPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, status: "rejected" as const } : p
      )
    );
    try {
      const res = await fetch("/api/admin/posts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId, status: "rejected" }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch (err) {
      console.error("Error rejecting post:", err);
      notify({ type: "error", title: "Error al rechazar", message: "No se pudo rechazar la publicación." });
      fetchCommunityPosts();
    }
  };

  const handlePausePost = async (postId: string) => {
    setCommunityPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, status: "pending" as const } : p
      )
    );
    try {
      const res = await fetch("/api/admin/posts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId, status: "pending" }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch (err) {
      console.error("Error pausing post:", err);
      notify({ type: "error", title: "Error al pausar", message: "No se pudo pausar la publicación." });
      fetchCommunityPosts();
    }
  };

  const handleDeletePost = async (postId: string) => {
    setCommunityPosts((prev) => prev.filter((p) => p.id !== postId));
    try {
      const res = await fetch(`/api/comunidad/posts/${postId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
    } catch (err) {
      console.error("Error deleting post:", err);
      notify({ type: "error", title: "Error al eliminar", message: "No se pudo eliminar la publicación." });
      fetchCommunityPosts();
    }
  };

  async function fetchCategoriesData() {
    try {
      const res = await fetch("/api/admin/categories");
      if (res.ok) {
        const data = await res.json();
        if (data.categories) setCategories(data.categories);
        if (data.suggestions) setSuggestions(data.suggestions);
      }
    } catch (e) {
      console.error("Failed to fetch categories data:", e);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Header Bar */}
      <AdminHeader
        activeSectionLabel={ADMIN_TAB_LABELS[activeTab]}
        adminUser={adminUser}
        onOpenMobileNav={() => setMobileNavOpen(true)}
        onSelectTab={handleTabChange}
      />

      {/* Main Workspace (Vertical Nav + Active Tab Content) */}
      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        {/* Navigation Sidebar */}
        <AdminSidebar
          activeTab={activeTab}
          setActiveTab={handleTabChange}
          pendingSuggestionsCount={pendingSuggestionsCount}
          pendingPostsCount={pendingPostsCount}
          pendingSessionsCount={pendingSessionsCount}
          onSelectCategories={fetchCategoriesData}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        {/* Main Panel Content */}
        <div className="flex-1 min-w-0">
          {activeTab === "usuarios" && (
            <UsersTab
              users={users}
              specialists={specialists}
              introSessions={introSessions}
              setUsers={setUsers}
              setActiveTab={handleTabChange}
              setSelectedSpecialistUserId={setSelectedSpecialistUserId}
              setSpecialistSubTab={setSpecialistSubTab}
              onOpenSession={handleOpenSession}
              selectedId={selectedId}
              setSelectedId={setSelectedId}
              userSubTab={userSubTab}
              setUserSubTab={setUserSubTab}
            />
          )}

          {activeTab === "suscripciones" && (
            <SubscriptionsTab
              users={users}
              setUsers={setUsers}
              initialGlobalInvoices={initialGlobalInvoices}
              stripeConfigured={stripeConfigured}
              setActiveTab={handleTabChange}
              setSelectedUserId={setSelectedId}
              setUserSubTab={setUserSubTab}
            />
          )}

          {activeTab === "sesiones" && (
            <SessionsTab
              sessions={introSessions}
              setSessions={setIntroSessions}
              users={users}
              selectedSessionId={selectedSessionId}
              setSelectedSessionId={setSelectedSessionId}
              setActiveTab={handleTabChange}
              setSelectedUserId={setSelectedId}
              setUserSubTab={setUserSubTab}
              setSelectedSpecialistUserId={setSelectedSpecialistUserId}
              setSpecialistSubTab={setSpecialistSubTab}
            />
          )}

          {activeTab === "chats" && <ChatsTab chats={chats} />}

          {activeTab === "soporte" && (
            <SupportChatsTab supportChats={supportChats} setSupportChats={setSupportChats} />
          )}

          {activeTab === "logs" && <LogsTab logs={logs} />}

          {activeTab === "busquedas" && <SearchesTab searches={searches} />}

          {activeTab === "especialistas" && (
            <SpecialistsTab
              specialists={specialists}
              postulations={postulations}
              users={users}
              introSessions={introSessions}
              setSpecialists={setSpecialists}
              setPostulations={setPostulations}
              specialistSubTab={specialistSubTab}
              setSpecialistSubTab={setSpecialistSubTab}
              selectedSpecialistUserId={selectedSpecialistUserId}
              setSelectedSpecialistUserId={setSelectedSpecialistUserId}
              setSelectedId={setSelectedId}
              setUserSubTab={setUserSubTab}
              setActiveTab={handleTabChange}
              onOpenSession={handleOpenSession}
              onOpenSpace={(spaceId) => {
                setSelectedSpaceId(spaceId);
                handleTabChange("espacios");
              }}
            />
          )}

          {activeTab === "espacios" && (
            <SpacesTab
              spaces={spaces}
              setSpaces={setSpaces}
              specialists={specialists}
              selectedSpaceId={selectedSpaceId}
              setSelectedSpaceId={setSelectedSpaceId}
              setSelectedSpecialistUserId={setSelectedSpecialistUserId}
              setSpecialistSubTab={setSpecialistSubTab}
              setActiveTab={handleTabChange}
            />
          )}

          {activeTab === "publicaciones" && (
            <PostsTab
              posts={communityPosts}
              setPosts={setCommunityPosts}
              onValidatePost={handleValidatePost}
              onRejectPost={handleRejectPost}
              onPausePost={handlePausePost}
              onDeletePost={handleDeletePost}
            />
          )}

          {activeTab === "eventos" && (
            <EventsTab events={events} inscriptions={inscriptions} />
          )}

          {activeTab === "contacto" && (
            <ContactTab messages={contactMessages} />
          )}

          {activeTab === "marketing" && <MarketingTab />}

          {activeTab === "emails" && <EmailLogsTab emailLogs={emailLogs} />}

          {activeTab === "categorias" && (
            <CategoriesTab
              categories={categories}
              suggestions={suggestions}
              setCategories={setCategories}
              setSuggestions={setSuggestions}
              fetchCategoriesData={fetchCategoriesData}
            />
          )}

          {activeTab === "notificaciones" && <NotificationsSettingsTab />}

          {activeTab === "links" && <LinksTab initialLinks={initialLinks} />}
        </div>
      </div>
    </div>
  );
}
