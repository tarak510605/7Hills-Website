import { brandOgImage, OG_SIZE } from "@/lib/seo/og";

export const alt = "7 Hills Paper Products: paper cups, plates and plastic cups";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return brandOgImage({ eyebrow: "Paper cups, paper plates and plastic cups", title: "Paper cups made to the size, board and wall you need.", detail: "Browse specs and send an enquiry for a bulk quote." });
}
