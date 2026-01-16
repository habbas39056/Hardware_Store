import ClearNotificationsOnMount from "@/components/ClearNotificationsOnMount";

export default function StorePOLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ClearNotificationsOnMount type={["new_po", "po_approved"]} />
      {children}
    </>
  );
}