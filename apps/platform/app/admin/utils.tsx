import React from "react";
import { AdminBadge } from "./components/AdminDesignSystem";

export function fieldValue(value: string | null | undefined) {
  return value && value.trim() ? value.trim() : "-";
}

export function formatDate(value: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("es-UY", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatShortTime(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  return (
    d.toLocaleTimeString("es-UY", {
      hour: "2-digit",
      minute: "2-digit",
    }) +
    " - " +
    d.toLocaleDateString("es-UY", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
  );
}

export function getPresetStartDate(preset: string) {
  const now = new Date();
  switch (preset) {
    case "week": {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      const startOfWeek = new Date(now.setDate(diff));
      startOfWeek.setHours(0, 0, 0, 0);
      return startOfWeek;
    }
    case "month": {
      return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    }
    case "6months": {
      const start = new Date();
      start.setMonth(now.getMonth() - 6);
      start.setHours(0, 0, 0, 0);
      return start;
    }
    case "year": {
      return new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    }
    case "quarter": {
      const currentMonth = now.getMonth();
      const quarterStartMonth = Math.floor(currentMonth / 3) * 3;
      return new Date(now.getFullYear(), quarterStartMonth, 1, 0, 0, 0, 0);
    }
    default:
      return null;
  }
}

export function getActionBadge(action: string) {
  switch (action) {
    case "USER_CREATED":
      return <AdminBadge variant="success">Registro</AdminBadge>;
    case "LOGIN":
      return <AdminBadge variant="neutral">Login</AdminBadge>;
    case "REQUEST_CONNECTION":
      return <AdminBadge variant="neutral">Solicitó Conexión</AdminBadge>;
    case "ACCEPT_CONNECTION":
      return <AdminBadge variant="success">Aceptó Conexión</AdminBadge>;
    case "FIRST_CONTACT":
      return <AdminBadge variant="neutral">Primer Contacto</AdminBadge>;
    case "DELETE_CHAT":
      return <AdminBadge variant="danger">Eliminó Chat</AdminBadge>;
    case "MUTE_USER":
      return <AdminBadge variant="warning">Silenció</AdminBadge>;
    case "UNMUTE_USER":
      return <AdminBadge variant="neutral">Reactivó Chat</AdminBadge>;
    case "BLOCK_USER":
      return <AdminBadge variant="danger">Bloqueó</AdminBadge>;
    case "UNBLOCK_USER":
      return <AdminBadge variant="neutral">Desbloqueó</AdminBadge>;
    case "NETWORK_REJECT":
      return <AdminBadge variant="warning">Rechazó Red</AdminBadge>;
    case "CANCEL_CONNECTION_REQUEST":
      return <AdminBadge variant="neutral">Canceló Solicitud</AdminBadge>;
    case "NETWORK_DELETION":
      return <AdminBadge variant="danger">Eliminó Red</AdminBadge>;
    case "UPDATE_PROFILE":
      return <AdminBadge variant="neutral">Actualizó Perfil</AdminBadge>;
    case "MEMBERSHIP_ACTIVATED":
      return <AdminBadge variant="success">Mecenas Activado</AdminBadge>;
    default:
      return <AdminBadge variant="neutral">{action}</AdminBadge>;
  }
}

export function renderLogDetails(action: string, detailsStr: string | null) {
  if (!detailsStr) return "-";
  try {
    const details = JSON.parse(detailsStr);
    switch (action) {
      case "USER_CREATED":
        return `Registrado con email: ${details.email}${details.provider ? ` (${details.provider})` : ""}`;
      case "LOGIN":
        return `Logueado via credentials/oauth`;
      case "REQUEST_CONNECTION":
        return `Solicitó conexión a ${details.recipientName || details.recipientEmail}`;
      case "ACCEPT_CONNECTION":
        return `Aceptó conexión de ${details.requesterName || details.requesterEmail}`;
      case "FIRST_CONTACT":
        return `Inició chat por primera vez con ${details.recipientName || details.recipientEmail}`;
      case "DELETE_CHAT":
        return `Eliminó el chat con ${details.targetName || details.targetEmail || "un usuario"}`;
      case "MUTE_USER":
        return `Silenció la conversación con ${details.targetName || details.targetEmail || "un usuario"}`;
      case "UNMUTE_USER":
        return `Reactivó la conversación con ${details.targetName || details.targetEmail || "un usuario"}`;
      case "BLOCK_USER":
        return `Bloqueó al usuario ${details.targetName || details.targetEmail || "un usuario"}`;
      case "UNBLOCK_USER":
        return `Desbloqueó al usuario ${details.targetName || details.targetEmail || "un usuario"}`;
      case "NETWORK_REJECT":
        return `Rechazó la solicitud de conexión de ${details.targetName || details.targetEmail || "un usuario"}`;
      case "CANCEL_CONNECTION_REQUEST":
        return `Canceló la solicitud de conexión enviada a ${details.targetName || details.targetEmail || "un usuario"}`;
      case "NETWORK_DELETION":
        return `Eliminó de su red a ${details.targetName || details.targetEmail || "un usuario"}`;
      case "UPDATE_PROFILE":
        return `Actualizó campos de perfil: ${details.updatedFields ? details.updatedFields.join(", ") : "todos"}`;
      case "MEMBERSHIP_ACTIVATED":
        return `Activó membresía ${details.tier || "MECENAS"}${details.subscriptionId ? ` (${details.subscriptionId})` : ""}`;
      default:
        return detailsStr;
    }
  } catch {
    return detailsStr;
  }
}
