import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/products",
  "/products/paper-cups",
  "/products/paper-cups/150ml-coffee-cup",
  "/enquiry",
  "/cup-finder",
  "/compare",
  "/guide",
  "/custom-printing",
  "/about",
  "/contact",
  "/privacy",
  "/does-not-exist",
];

test.describe("Accessibility (axe, WCAG 2.1 AA)", () => {
  for (const path of PAGES) {
    test(`no serious violations on ${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const res = await page.goto(path);
      if (path.includes("150ml") && res?.status() === 404) test.skip(true, "Sample product not in live catalogue");
      // Scroll through so lazy content is present.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 30));
        }
      });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        serious.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`),
      ).toEqual([]);
    });
  }

  test("keyboard: skip link and visible focus", async ({ page, isMobile }) => {
    test.skip(isMobile, "Keyboard test on desktop only");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
  });
});
