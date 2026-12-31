import "@fontsource-variable/noto-sans-devanagari/index.css";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import SiteMotion from "@/components/SiteMotion";
export const metadata = {
  title: "CitiNeeti · Malwa-Nagar",
  description:
    "Explore ten years of municipal policy in a synthetic Indian city.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteMotion />
        {children}
      </body>
    </html>
  );
}
