import "server-only";
import { env, isConfigured } from "@/config/env";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { createGraphClient, type GraphClient } from "./graph";

const context = (accountId: string) => `instagram-token:${accountId}`;

export function sealToken(token: string, accountId: string): string {
  return encryptSecret(token, context(accountId), env("encryption").INTEGRATION_ENCRYPTION_KEY);
}

export function openToken(sealed: string, accountId: string): string {
  return decryptSecret(sealed, context(accountId), env("encryption").INTEGRATION_ENCRYPTION_KEY);
}

export function isInstagramConfigured(): boolean {
  return isConfigured("meta", "encryption");
}

export function graphFromEnv(): GraphClient {
  const meta = env("meta");
  return createGraphClient({
    appId: meta.META_APP_ID,
    appSecret: meta.META_APP_SECRET,
    loginConfigId: meta.META_LOGIN_CONFIG_ID,
    version: meta.META_GRAPH_API_VERSION,
    redirectUri: meta.META_REDIRECT_URI,
    fakeOrigin: meta.META_FAKE_ORIGIN,
  });
}
