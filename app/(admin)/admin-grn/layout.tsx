import ClearNotificationsOnMount from "@/components/ClearNotificationsOnMount";

export default function AdminGRNLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ClearNotificationsOnMount type="new_grn" />
      {children}
    </>
  );
}