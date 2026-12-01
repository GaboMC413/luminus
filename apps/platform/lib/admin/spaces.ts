export const SPACE_ADMIN_INCLUDE = {
  spaceCategories: {
    include: {
      category: { select: { id: true, name: true } },
    },
  },
  services: {
    include: {
      category: { select: { id: true, name: true } },
    },
  },
  specialist: {
    select: {
      userId: true,
      specialty: true,
      title: true,
      user: {
        select: {
          email: true,
          profile: {
            select: {
              firstName: true,
              lastName: true,
              fullName: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  },
} as const;

export function serializeAdminSpace(space: any) {
  return {
    id: space.id,
    userId: space.userId || null,
    name: space.name,
    spaceType: space.spaceType || null,
    customSpaceType: space.customSpaceType || null,
    categoryArea: space.categoryArea || null,
    description: space.description || null,
    address: space.address || null,
    city: space.city || null,
    country: space.country || null,
    lat: space.lat != null ? Number(space.lat) : null,
    lng: space.lng != null ? Number(space.lng) : null,
    googlePlaceId: space.googlePlaceId || null,
    googleMapsUrl: space.googleMapsUrl || null,
    phone: space.phone || null,
    website: space.website || null,
    coverUrl: space.coverUrl || null,
    isActive: Boolean(space.isActive),
    createdAt: space.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: space.updatedAt?.toISOString?.() ?? new Date().toISOString(),
    spaceCategories: (space.spaceCategories || []).map((sc: any) => ({
      categoryId: sc.categoryId,
      category: sc.category ? { id: sc.category.id, name: sc.category.name } : null,
    })),
    services: (space.services || []).map((svc: any) => ({
      id: svc.id,
      name: svc.name,
      isCustom: Boolean(svc.isCustom),
      category: svc.category ? { id: svc.category.id, name: svc.category.name } : null,
    })),
    specialist: space.specialist
      ? {
          userId: space.specialist.userId,
          specialty: space.specialist.specialty,
          title: space.specialist.title,
          user: {
            email: space.specialist.user.email,
            profile: {
              firstName: space.specialist.user.profile?.firstName || "",
              lastName: space.specialist.user.profile?.lastName || "",
              fullName: space.specialist.user.profile?.fullName || "",
              avatarUrl: space.specialist.user.profile?.avatarUrl || "",
            },
          },
        }
      : null,
  };
}
