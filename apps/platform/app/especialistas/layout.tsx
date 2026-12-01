import { EspecialistasLayoutClient } from "./EspecialistasLayoutClient";

export default function EspecialistasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <EspecialistasLayoutClient>{children}</EspecialistasLayoutClient>;
}
