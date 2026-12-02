import { site } from "@/lib/config/site";
import type { FaqItem } from "./faq-data";

/** schema.org JSON-LD for the landing page. */
export function landingJsonLd(faqs: FaqItem[]) {
  const org = {
    "@type": "EducationalOrganization",
    "@id": `${site.url}/#organization`,
    name: site.name,
    url: site.url,
    description: site.description,
    email: site.email,
    telephone: site.phoneInternational,
    logo: `${site.url}/static/images/sec%20logo.svg`,
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.line,
      addressLocality: site.address.locality,
      addressRegion: site.address.region,
      addressCountry: site.address.country,
    },
    parentOrganization: { "@type": "Organization", name: site.organization },
  };

  const course = (name: string, description: string) => ({
    "@type": "Course",
    name,
    description,
    provider: { "@id": `${site.url}/#organization` },
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      course(
        "CCNA Track",
        "Cisco CCNA training across three modules (ITN, SRWE, ENSA) with hands-on labs and a discounted exam voucher."
      ),
      course(
        "CyberOps Associate",
        "Cisco CyberOps Associate training covering security monitoring, host-based and network intrusion analysis."
      ),
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

/** Serialise for a <script type="application/ld+json"> tag without breaking out of it. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
