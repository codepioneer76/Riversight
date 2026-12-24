import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RIVERSIGHT",
  description: "River monitoring, GIS and river-engineering research platform. All monitoring data is simulated.",
  keywords: "river monitoring, IoT, telemetry, GIS, hydrology, LAD, sediment, bathymetry, predictive analytics",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full">
        {children}
      </body>
    </html>
  );
}
