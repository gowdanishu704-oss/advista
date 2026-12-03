export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export const authService = {
  async login(email: string, password: string): Promise<{ user: AuthUser; token: string }> {
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message || "Login failed");
    return { user: json.user, token: json.token };
  },

  async logout(): Promise<void> {
    await fetch("/api/v1/auth/logout", { method: "POST" });
  },

  async me(): Promise<AuthUser | null> {
    const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    return json.user ?? json.data?.user ?? null;
  },
};
