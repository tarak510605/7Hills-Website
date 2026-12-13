import { expect, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;

test.describe("Browse → enquiry list → submit → admin inbox", () => {
  test("a buyer can find a product, add it and send an enquiry", async ({ page, isMobile }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Paper cups made");

    // Browse
    await page.getByRole("link", { name: "Browse products" }).first().click();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole("heading", { level: 1, name: "All products" })).toBeVisible();

    // Instant search filters the grid and updates the URL
    await page.getByLabel("Search products").fill("150 ml");
    await expect(page.getByText(/^\d+ products?$/)).toBeVisible();
    await expect(page).toHaveURL(/q=150/);
    const firstCard = page.locator("article").first();
    const productName = (await firstCard.getByRole("heading", { level: 3 }).innerText()).trim();
    await firstCard.getByRole("heading", { level: 3 }).getByRole("link").click();

    // Product detail: spec table and diagram are present
    await expect(page.getByRole("heading", { level: 1, name: productName })).toBeVisible();
    await expect(page.getByRole("table", { name: /specifications/i })).toBeVisible();
    await expect(page.getByRole("img", { name: /Dimension drawing/ })).toBeVisible();

    // Add to enquiry list with a quantity
    await page.getByLabel("Quantity", { exact: true }).first().fill("12");
    await page.getByRole("button", { name: "Add to enquiry list" }).click();
    await expect(page.getByText(`${productName} added to your enquiry list`)).toBeVisible();

    // Go to the list (header link on desktop, bottom bar on mobile)
    if (isMobile) await page.getByRole("link", { name: /Enquiry list \(1\)/ }).click();
    else await page.getByRole("banner").getByRole("link", { name: /Enquiry list/ }).click();
    await expect(page).toHaveURL(/\/enquiry$/);
    await expect(page.getByRole("link", { name: productName })).toBeVisible();
    await expect(page.getByLabel(`Quantity for ${productName}`)).toHaveValue("12");

    // Edit quantity and add a note
    await page.getByLabel(`Quantity for ${productName}`).fill("20");
    await page.getByLabel(`Note for ${productName}`).fill("Need samples first");

    // Validation shows friendly messages
    await page.getByRole("button", { name: /Send enquiry/ }).click();
    await expect(page.getByText("Please enter your name.")).toBeVisible();

    // Fill contact details
    const stamp = Date.now();
    const buyer = `E2E Buyer ${stamp}`;
    await page.getByLabel("Your name").fill(buyer);
    await page.getByLabel(/Company/).fill("Test Cafe");
    await page.getByLabel("Phone / WhatsApp").fill("9876543210");
    await page.getByLabel("Email", { exact: true }).fill("buyer@example.com");
    await page.getByLabel("Delivery city").fill("Tirupati");
    await page.getByLabel(/I agree/).check();
    await page.getByRole("button", { name: /Send enquiry for 1 product/ }).click();

    // Confirmation with reference number; list is cleared
    const ref = page.getByTestId("enquiry-reference");
    await expect(ref).toHaveText(/^7H-\d{6}-[2-9A-HJ-NP-Z]{4}$/);
    const reference = (await ref.innerText()).trim();
    await page.goto("/enquiry");
    await expect(page.getByText("Your enquiry list is empty")).toBeVisible();

    // Owner sees it in the admin inbox (needs a real Supabase project and owner login)
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
      test.info().annotations.push({ type: "skipped-step", description: "Admin inbox not checked: set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (needs Supabase)" });
      return;
    }
    await page.goto("/admin/login");
    await page.getByLabel("Email", { exact: true }).fill(ADMIN_EMAIL ?? "");
    await page.getByLabel("Password").fill(ADMIN_PASSWORD ?? "");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await page.goto(`/admin/enquiries?q=${encodeURIComponent(reference)}`);
    const row = page.getByRole("row", { name: new RegExp(buyer) });
    await expect(row).toBeVisible();
    await row.getByRole("link", { name: new RegExp(buyer) }).click();
    await expect(page.getByRole("heading", { level: 1, name: buyer })).toBeVisible();
    await expect(page.getByText(productName)).toBeVisible();
    await expect(page.getByText("Note: Need samples first")).toBeVisible();
  });

  test("the WhatsApp fallback carries the list", async ({ page }) => {
    await page.goto("/products/paper-cups/65ml-tea-cup-plain");
    // The not-found page has no add button (and dev mode doesn't always send a 404 status).
    test.skip((await page.getByRole("button", { name: "Add to enquiry list" }).count()) === 0, "Sample product not available (live catalogue)");
    await page.getByRole("button", { name: "Add to enquiry list" }).click();
    await page.goto("/enquiry");
    const wa = page.getByRole("link", { name: "Send on WhatsApp instead" });
    test.skip((await wa.count()) === 0, "No WhatsApp number configured in Settings");
    await expect(wa).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=.*Tea%20Cup/);
  });

  test("compare holds up to three products", async ({ page }) => {
    // Compare lives on the product page (cards offer "Add to list" instead).
    await page.goto("/products");
    const links = page.locator("article h3 a");
    const count = Math.min(4, await links.count());
    test.skip(count < 4, "Needs at least 4 products");
    const hrefs = await Promise.all([0, 1, 2, 3].map((i) => links.nth(i).getAttribute("href")));
    for (const [i, href] of hrefs.entries()) {
      await page.goto(href!);
      await page.getByRole("button", { name: /^Compare$/ }).click();
      if (i < 3) await expect(page.getByRole("button", { name: /Added to compare/ })).toBeVisible();
    }
    await expect(page.getByText(/compare up to 3 products/i)).toBeVisible();
    await page.goto("/compare");
    await expect(page.getByRole("table", { name: /comparison of 3 products/i })).toBeVisible();
  });

  test("Cup Finder recommends products", async ({ page }) => {
    await page.goto("/cup-finder?serve=coffee");
    await expect(page.getByRole("heading", { name: "How much per cup?" })).toBeVisible();
    await page.getByText("Large", { exact: true }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "See recommendation" }).click();
    await expect(page.getByText("Paper weight")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Products that fit|right cup for you/ })).toBeVisible();
  });
});
