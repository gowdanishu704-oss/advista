export const campaignService = {
  async list(params?: { platform?: string; status?: string; search?: string }) {
    const qs = new URLSearchParams();
    if (params?.platform) qs.set("platform", params.platform);
    if (params?.status) qs.set("status", params.status);
    if (params?.search) qs.set("search", params.search);
    const res = await fetch(`/api/v1/campaigns?${qs.toString()}`, { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message || "Failed to load campaigns");
    return json;
  },

  async updateStatus(id: string, status: "Active" | "Paused") {
    const res = await fetch(`/api/v1/campaigns/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message || "Failed to update campaign");
    return json;
  },
};
