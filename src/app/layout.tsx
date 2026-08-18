import type { Metadata } from "next";
import "@/app/globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL("https://primeuniontrucking.com"),
  title: {
    default: "Prime Union Trucking | Dispatch Support for Owner-Operators",
    template: "%s | Prime Union Trucking"
  },
  description:
    "Prime Union Trucking helps owner-operators manage dispatch communication, loads, documents, invoices, and business growth through one secure portal.",
  applicationName: "Prime Union Trucking",
  keywords: [
    "trucking dispatch",
    "owner operator dispatch",
    "truck dispatch services",
    "trucker portal",
    "fleet growth",
    "Prime Union Trucking"
  ],
  icons: {
    icon: "/images/prime-union-trucking-icon.png",
    shortcut: "/images/prime-union-trucking-icon.png",
    apple: "/images/prime-union-trucking-icon.png"
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Prime Union Trucking",
    title: "Prime Union Trucking | Turn Your Truck Into a Fleet",
    description:
      "Dispatch support, organized operations, and a secure portal built for owner-operators ready to grow.",
    images: [
      {
        url: "/images/prime-union-trucking-logo.png",
        width: 2000,
        height: 2000,
        alt: "Prime Union Trucking"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "Prime Union Trucking | Turn Your Truck Into a Fleet",
    description:
      "Dispatch support and a secure operating portal for owner-operators.",
    images: ["/images/prime-union-trucking-logo.png"]
  },
  robots: {
    index: true,
    follow: true
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
