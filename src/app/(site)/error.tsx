"use client";

import { ErrorView } from "@/components/site/error-view";

export default function SiteError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorView reset={retry} />;
}
