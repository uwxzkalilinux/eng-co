import { getRequestConfig } from "next-intl/server";

export default getRequestConfig(async ({ locale }) => ({
  locale: locale ?? "ar",
  timeZone: "Asia/Baghdad",
  messages: (await import(`../messages/${locale ?? "ar"}.json`)).default,
}));
