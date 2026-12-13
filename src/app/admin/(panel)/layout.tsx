import { AdminSidebar } from "@/components/admin/sidebar";
import { requireOwner } from "@/lib/admin/auth";
import { unreadCount } from "@/lib/admin/queries";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { supabase } = await requireOwner();
  const unread = await unreadCount(supabase);
  return (
    <div className="lg:flex">
      <AdminSidebar unread={unread} />
      <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        {children}
      </main>
    </div>
  );
}
