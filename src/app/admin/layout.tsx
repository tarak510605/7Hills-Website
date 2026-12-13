import type { Metadata } from "next";
import { MotionProvider } from "@/components/ui/motion";
import { Toaster } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · 7 Hills Admin" },
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <MotionProvider>
      {/* Apply the saved admin theme before paint to avoid a flash. */}
      <script
        dangerouslySetInnerHTML={{
          __html: "try{var t=localStorage.getItem('7h:admin-theme');if(t)document.documentElement.dataset.adminTheme=t}catch(e){}",
        }}
      />
      <div className="admin-root min-h-dvh">{children}</div>
      <Toaster />
    </MotionProvider>
  );
}
