import "./globals.css";
import RegisterSW from "@/components/RegisterSW";
import I18nProvider from "@/components/I18nProvider";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  const name = t("common.appName");
  return {
    title: { default: name, template: `%s · ${name}` },
    description: t("meta.description"),
    applicationName: name,
    appleWebApp: { capable: true, title: name, statusBarStyle: "default" },
    icons: { apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport = {
  themeColor: "#822345",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }) {
  const { locale, dir, dict } = await getI18n();
  // The awareness articles (dict.learn) are rendered on the server only, so they
  // are not sent to the browser with every page.
  const clientDict = { ...dict };
  delete clientDict.learn;
  return (
    <html lang={locale} dir={dir}>
      <body className="font-sans antialiased">
        <I18nProvider locale={locale} dict={clientDict}>
          {children}
        </I18nProvider>
        <RegisterSW />
      </body>
    </html>
  );
}
