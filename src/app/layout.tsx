import "@fontsource-variable/noto-sans-devanagari/index.css";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
export const metadata = {
  title: "CitiNeeti · Malwa-Nagar",
  description:
    "Explore ten years of municipal policy in a synthetic Indian city.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
