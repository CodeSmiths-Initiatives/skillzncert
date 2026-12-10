import type { LandingEvent } from "@/lib/config/event";
import { site } from "@/lib/config/site";
import { PLAN_CATEGORY_INFO, formatNaira, tierLabel } from "@/lib/landing/plans";

export type FaqItem = {
  q: string;
  a: string;
  /** Content still to be confirmed by the team (not shown on the page). */
  todo?: string;
};

function feeAnswer(event: LandingEvent | null): string {
  const lines = PLAN_CATEGORY_INFO.map(
    (info) =>
      `${info.shortLabel}: ` +
      info.plans.map(({ tier, config }) => `${tierLabel(tier)} ₦${formatNaira(config.amount)}`).join(", ")
  );
  return (
    `Yes, with three plans (Gold, Silver and Bronze) in each category. ${lines.join(". ")}. ` +
    "Silver and Bronze can be paid in instalments." +
    (event ? " The Linux Administration training is free." : "")
  );
}

/** FAQ content (used for the page and the FAQPage JSON-LD). */
export function getLandingFaqs(event: LandingEvent | null): FaqItem[] {
  return [
    {
      q: "What is Skillz'n'Cert?",
      a: "A Sec-Concepts Networks project and Cisco Networking Academy partner offering hands-on training for the Cisco CCNA and CyberOps Associate certifications.",
    },
    {
      q: "Who can participate?",
      a: "Undergraduates, graduates and IT/SIWES students can join the CCNA and CyberOps Associate tracks. Secondary school leavers can start with the beginner Networking Basics or Cybersecurity Essentials courses.",
      todo: "TODO: confirm eligibility wording with the team (drafted from the tracks section; the old site said undergraduates only).",
    },
    {
      q: "How do I register?",
      a:
        "Choose a plan in the Plans section and click Register. You'll create an account, fill in the application form and pay online. Questions first? Ask us on WhatsApp or call " +
        site.phone +
        "." +
        (event ? " For the free Linux class, use the registration form in the Event section." : ""),
    },
    { q: "Is there a fee?", a: feeAnswer(event) },
    {
      q: "What will I gain?",
      a: "Cisco's official curriculum with hands-on labs, a certificate for each module, a 58% exam voucher discount, 5GB free data monthly for 12 months for online learners, a free starter package, practice hardware and software, and readiness for more than 50 job roles.",
    },
    { q: "How long is the program?", a: "The certification track runs for 12 months across four modules." },
    {
      q: "Will I receive a certificate?",
      a:
        "Yes. You get a certificate of course completion for each module (3 in CCNA, 1 in cybersecurity), plus a 58% discount voucher for the certification exams. Passing the exams earns you two globally recognised certifications." +
        (event ? " The free Linux class also includes a certificate of completion." : ""),
    },
    {
      q: "Is the training online or in-person?",
      a: `Both. Learning is flexible: join online with a live instructor, or in person at ${site.address.line}.`,
    },
    {
      q: "Who do I contact for more information?",
      a: `Call ${site.phone}, email ${site.email}, or visit ${site.address.line}.`,
    },
    {
      q: "Do I need prior experience?",
      a: "No prior experience is required. Beginners are welcome, though basic computer literacy is helpful.",
      todo: "TODO: confirm prerequisites with the team (copied from the current site's FAQ).",
    },
  ];
}
