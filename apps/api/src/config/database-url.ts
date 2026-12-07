export function databaseUrl(
  env: Record<string, string | undefined>,
  direct = false,
): string | undefined {
  if (env.VERCEL_ENV === "preview") {
    const key = direct ? "NF_PREVIEW_DATABASE_URL_UNPOOLED" : "NF_PREVIEW_DATABASE_URL";
    const url = env[key];
    if (!url) throw new Error(`Configuration Preview invalide : ${key} est requise.`);
    return url;
  }
  return direct ? env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL : env.DATABASE_URL;
}
