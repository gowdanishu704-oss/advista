import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";

/**
 * Legacy AI Smart Campaigns route. The former Audience & Lead Strategy screen now lives in the Advanced Settings of Step 2
 * (AI Campaign Preview); redirect so saved links keep working.
 */
async function RedirectInner({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<ReactNode> {
  const { id } = await params;
  redirect(`/ai-strategies/${encodeURIComponent(id)}?advanced=1`);
}

export default function LegacyAudienceRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <RedirectInner params={params} />
    </Suspense>
  );
}
