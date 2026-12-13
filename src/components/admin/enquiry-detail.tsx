"use client";

import { Download, Loader2, Mail, MessageCircle, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { artworkUrl, updateEnquiry } from "@/lib/admin/actions";
import { waLink } from "@/lib/domain/whatsapp";
import { ENQUIRY_STATUSES, type EnquiryRecord, type EnquiryStatus } from "@/types/enquiry";

const STATUS_HELP: Record<EnquiryStatus, string> = {
  new: "Not yet handled",
  contacted: "You've spoken to them",
  quoted: "You've sent a price",
  won: "They ordered",
  lost: "Didn't go ahead",
};

/** Interactive side of the enquiry page: status, private notes, reply shortcuts, artwork. */
export function EnquiryActions({ enquiry }: { enquiry: EnquiryRecord }) {
  const [status, setStatus] = useState(enquiry.status);
  const [notes, setNotes] = useState(enquiry.owner_notes ?? "");
  const [savedNotes, setSavedNotes] = useState(enquiry.owner_notes ?? "");
  const [busy, setBusy] = useState(false);

  // Opening an enquiry marks it as read.
  useEffect(() => {
    if (!enquiry.is_read) void updateEnquiry(enquiry.id, { is_read: true });
  }, [enquiry.id, enquiry.is_read]);

  const changeStatus = async (s: EnquiryStatus) => {
    const prev = status;
    setStatus(s);
    const r = await updateEnquiry(enquiry.id, { status: s });
    if (!r.ok) {
      setStatus(prev);
      toast(r.error, { tone: "error" });
    } else toast(`Marked as ${s}`);
  };

  const saveNotes = async () => {
    setBusy(true);
    const r = await updateEnquiry(enquiry.id, { owner_notes: notes });
    setBusy(false);
    if (!r.ok) return toast(r.error, { tone: "error" });
    setSavedNotes(notes);
    toast("Notes saved");
  };

  const openArtwork = async () => {
    if (!enquiry.artwork_path) return;
    const r = await artworkUrl(enquiry.artwork_path);
    if (!r.ok) return toast(r.error, { tone: "error" });
    window.open(r.data.url, "_blank", "noopener");
  };

  const firstName = enquiry.name.split(" ")[0] ?? enquiry.name;
  const wa = waLink(enquiry.phone, `Hello ${firstName}, this is 7 Hills Paper Products regarding your enquiry ${enquiry.reference}.`);
  const btn = "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control border border-line-strong px-4 font-semibold hover:border-forest";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn} bg-forest text-paper`}>
            <MessageCircle className="size-4" aria-hidden /> WhatsApp
          </a>
        )}
        <a href={`tel:${enquiry.phone.replace(/[^\d+]/g, "")}`} className={btn}>
          <Phone className="size-4" aria-hidden /> Call
        </a>
        {enquiry.email && (
        <a href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`Your enquiry ${enquiry.reference}`)}`} className={btn}>
          <Mail className="size-4" aria-hidden /> Email
        </a>
        )}
      </div>

      {enquiry.artwork_path && (
        <Button variant="outline" className="w-full" onClick={openArtwork}>
          <Download className="size-4" aria-hidden /> Download artwork
        </Button>
      )}

      <fieldset>
        <legend className="text-sm font-semibold">Status</legend>
        <div className="mt-2 grid gap-2">
          {ENQUIRY_STATUSES.map((s) => (
            <label key={s} className="flex cursor-pointer items-center gap-3 rounded-control border border-line px-3 py-2 has-[:checked]:border-forest has-[:checked]:bg-paper-deep">
              <input type="radio" name="status" value={s} checked={status === s} onChange={() => void changeStatus(s)} className="accent-forest" />
              <span className="font-semibold capitalize">{s}</span>
              <span className="text-sm text-ink-muted">{STATUS_HELP[s]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="owner-notes" className="text-sm font-semibold">
          Private notes
        </label>
        <p className="text-xs text-ink-muted">Only you can see these, e.g. the price you quoted or when to follow up.</p>
        <textarea id="owner-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} maxLength={5000} className={`${controlClass} mt-2`} />
        <Button size="sm" className="mt-2" onClick={saveNotes} disabled={busy || notes === savedNotes}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} {notes === savedNotes ? "Saved" : "Save notes"}
        </Button>
      </div>
    </div>
  );
}
