"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Plus } from "lucide-react";
import { PostItem } from "./mockPostsData";

const CreatePostModal = dynamic(
  () => import("./CreatePostModal").then((m) => m.CreatePostModal),
  { ssr: false }
);

interface CreatePostCardProps {
  currentUserProfile?: any;
  onAddPost: (newPost: PostItem) => void;
}

export function CreatePostCard({ currentUserProfile, onAddPost }: CreatePostCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className="w-full h-11 px-4 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/70 text-left transition-all duration-150 active:scale-[0.99] cursor-pointer flex items-center justify-between group outline-none select-none"
        title="Crear una publicación"
      >
        <span className="text-sm font-normal text-slate-500 font-sans">
          Crear una publicación
        </span>
        <Plus className="w-4 h-4 text-slate-400 group-hover:text-slate-800 transition-colors shrink-0" strokeWidth={2} />
      </button>

      {isModalOpen && (
        <CreatePostModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          currentUserProfile={currentUserProfile}
          onAddPost={onAddPost}
        />
      )}
    </>
  );
}
