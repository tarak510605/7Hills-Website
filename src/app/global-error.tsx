"use client";

/**
 * Last-resort page when the root layout itself fails. It replaces the whole
 * document, so it can't rely on the site's stylesheet or font: inline styles only.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f5f6f1", color: "#17201b", fontFamily: "system-ui, sans-serif" }}>
        <title>Something went wrong · 7 Hills Paper Products</title>
        <main style={{ maxWidth: 480, padding: 24 }}>
          <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Something went wrong</h1>
          <p style={{ color: "#4a554e", lineHeight: 1.6, margin: "0 0 24px" }}>
            The page couldn&apos;t load. Please try again in a moment. Your enquiry list is saved on this device.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ height: 44, padding: "0 20px", border: 0, borderRadius: 6, background: "#1f4d33", color: "#f5f6f1", fontWeight: 600, fontSize: 16, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
