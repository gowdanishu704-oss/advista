import { apiError, apiSuccess, requireAdmin } from "@/lib/apiResponse";
import { checkAllIntegrationsHealth } from "@/lib/integrationHealth";

export async function GET(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const integrations = await checkAllIntegrationsHealth();
    return apiSuccess(
      {
        integrations,
        summary: {
          total: integrations.length,
          connected: integrations.filter((i) => i.status === "Connected").length,
          configured: integrations.filter((i) => i.status === "Configured").length,
          notConfigured: integrations.filter((i) => i.status === "Not Configured").length,
          requiresAuthorization: integrations.filter(
            (i) => i.status === "Requires Authorization"
          ).length,
        },
      },
      "Integration health status retrieved",
      200,
      auth.requestId
    );
  } catch (error) {
    console.error("Integration health check failed:", error);
    return apiError(
      "HEALTH_CHECK_FAILED",
      "Failed to evaluate integration health",
      500,
      auth.requestId
    );
  }
}
