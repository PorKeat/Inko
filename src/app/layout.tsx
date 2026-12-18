import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: {
    default: "Inko — Ideas, drawn in ink",
    template: "%s · Inko",
  },
  description:
    "Inko is a calm, local-first whiteboard for sketching ideas, mapping flows, and thinking visually. No sign-up. No clutter.",
  applicationName: "Inko",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/inko-mark.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/inko-180.png", sizes: "180x180" }],
  },
  openGraph: {
    title: "Inko — Ideas, drawn in ink",
    description:
      "A calm, local-first whiteboard for sketches, flows, and half-formed thoughts.",
    siteName: "Inko",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f9fd",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: 'window.EXCALIDRAW_ASSET_PATH = "/excalidraw-assets/";',
          }}
        />
      </head>
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
