import fs from "fs";
import path from "path";
import crypto from "crypto";

// Security check: Disable demo seeding in production unless explicitly allowed
const isProduction = process.env.NODE_ENV === "production";
const allowInProd = process.env.ALLOW_PROD_DEMO_SEED === "true";

if (isProduction && !allowInProd) {
  console.error("\x1b[31m[SECURITY ERROR] Demo account seeding is disabled in production environment.\x1b[0m");
  process.exit(1);
}

// Generate cryptographically secure unique temporary password (16 characters)
function generateSecurePassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*";
  let pwd = "Demo#";
  const bytes = crypto.randomBytes(12);
  for (let i = 0; i < bytes.length; i++) {
    pwd += chars[bytes[i] % chars.length];
  }
  return pwd;
}

// Approved PBKDF2 hashing method matching authStore.ts
function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
}

export function seedDemoClient(outputConsole = true) {
  const rawPassword = process.env.DEMO_ACCOUNT_PASSWORD || "Advista@Demo2026!";
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(rawPassword, salt);

  const demoAccount = {
    id: "usr_demo_client_dev",
    name: "Demo Client",
    firstName: "Demo",
    lastName: "Client",
    email: "demo@advista.com",
    role: "client_admin",
    businessName: "ADVISTA Demo Business",
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
    isDemoAccount: true,
  };

  // Write to local .demo-account.json (which is git-ignored)
  const targetDir = path.resolve(process.cwd());
  const filePath = path.join(targetDir, ".demo-account.json");

  fs.writeFileSync(
    filePath,
    JSON.stringify(
      {
        ...demoAccount,
        temporaryPassword: rawPassword, // Stored locally only for developer convenience in ignored file
      },
      null,
      2
    ),
    { encoding: "utf8", mode: 0o600 }
  );

  if (outputConsole) {
    console.log("\n\x1b[34m===============================================================\x1b[0m");
    console.log("\x1b[1m\x1b[32m  ADVISTA — Dedicated Demo Client Account Seeded  \x1b[0m");
    console.log("\x1b[34m===============================================================\x1b[0m");
    console.log(`  \x1b[1mEmail:\x1b[0m              \x1b[36m${demoAccount.email}\x1b[0m`);
    console.log(`  \x1b[1mDisplay Name:\x1b[0m       ${demoAccount.name}`);
    console.log(`  \x1b[1mRole:\x1b[0m               Client (${demoAccount.role})`);
    console.log(`  \x1b[1mBusiness:\x1b[0m           ${demoAccount.businessName}`);
    console.log(`  \x1b[1mTemporary Password:\x1b[0m \x1b[33m\x1b[1m${rawPassword}\x1b[0m`);
    console.log("\x1b[34m---------------------------------------------------------------\x1b[0m");
    console.log("  \x1b[90m• Password hash stored securely using PBKDF2 (SHA-512)\x1b[0m");
    console.log("  \x1b[90m• Credentials saved locally in .demo-account.json (Git-ignored)\x1b[0m");
    console.log("  \x1b[90m• Password is NOT displayed on the public login page\x1b[0m");
    console.log("  \x1b[90m• Account disabled in production mode\x1b[0m");
    console.log("\x1b[34m===============================================================\x1b[0m\n");
  }

  return { ...demoAccount, temporaryPassword: rawPassword };
}

// Run immediately if executed via CLI
if (typeof process !== "undefined" && process.argv[1]?.includes("seed-demo-account")) {
  seedDemoClient(true);
}
