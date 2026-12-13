/**
 * English UI strings. To add Telugu later: copy this file to te.ts, translate
 * the values (keep the keys), and add it to ./index.ts. Long-form page copy
 * lives in src/content/en/* for the same reason.
 */
export const en = {
  nav: {
    products: "Products",
    cupFinder: "Cup Finder",
    guide: "Size & GSM guide",
    helpChoose: "Help me choose",
    compare: "Compare products",
    cupFinderNote: "Three questions, then a recommendation",
    guideNote: "What ml, GSM and wall types mean",
    compareNote: "Up to 3 products side by side",
    customPrinting: "Custom printing",
    about: "About",
    contact: "Contact",
    enquiryList: "Enquiry list",
    skipToContent: "Skip to content",
    menu: "Menu",
    close: "Close",
  },
  cta: {
    browse: "Browse products",
    sendEnquiry: "Send an enquiry",
    addToEnquiry: "Add to enquiry list",
    added: "Added to enquiry list",
    viewList: "View list",
    whatsapp: "Chat on WhatsApp",
    sendOnWhatsApp: "Send on WhatsApp instead",
    compare: "Compare",
    quickView: "Quick view",
    viewDetails: "View details",
    printSpec: "Print spec sheet",
    findMyCup: "Find my cup",
  },
  price: {
    excl: "excl. GST",
    onRequest: "Price on request",
  },
  common: {
    sample: "Sample",
    loading: "Loading",
    retry: "Try again",
    undo: "Undo",
    remove: "Remove",
    clearAll: "Clear all",
    results: (n: number) => `${n} ${n === 1 ? "product" : "products"}`,
  },
  footer: {
    explore: "Explore",
    company: "Company",
    legal: "Legal",
    privacy: "Privacy policy",
    terms: "Terms of use",
    pricesNote: "All prices are indicative and exclude GST. Final prices are confirmed in your quote.",
  },
} as const;

export type Dictionary = typeof en;
