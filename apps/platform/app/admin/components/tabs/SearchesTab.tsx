"use client";

import { useState, useMemo } from "react";
import { Search } from "lucide-react";
import { AdminSearch } from "../../types";
import { InputField } from "@/components/ui/InputField";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatShortTime, fieldValue } from "../../utils";
import { AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";

interface SearchesTabProps {
  searches: AdminSearch[];
}

export function SearchesTab({ searches }: SearchesTabProps) {
  const [searchQueryFilter, setSearchQueryFilter] = useState("");

  const filteredSearches = useMemo(() => {
    const query = searchQueryFilter.trim().toLowerCase();
    if (!query) return searches;

    return searches.filter((item) => {
      const full = item.user.profile.fullName || `${item.user.profile.firstName} ${item.user.profile.lastName}`;
      return (
        full.toLowerCase().includes(query) ||
        item.user.email.toLowerCase().includes(query) ||
        item.query.toLowerCase().includes(query)
      );
    });
  }, [searches, searchQueryFilter]);

  return (
    <AdminPageShell mode="scroll">
      <AdminPageHeader
        title="Búsquedas de la Red"
        actions={
          <span className="text-meta text-slate-500">
            {filteredSearches.length} búsquedas
          </span>
        }
      />

      <AdminCard>
        <div className="p-3.5 border-b border-slate-200/80 bg-white">
          <InputField
            value={searchQueryFilter}
            onChange={(event) => setSearchQueryFilter(event.target.value)}
            placeholder="Buscar por usuario, email o término"
            className="!h-10"
          />
        </div>

        <div className="grid grid-cols-[1.5fr_2fr_170px] border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
          <span>Usuario</span>
          <span>Término</span>
          <span>Fecha y Hora</span>
        </div>

        <div className="max-h-[680px] overflow-y-auto divide-y divide-slate-100">
          {filteredSearches.length === 0 ? (
            <EmptyState
              icon={<Search className="w-5 h-5" />}
              title="Sin búsquedas"
            />
          ) : (
            filteredSearches.map((item) => (
              <div
                key={item.id}
                className="grid w-full grid-cols-[1.5fr_2fr_170px] items-center px-4 py-3 text-left transition-colors hover:bg-slate-50 bg-white"
              >
                <span className="flex min-w-0 items-center gap-3 pr-2">
                  {item.user.profile.avatarUrl ? (
                    <img
                      src={item.user.profile.avatarUrl}
                      alt=""
                      className="h-9 w-9 rounded-xl object-cover shrink-0"
                    />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-label font-bold text-slate-600 uppercase shrink-0">
                      {(item.user.profile.fullName || item.user.email).slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-label font-semibold text-slate-900">
                      {fieldValue(
                        item.user.profile.fullName ||
                          `${item.user.profile.firstName} ${item.user.profile.lastName}`
                      )}
                    </span>
                    <span className="block truncate text-meta text-slate-500">{item.user.email}</span>
                  </span>
                </span>

                <span className="font-medium text-slate-900 truncate pr-4 text-body" title={item.query}>
                  &ldquo;{item.query}&rdquo;
                </span>

                <span className="text-slate-500 text-meta">{formatShortTime(item.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      </AdminCard>
    </AdminPageShell>
  );
}
