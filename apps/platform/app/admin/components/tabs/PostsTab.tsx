"use client";

import React, { useState, useMemo } from "react";
import { ArrowLeft, CheckCircle2, FileText } from "lucide-react";
import { PostItem } from "@/components/community/mockPostsData";
import { AdminBadge, AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { PostCard } from "@/components/community/PostCard";

interface PostsTabProps {
  posts: PostItem[];
  setPosts: React.Dispatch<React.SetStateAction<PostItem[]>>;
  onValidatePost: (postId: string) => void;
  onRejectPost: (postId: string) => void;
  onPausePost?: (postId: string) => void;
  onDeletePost?: (postId: string) => void;
}

export function PostsTab({
  posts,
  setPosts,
  onValidatePost,
  onRejectPost,
  onPausePost,
  onDeletePost,
}: PostsTabProps) {
  const [subTab, setSubTab] = useState<"lista" | "pendientes">("lista");
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [showMobileDetail, setShowMobileDetail] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const validatedPosts = useMemo(
    () => posts.filter((p) => p.status === "approved" || !p.status),
    [posts]
  );
  const pendingPosts = useMemo(
    () => posts.filter((p) => p.status === "pending"),
    [posts]
  );

  const currentList = subTab === "pendientes" ? pendingPosts : validatedPosts;

  const selectedPost = useMemo(() => {
    if (selectedPostId) {
      const found = currentList.find((p) => p.id === selectedPostId);
      if (found) return found;
    }
    return currentList[0] || null;
  }, [currentList, selectedPostId]);

  const handleRejectConfirm = () => {
    if (selectedPost) {
      onRejectPost(selectedPost.id);
      setIsRejectModalOpen(false);
    }
  };

  const handleDeleteConfirm = () => {
    if (selectedPost && onDeletePost) {
      onDeletePost(selectedPost.id);
      setIsDeleteModalOpen(false);
    }
  };

  return (
    <AdminPageShell mode="split">
      <AdminPageHeader title="Publicaciones" />

      <UnderlineTabs
        tabs={[
          { id: "lista", label: `Publicadas (${validatedPosts.length})` },
          { id: "pendientes", label: `Pendientes (${pendingPosts.length})` },
        ]}
        activeTab={subTab}
        onChange={(next) => {
          setSubTab(next);
          setSelectedPostId(null);
          setShowMobileDetail(false);
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(340px,1fr)_1.55fr] gap-5 items-stretch flex-1 min-h-0">
        {/* Left: Posts List */}
        <AdminCard
          className={`${showMobileDetail ? "hidden lg:flex" : "flex"} flex-col min-w-0 h-full overflow-hidden`}
        >
          <div className="grid grid-cols-[38%_44%_18%] border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500 shrink-0">
            <span>Autor</span>
            <span>Título</span>
            <span>Fecha</span>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto min-h-0">
            {currentList.length === 0 ? (
              <EmptyState
                icon={subTab === "pendientes" ? <CheckCircle2 className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                title={subTab === "pendientes" ? "Sin pendientes" : "Sin publicaciones"}
              />
            ) : (
              currentList.map((post) => {
                const active = post.id === selectedPost?.id;

                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => {
                      setSelectedPostId(post.id);
                      setShowMobileDetail(true);
                    }}
                    className={`grid w-full grid-cols-[38%_44%_18%] items-center px-4 py-3 text-left transition-colors outline-none cursor-pointer border-none ${
                      active ? "bg-slate-100" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5 pr-2">
                      {post.authorAvatar ? (
                        <img
                          src={post.authorAvatar}
                          alt=""
                          className="h-8 w-8 rounded-xl object-cover shrink-0"
                        />
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-label font-bold text-slate-600 uppercase shrink-0">
                          {(post.authorName || "U").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="truncate text-label font-semibold text-slate-900">
                        {post.authorName}
                      </span>
                    </span>

                    <span className="min-w-0 pr-2">
                      <span className="truncate text-label font-medium text-slate-700 block">
                        {post.title || post.content.slice(0, 45)}
                      </span>
                    </span>

                    <span className="truncate text-meta text-slate-400">
                      {post.date}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </AdminCard>

        {/* Right: Detail Panel */}
        {selectedPost ? (
          <AdminCard className={`${showMobileDetail ? "flex" : "hidden lg:flex"} flex-col min-w-0 h-full overflow-hidden`}>
            <div className="lg:hidden p-3 bg-slate-900 text-white flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setShowMobileDetail(false)}
                className="flex items-center gap-2 text-label text-white hover:text-slate-200 cursor-pointer bg-transparent border-none"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a la lista</span>
              </button>
            </div>

            <div className="border-b border-slate-200/80 px-5 py-3.5 bg-white flex items-center justify-between gap-3 shrink-0">
              <AdminBadge variant={selectedPost.status === "pending" ? "warning" : "success"}>
                {selectedPost.status === "pending" ? "Pendiente" : "Publicada"}
              </AdminBadge>
              <span className="text-meta text-slate-400">ID: {selectedPost.id}</span>
            </div>

            <div className="p-6 flex flex-col flex-1 overflow-y-auto min-h-0 items-center justify-start bg-slate-50">
              <div className="w-full max-w-xl">
                <PostCard post={selectedPost} hideActions />
              </div>
            </div>

            <div className="border-t border-slate-200/80 p-4 bg-white shrink-0">
              <div className="w-full max-w-xl mx-auto flex items-center gap-3">
                {selectedPost.status === "pending" ? (
                  <>
                    <Button
                      variant="secondary"
                      type="button"
                      onClick={() => setIsRejectModalOpen(true)}
                      className="flex-1"
                    >
                      Rechazar
                    </Button>
                    <Button
                      variant="primary"
                      type="button"
                      onClick={() => onValidatePost(selectedPost.id)}
                      className="flex-1"
                    >
                      Validar
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="secondary"
                      type="button"
                      onClick={() => {
                        if (onPausePost) {
                          onPausePost(selectedPost.id);
                        } else {
                          setPosts((prev) =>
                            prev.map((p) =>
                              p.id === selectedPost.id ? { ...p, status: "pending" as const } : p
                            )
                          );
                        }
                      }}
                      className="flex-1"
                    >
                      Pausar
                    </Button>
                    <Button
                      variant="destructive"
                      type="button"
                      onClick={() => setIsDeleteModalOpen(true)}
                      className="flex-1"
                    >
                      Eliminar
                    </Button>
                  </>
                )}
              </div>
            </div>
          </AdminCard>
        ) : (
          <AdminCard className="hidden lg:flex items-center justify-center p-8 h-full">
            <EmptyState
              icon={<FileText className="w-5 h-5" />}
              title="Selecciona una publicación"
            />
          </AdminCard>
        )}
      </div>

      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title="¿Rechazar publicación?"
        maxWidth="420px"
        footer={
          <>
            <Button variant="secondary" type="button" onClick={() => setIsRejectModalOpen(false)} className="flex-1">
              Cancelar
            </Button>
            <Button variant="destructive" type="button" onClick={handleRejectConfirm} className="flex-1">
              Rechazar
            </Button>
          </>
        }
      >
        <p className="text-body text-slate-600">
          La publicación no será visible en la comunidad.
        </p>
      </Modal>

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="¿Eliminar publicación?"
        maxWidth="420px"
        footer={
          <>
            <Button variant="secondary" type="button" onClick={() => setIsDeleteModalOpen(false)} className="flex-1">
              Cancelar
            </Button>
            <Button variant="destructive" type="button" onClick={handleDeleteConfirm} className="flex-1">
              Eliminar
            </Button>
          </>
        }
      >
        <p className="text-body text-slate-600">
          Esta acción eliminará la publicación definitivamente.
        </p>
      </Modal>
    </AdminPageShell>
  );
}
