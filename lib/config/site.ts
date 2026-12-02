/** Contact details and identity used by the landing page, metadata and JSON-LD. */
export const site = {
  name: "Skillz'n'Cert",
  url: "https://www.skillzncert.com",
  tagline: "Empowering Students in Networking & Cybersecurity",
  description:
    "Get job-ready with Cisco's official curriculum: hands-on labs, expert instructors and globally recognised CCNA and CyberOps Associate certifications. Online or in person in Ilorin.",
  organization: "Sec-Concepts Networks",
  partnerLine: "A Sec-Concepts Networks project · Cisco Networking Academy partner",

  phone: "08039134906",
  phoneHref: "tel:08039134906",
  phoneInternational: "+2348039134906",
  email: "aliyuthayo@trainwithsec.com",

  address: {
    line: "Room 27, Kwara State Library, Ilorin",
    locality: "Ilorin",
    region: "Kwara",
    country: "NG",
  },
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Kwara+State+Library+Ilorin",

  /** WhatsApp is only for questions (registration happens on the site). */
  whatsapp: {
    url: "https://wa.me/2348039134906",
    askUrl:
      "https://wa.me/2348039134906?text=" +
      encodeURIComponent("Hello Skillz'n'Cert, I have a question about your training."),
  },

  /** Shown as text (no verified profile URLs yet). */
  socials: [
    { network: "Facebook", handle: "Sec-concepts Network" },
    { network: "X", handle: "@aliyuthayo" },
    { network: "Instagram", handle: "secconceptsnetwork" },
  ],
} as const;
