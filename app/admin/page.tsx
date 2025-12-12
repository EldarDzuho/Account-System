import dynamic from "next/dynamic";

const AdminConsole = dynamic(() => import("@/components/dashboard/AdminConsole"), { ssr: false });

export default function AdminPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-16">
      <AdminConsole />
    </main>
  );
}
