import ClearNotificationsOnMount from "@/components/ClearNotificationsOnMount";

export default function StorePODetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ClearNotificationsOnMount type="po_approved" />
      {children}
    </>
  );
}