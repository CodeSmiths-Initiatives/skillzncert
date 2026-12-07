import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/toast/ToastContext";
import { site } from "@/lib/config/site";

const montserrat = Montserrat({
	variable: "--font-montserrat",
	subsets: ["latin"],
	display: "swap",
});

export const metadata: Metadata = {
	metadataBase: new URL(site.url),
	title: { default: site.name, template: `%s | ${site.name}` },
	description: site.description,
	applicationName: site.name,
	icons: {
		icon: "/static/images/sec logo.svg",
	},
};

// viewport-fit=cover lets env(safe-area-inset-*) work, so fixed bottom bars can clear the iPhone home indicator.
export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		// Public pages render light and stay static. The dashboard layout reads the `theme`
		// cookie and switches data-theme before paint (see components/theme/ThemeScript.tsx).
		<html lang="en" data-theme="light" className={montserrat.variable} suppressHydrationWarning>
			<body>
				<ToastProvider>{children}</ToastProvider>
			</body>
		</html>
	);
}
