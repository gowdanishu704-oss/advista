import fs from "node:fs";
import path from "node:path";

export type IntegrationStatus =
  | "Connected"
  | "Configured"
  | "Not Configured"
  | "Requires Authorization"
  | "Missing Permissions"
  | "Connection Failed";

export interface IntegrationHealthItem {
  id: string;
  name: string;
  status: IntegrationStatus;
  configured: boolean;
  mode: "live" | "demo" | "local" | "none";
  message: string;
  checkedAt: string;
  details?: Record<string, string | boolean>;
}

function hasEnv(name: string): boolean {
  const val = process.env[name]?.trim();
  if (!val) return false;
  if (val.includes("replace_with_")) return false;
  return true;
}

export async function checkAllIntegrationsHealth(): Promise<IntegrationHealthItem[]> {
  const checkedAt = new Date().toISOString();
  const demoMode = process.env.DEMO_MODE !== "false";

  // 1. Database
  const hasDbUrl = hasEnv("DATABASE_URL");
  const localStoreExists = fs.existsSync(path.join(process.cwd(), ".advista-auth.json"));
  const database: IntegrationHealthItem = hasDbUrl
    ? {
        id: "database",
        name: "Database",
        status: "Configured",
        configured: true,
        mode: "live",
        message: "DATABASE_URL is configured; relational driver migration pending.",
        checkedAt,
        details: { driver: "postgresql-pending", localJsonFallback: localStoreExists },
      }
    : {
        id: "database",
        name: "Database",
        status: localStoreExists ? "Connected" : "Not Configured",
        configured: localStoreExists,
        mode: "local",
        message: localStoreExists
          ? "Using local JSON file persistence (.advista-*.json)."
          : "No DATABASE_URL or local JSON store found.",
        checkedAt,
        details: { driver: "local-json" },
      };

  // 2. Authentication
  const hasAuthSecret = hasEnv("AUTH_SECRET");
  const authentication: IntegrationHealthItem = {
    id: "authentication",
    name: "Authentication",
    status: "Connected",
    configured: true,
    mode: hasAuthSecret ? "live" : "local",
    message: hasAuthSecret
      ? "Session authentication active with AUTH_SECRET."
      : "Session authentication active using local file-backed session store.",
    checkedAt,
    details: { hasAuthSecret, demoMode },
  };

  // 3. Google Sign-In
  const hasGoogleOAuth = hasEnv("GOOGLE_CLIENT_ID") && hasEnv("GOOGLE_CLIENT_SECRET");
  const googleSignIn: IntegrationHealthItem = {
    id: "google_signin",
    name: "Google Sign-In",
    status: hasGoogleOAuth ? "Configured" : "Not Configured",
    configured: hasGoogleOAuth,
    mode: hasGoogleOAuth ? "live" : "demo",
    message: hasGoogleOAuth
      ? "Google OAuth client credentials are configured."
      : "Google OAuth credentials not set; dev-consent fallback active in development.",
    checkedAt,
  };

  // 4. AI Text Generation
  const hasOpenAi = hasEnv("OPENAI_API_KEY");
  const hasGemini = hasEnv("GEMINI_API_KEY");
  const aiText: IntegrationHealthItem = {
    id: "ai_text",
    name: "AI Text Generation",
    status: hasOpenAi || hasGemini ? "Configured" : "Not Configured",
    configured: hasOpenAi || hasGemini,
    mode: hasOpenAi || hasGemini ? "live" : "demo",
    message: hasOpenAi || hasGemini
      ? `Configured with ${hasOpenAi ? "OpenAI" : "Gemini"} API key.`
      : "No AI text provider key configured; deterministic rule-based fallback active.",
    checkedAt,
    details: { openai: hasOpenAi, gemini: hasGemini },
  };

  // 5. AI Image Generation
  const hasImageModel =
    (hasOpenAi && hasEnv("OPENAI_IMAGE_MODEL")) || (hasGemini && hasEnv("GEMINI_IMAGE_MODEL"));
  const aiImage: IntegrationHealthItem = {
    id: "ai_image",
    name: "AI Image Generation",
    status: hasImageModel ? "Configured" : hasOpenAi || hasGemini ? "Configured" : "Not Configured",
    configured: hasOpenAi || hasGemini,
    mode: hasOpenAi || hasGemini ? "live" : "demo",
    message:
      hasOpenAi || hasGemini
        ? "AI image generation provider key is configured."
        : "No AI image provider key configured; SVG/PNG placeholder generator active.",
    checkedAt,
  };

  // 6. Media Storage
  const hasStorage = hasEnv("STORAGE_PROVIDER") && hasEnv("STORAGE_BUCKET");
  const mediaStorage: IntegrationHealthItem = {
    id: "media_storage",
    name: "Media Storage",
    status: hasStorage ? "Configured" : "Connected",
    configured: true,
    mode: hasStorage ? "live" : "local",
    message: hasStorage
      ? `Cloud storage configured (${process.env.STORAGE_PROVIDER}).`
      : "Using local filesystem storage (public/uploads).",
    checkedAt,
  };

  // 7. Meta
  const hasMetaApp = hasEnv("META_APP_ID") && hasEnv("META_APP_SECRET");
  const hasMetaToken = hasEnv("META_MARKETING_ACCESS_TOKEN") && hasEnv("META_AD_ACCOUNT_ID");
  const meta: IntegrationHealthItem = {
    id: "meta",
    name: "Meta Ads",
    status: hasMetaToken
      ? "Configured"
      : hasMetaApp
      ? "Requires Authorization"
      : "Not Configured",
    configured: hasMetaApp || hasMetaToken,
    mode: hasMetaToken ? "live" : "none",
    message: hasMetaToken
      ? "Meta Marketing API token and Ad Account ID configured."
      : hasMetaApp
      ? "Meta App configured; organization OAuth authorization required."
      : "Meta App credentials not configured.",
    checkedAt,
  };

  // 8. Google Ads
  const hasGoogleAds =
    hasEnv("GOOGLE_ADS_DEVELOPER_TOKEN") &&
    hasEnv("GOOGLE_ADS_CLIENT_ID") &&
    hasEnv("GOOGLE_ADS_CLIENT_SECRET");
  const googleAds: IntegrationHealthItem = {
    id: "google_ads",
    name: "Google Ads",
    status: hasGoogleAds ? "Requires Authorization" : "Not Configured",
    configured: hasGoogleAds,
    mode: hasGoogleAds ? "live" : "none",
    message: hasGoogleAds
      ? "Google Ads developer token and OAuth client configured; customer OAuth required."
      : "Google Ads credentials not configured.",
    checkedAt,
  };

  // 9. Razorpay
  const hasRazorpayKeys = hasEnv("RAZORPAY_KEY_ID") && hasEnv("RAZORPAY_KEY_SECRET");
  const hasRazorpayWebhook = hasEnv("RAZORPAY_WEBHOOK_SECRET");
  const razorpay: IntegrationHealthItem = {
    id: "razorpay",
    name: "Razorpay",
    status: hasRazorpayKeys ? "Configured" : "Not Configured",
    configured: hasRazorpayKeys,
    mode: hasRazorpayKeys ? "live" : "demo",
    message: hasRazorpayKeys
      ? `Razorpay keys configured${hasRazorpayWebhook ? " (with webhook secret)" : " (webhook secret missing)"}.`
      : "Razorpay keys not configured; wallet simulation mode active.",
    checkedAt,
    details: { webhookSecretConfigured: hasRazorpayWebhook },
  };

  // 10. WhatsApp
  const hasWhatsapp =
    hasEnv("WHATSAPP_APP_ID") &&
    hasEnv("WHATSAPP_CONFIGURATION_ID") &&
    hasEnv("WHATSAPP_WEBHOOK_VERIFY_TOKEN");
  const whatsapp: IntegrationHealthItem = {
    id: "whatsapp",
    name: "WhatsApp",
    status: hasWhatsapp ? "Requires Authorization" : "Not Configured",
    configured: hasWhatsapp,
    mode: hasWhatsapp ? "live" : "none",
    message: hasWhatsapp
      ? "WhatsApp Cloud API app configured; business phone authorization required."
      : "WhatsApp Cloud API credentials not configured.",
    checkedAt,
  };

  return [
    database,
    authentication,
    googleSignIn,
    aiText,
    aiImage,
    mediaStorage,
    meta,
    googleAds,
    razorpay,
    whatsapp,
  ];
}
