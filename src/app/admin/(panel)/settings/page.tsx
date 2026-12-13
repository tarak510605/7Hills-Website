import { SettingsForms } from "@/components/admin/settings-forms";
import { AdminHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/admin/auth";
import { adminSettings } from "@/lib/admin/queries";
import { telegramConfigured } from "@/lib/notify/telegram";
import { turnstileEnabled } from "@/lib/server/guard";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase } = await requireOwner();
  const { pub, notifications } = await adminSettings(supabase);
  return (
    <>
      <AdminHeader title="Settings" lead="Your business details and website content. Each section saves on its own." />
      <SettingsForms
        pub={pub}
        notifications={notifications}
        status={{ email: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM), telegram: telegramConfigured(), turnstile: turnstileEnabled() }}
      />
    </>
  );
}
