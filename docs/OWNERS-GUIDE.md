# Owner's guide

Everything you need to run your website, in plain words. Keep this page handy.

**Your admin address:** `https://YOUR-WEBSITE/admin` (bookmark it). Sign in with your email and password.

---

## Add a product

1. Click **Products** in the left menu, then **Add product**.
2. Type the **Product name** (for example "150 ml Coffee Cup"). The web address fills itself in.
3. Choose the **Category**.
4. Under **Photos**, click **Choose photos** (or drag photos in). You can use phone photos; they are resized automatically. The first photo is the main one, and you can drag photos to change the order. Under each photo, write a few words describing it (for example "White 150 ml paper cup, side view").
5. Fill in what you know under **Specifications** and **Packing & ordering**. Anything left empty is simply not shown.
6. Under **Price**, choose how the price appears:
   - **Show price**: "₹410 per 1,000 pcs"
   - **Starting from**: "From ₹410 per 1,000 pcs"
   - **Request price**: "Price on request" (no number shown)
7. Tick **Show on website** when you're ready for buyers to see it.
8. Click **Save product** at the bottom (or press Ctrl + S).

Tip: click **Live preview** at the top to see how the page will look before saving.

Tip: to add a similar product quickly, go to **Products**, click the **copy** icon next to an existing product, then change what's different.

## Change a price

- **One product:** open it from **Products**, change the price, and click **Save product**.
- **Many products at once:** click **Quick price edit**. Change the prices in the table; changed rows turn yellow. Click **Save prices**. Nothing changes until you save, and you can click the ↺ arrow on a row to undo it.

Prices are always shown as **excluding GST**. To hide every price on the site at once, go to **Settings → Price display** and tick **Hide all prices**.

## Hide a product (without deleting it)

In **Products**, click the **eye** icon next to the product. A crossed-out eye means it is hidden from the website. Click again to show it.

## Delete a product

Click the **bin** icon. A message appears with **Undo** in case it was a mistake. Deleted products also wait in **Recently deleted** at the bottom of the Products page, where you can restore them later.

## Read and handle enquiries

You will get an **email** and/or a **Telegram message** for every new enquiry (set this up once in **Settings → Enquiry alerts**).

1. Click **Enquiries** in the menu. The number badge shows unread ones; unread rows are highlighted.
2. Click an enquiry to see what they want, their quantities and notes.
3. Use the **WhatsApp**, **Call** or **Email** buttons to reply. WhatsApp opens with a greeting and their reference number already written. Email is optional for buyers, so some enquiries have only a phone number; the Email button is hidden for those.
4. Set the **Status** as you go: *New → Contacted → Quoted → Won* (or *Lost*).
5. Write **Private notes** (only you can see them), for example the price you quoted, and click **Save notes**.

Custom printing enquiries may include the buyer's logo. Click **Download artwork** to see it.

To keep a spreadsheet of enquiries, click **Export CSV** on the Enquiries page.

## Update your business details

**Settings** holds your phone, WhatsApp number, address, business hours, the home page questions (FAQ), the "Why 7 Hills" points and more. Each section has its own **Save** button. Changes appear on the website within a few seconds.

Please only fill in **Years in business**, **Production capacity**, **Certifications** and **Clients** if they are true and you can back them up. They stay hidden until filled in.

## Sample products

The website comes with a few **SAMPLE** products (marked with a yellow "Sample" tag) so you can see the design. They have made-up specs and prices and **cannot be published**. Either delete them, or open one, replace everything with your real details, untick **Sample product** at the bottom, and then publish it.

## Many products at once (spreadsheet)

**Import / export** lets you download all products as a spreadsheet, edit them in Excel or Google Sheets, and upload them back. You'll see a preview with any problems before anything changes. Photos are still added in the product editor.

- **Only two columns are required:** *Product name* and *Category* (Paper cups, Paper plates or Plastic cups). Fill in the rest when you know it. The website only shows what's filled in.
- **Headings explain the choices,** for example *Wall (single / double / ripple)* or *Show on website (yes / no)*. Values can be typed naturally: "Double wall", "carton", "per piece" and "Hot & cold" all work.
- **Prices:** if you fill in *Price* and leave *Show price as* blank, the exact price is shown. With no price, it says "price on request".
- **Updating products is safe:**
  - Rows are matched by *Web address*, or by name when that's blank.
  - Only cells that have something in them change. Blank cells and missing columns keep the current value.
  - So a file with just *Product name*, *Category* and *Price* updates prices and nothing else.
  - To clear a value, use the product editor.
- **New products stay hidden** unless *Show on website* says yes.
- **Edited in the product editor only:** short description, material and lead time.

## Many products with photos at once (import script)

If you have a folder of photos, the import script adds products **and** their photos in one go. Run it on your computer, from the project folder.

1. Copy `catalog/products.example.json` to `catalog/products.json` and fill in one entry per product. The example lists every field you can use.
2. Put the photos in `catalog/images/`. Either list them under `"images"` for each product, or name the files after the product's slug: `150ml-coffee-cup.jpg`, then `150ml-coffee-cup-2.jpg` and so on.
3. Check the file first with `npm run catalog:import -- --dry-run`. Nothing is changed, and any mistakes are listed with the product they belong to.
4. Import with `npm run catalog:import`. Products stay hidden until they have `"is_published": true`, or you add `-- --publish` to publish all of them.

Running it again updates the same products (matched by slug) instead of making copies. A product's photos are only replaced when the file lists photos for it; otherwise the photos you uploaded in the admin stay.

### Demo products for trying the site

`npm run catalog:demo` adds 12 demo products with drawn product pictures and publishes them, so you can see the full site before your real photos are ready. Their addresses start with `demo-`, and their descriptions say their specs and prices are not real.

**Remove them before the site goes live:** `npm run catalog:demo -- --remove`.

## If something goes wrong

- Forgot your password? On the sign-in page, type your email and click **Forgot password?**.
- A message in red tells you exactly what to fix; nothing is lost.
- If you leave a product page with unsaved changes, the site asks before throwing them away.
