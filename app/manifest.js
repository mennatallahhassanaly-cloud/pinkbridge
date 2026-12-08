// PWA manifest: lets phones install PinkBridge like a normal app.
// The brand name is the same in every language.
export default function manifest() {
  return {
    name: "PinkBridge",
    short_name: "PinkBridge",
    description: "PinkBridge · متابعة رعاية سرطان الثدي · Breast cancer care follow-up",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#faf7f5",
    theme_color: "#822345",
    categories: ["medical", "health"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
