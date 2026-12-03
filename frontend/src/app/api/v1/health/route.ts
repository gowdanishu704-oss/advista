import { apiSuccess, getRequestId } from "@/lib/apiResponse";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  return apiSuccess(
    {
      status: "ok",
      service: "advista-api",
      timestamp: new Date().toISOString(),
      demoMode: process.env.DEMO_MODE !== "false",
    },
    "Service healthy",
    200,
    requestId
  );
}
