import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { getPublicSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Privacy policy", alternates: { canonical: "/privacy" } };
export const revalidate = 3600;

export default async function PrivacyPage() {
  const { company } = await getPublicSettings();
  const contact = company.email || company.phone || "the contact details on our Contact page";
  return (
    <LegalPage title="Privacy policy" href="/privacy" updated="10 December 2026">
      <p>
        This policy explains what personal data {company.name} (&ldquo;we&rdquo;) collects through this website, why, and how you can control it. We aim to
        follow India&apos;s Digital Personal Data Protection Act, 2023.
      </p>
      <h2>What we collect</h2>
      <p>We only collect what you choose to send us in an enquiry or custom-printing form:</p>
      <ul>
        <li>Your name, phone number and delivery city, and your email address if you give one</li>
        <li>Optionally: company name, GSTIN, your message, and any artwork file you upload</li>
        <li>The products and quantities in your enquiry list</li>
      </ul>
      <p>
        We do not use advertising or tracking cookies, and we don&apos;t create customer accounts. To limit abuse of our forms we keep a short-lived,
        one-way scrambled (hashed) form of your IP address for up to two days. It cannot be used to identify you.
      </p>
      <h2>Stored only on your device</h2>
      <p>
        Your enquiry list, comparison list and the contact details you type into the form are saved in your own browser (local storage) so you don&apos;t
        lose them. They are not sent to us until you submit the form, and you can clear them at any time by clearing your browser data.
      </p>
      <h2>Why we use your data</h2>
      <ul>
        <li>To reply to your enquiry and prepare a quote</li>
        <li>To send you a confirmation email of your enquiry</li>
        <li>To keep a record of enquiries for our business follow-up</li>
      </ul>
      <p>We rely on your consent, given by ticking the box on the form. We never sell your data or use it for unrelated marketing.</p>
      <h2>Who processes it for us</h2>
      <p>We use trusted service providers to run this website. They process data only on our instructions:</p>
      <ul>
        <li>Supabase: secure database and file storage for enquiries</li>
        <li>Netlify: website hosting</li>
        <li>Resend: sending enquiry emails</li>
        <li>Cloudflare Turnstile: checking that form submissions come from people, not bots</li>
        <li>Telegram: instant notifications of new enquiries to the business owner</li>
      </ul>
      <p>Some of these providers may store data outside India.</p>
      <h2>How long we keep it</h2>
      <p>
        We keep enquiries for as long as needed to follow up and for our business records, and delete them when no longer needed. You can ask us to delete
        your data sooner (see below).
      </p>
      <h2>Your rights</h2>
      <p>
        You can ask us to access, correct or delete your personal data, or withdraw your consent, by contacting us at {contact}. Please mention your
        enquiry reference number if you have one.
      </p>
      <h2>Changes</h2>
      <p>If we change this policy we will update this page and the date above.</p>
    </LegalPage>
  );
}
