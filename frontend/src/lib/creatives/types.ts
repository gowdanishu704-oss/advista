export const MAX_CUSTOMER_PROMPT_LENGTH = 200_000;
export const TARGET_IMAGE_PROMPT_LENGTH = 1_800;
export const MAX_CLOUDFLARE_PROMPT_LENGTH = 2_000;

export interface GenerateCreativesRequest {
  campaignDraftId?: string;
  businessName?: string;
  businessDescription: string;
  productsOrServices?: string;
  objective?: string;
  keywords?: string[];
  location?: string;
  audience?: string;
  preferredStyle?: string;
  aspectRatio?: "1:1" | "4:5" | "16:9";
  count?: number;
}

export interface CreativeConcept {
  title: string;
  headline: string;
  primaryText: string;
  description: string;
  cta: string;
  keywords: string[];
  imagePrompt: string;
}

export interface CreativeAssetItem {
  id: string;
  title: string;
  headline: string;
  primaryText: string;
  description: string;
  cta: string;
  imageUrl: string;
  aspectRatio: string;
  source: "gemini" | "upload";
  status: "ready" | "failed";
  error?: string;
}

export interface StoredCreativeMetadata {
  id: string;
  campaignDraftId?: string;
  organizationId?: string;
  filePath: string;
  mimeType: string;
  sizeBytes: number;
  businessDescription: string;
  imagePrompt?: string;
  concept?: CreativeConcept;
  provider: "gemini" | "upload";
  model?: string;
  parentCreativeId?: string;
  createdAt: string;
}
