import ClearNotificationsOnMount from "@/components/ClearNotificationsOnMount";

export default function AdminPOLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ClearNotificationsOnMount type="new_po" />
      {children}
    </>
  );
}