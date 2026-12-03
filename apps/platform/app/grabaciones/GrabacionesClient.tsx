"use client";

import React, { useState, useEffect, useMemo } from "react";
import { RecordingCard, RecordingItem } from "@/components/events/RecordingCard";
import {
  RecordingCategorySelector,
  RECORDING_CATEGORIES,
} from "@/components/events/RecordingCategorySelector";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { setCachedData } from "@/lib/clientCache";

function normalizeCategoryString(cat?: string | null): string {
  if (!cat) return "";
  const norm = cat.trim().toLowerCase();
  if (
    norm.includes("vinculo") ||
    norm.includes("vínculo") ||
    norm.includes("relacion") ||
    norm.includes("relación")
  ) {
    return "vínculos y relaciones";
  }
  if (
    norm.includes("movimiento") ||
    norm.includes("actividad") ||
    norm.includes("fisic") ||
    norm.includes("físic")
  ) {
    return "movimiento físico";
  }
  if (norm.includes("crecimiento")) return "crecimiento personal";
  if (norm.includes("emocional")) return "bienestar emocional";
  if (norm.includes("salud") || norm.includes("integral")) return "salud integral";
  if (norm.includes("nutricion") || norm.includes("nutrición")) return "nutrición";
  if (norm.includes("espiritual")) return "espiritualidad";
  if (norm.includes("terapia")) return "terapias complementarias";
  return norm;
}

export default function GrabacionesClient({
  initialRecordings,
}: {
  initialRecordings: RecordingItem[];
}) {
  const [recordings] = useState<RecordingItem[]>(initialRecordings);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    RECORDING_CATEGORIES[0].id
  );

  useEffect(() => {
    setCachedData("/api/events?type=past", initialRecordings);
  }, [initialRecordings]);

  const filteredRecordings = useMemo(() => {
    if (
      !selectedCategory ||
      selectedCategory === "Todas las grabaciones" ||
      selectedCategory === "Todos"
    ) {
      return recordings;
    }

    const targetNorm = normalizeCategoryString(selectedCategory);

    return recordings.filter((item) => {
      const itemNorm = normalizeCategoryString(item.category);
      return itemNorm === targetNorm || item.category === selectedCategory;
    });
  }, [recordings, selectedCategory]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pb-12 pt-4 font-sans sm:px-6 md:gap-7 md:py-6">
      <PageHeader
        title="Grabaciones"
        description="Entrevistas y conversaciones sobre bienestar."
      />

      <section className="w-full">
        <RecordingCategorySelector
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />
      </section>

      {filteredRecordings.length === 0 ? (
        <EmptyState
          title="No hay grabaciones disponibles"
          description={
            selectedCategory !== "Todas las grabaciones"
              ? `No encontramos grabaciones registradas en la categoría "${selectedCategory}".`
              : "Actualmente no hay grabaciones pasadas publicadas en la videoteca."
          }
          actionLabel={
            selectedCategory !== "Todas las grabaciones"
              ? "Ver todas las grabaciones"
              : undefined
          }
          onAction={
            selectedCategory !== "Todas las grabaciones"
              ? () => setSelectedCategory("Todas las grabaciones")
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 py-1">
          {filteredRecordings.map((recording) => (
            <RecordingCard key={recording.id} recording={recording} />
          ))}
        </div>
      )}
    </div>
  );
}
