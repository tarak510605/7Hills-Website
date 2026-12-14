/** Home page copy. Owner-specific facts come from Admin → Settings, not from here. */
export const home = {
  hero: {
    title: "Paper cups made to the size, board and wall you need.",
    /** {cupRange} and {gsmRange} are filled from the live catalogue. */
    lead: "Cups from {cupRange} in {gsmRange} board, plus paper plates and plastic cups. Pick what you need, say how many pieces, and we send you a quote.",
    leadFallback: "Single, double and ripple wall paper cups, plus paper plates and plastic cups. Pick what you need, say how many pieces, and we send you a quote.",
  },
  categories: {
    title: "The range",
  },
  featured: {
    title: "Asked for most",
  },
  finder: {
    title: "Not sure which cup? Start with what you serve.",
    lead: "Three questions, then a recommendation for size, GSM and wall type, with the reasons.",
  },
  printing: {
    title: "Your logo on every cup that leaves the counter.",
    lead: "Send your artwork, cup size and quantity. We reply with print options, a proof and a quote.",
    cta: "Start a print enquiry",
  },
  process: {
    title: "From board to carton",
    lead: "Every cup starts as a flat, curved sheet of board and a round base. Pick a size to see its blank drawn to scale.",
  },
  why: {
    title: "Why buyers order from us",
  },
  faq: {
    title: "Before you order",
  },
  closing: {
    title: "Tell us what you need and we'll quote it.",
    lead: "Send an enquiry list or a message. A person replies, usually by phone or WhatsApp.",
  },
} as const;
