import ClearNotificationsOnMount from "@/components/ClearNotificationsOnMount";

export default function StoreReceivePurchaseLayout({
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