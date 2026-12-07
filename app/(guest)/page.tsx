import type { Metadata } from "next";
import {
	About,
	Benefits,
	EventSection,
	Faq,
	getLandingFaqs,
	Hero,
	LandingShell,
	landingJsonLd,
	Plans,
	Problem,
	serializeJsonLd,
	TrackQuiz,
	Tracks,
	Watch,
} from "@/features/landing";
import { getActiveEvent } from "@/lib/config/event";
import { site } from "@/lib/config/site";

// Static page, re-rendered hourly so the event hides itself after its end date.
export const revalidate = 3600;

const title = `${site.name} | Cisco CCNA & CyberOps training in Nigeria`;
// 1200×630 crop of hero-photo.jpg (the recommended link-preview size)
const ogImage = {
	url: "/static/images/hero-photo-og.jpg",
	width: 1200,
	height: 630,
	alt: `Students in a ${site.name} class at the Cisco Networking Academy`,
};

export const metadata: Metadata = {
	title: { absolute: title },
	description: site.description,
	alternates: { canonical: "/" },
	openGraph: {
		type: "website",
		url: "/",
		siteName: site.name,
		title,
		description: site.description,
		locale: "en_NG",
		images: [ogImage],
	},
	twitter: {
		card: "summary_large_image",
		title,
		description: site.description,
		images: [ogImage.url],
	},
};

export default function Home() {
	const event = getActiveEvent();
	const faqs = getLandingFaqs(event);

	return (
		<LandingShell event={event}>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(landingJsonLd(faqs)) }}
			/>
			<Hero />
			<About />
			<Tracks />
			<TrackQuiz />
			<Benefits />
			<Watch event={event} />
			<Problem />
			{event && <EventSection event={event} />}
			<Plans />
			<Faq items={faqs.map(({ q, a }) => ({ q, a }))} />
		</LandingShell>
	);
}
