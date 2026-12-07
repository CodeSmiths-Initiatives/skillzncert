import Image from "next/image";
import { Check, Lock } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { LightScope } from "@/components/theme/LightScope";
import { site } from "@/lib/config/site";

const perks = [
	"CCNA & CyberOps certifications",
	"Flexible payment plans",
	"Exam vouchers valid for 15 months",
	"5GB free data monthly for 12 months",
];

/** Split-screen auth layout from the student portal design (s-auth). Always light. */
export default function AuthGroupLayout({ children }: { children: React.ReactNode }) {
	return (
		<LightScope className="grid bg-surface md:grid-cols-2">
			{/* Form side */}
			<div className="relative flex flex-col gap-[22px] bg-[radial-gradient(circle_at_0_0,rgba(26,92,99,.07),transparent_40%),radial-gradient(circle_at_100%_100%,rgba(200,30,30,.05),transparent_35%)] bg-background py-7 pl-[max(1.25rem,calc(env(safe-area-inset-left)+1rem))] pr-[max(1.25rem,calc(env(safe-area-inset-right)+1rem))] sm:pl-[max(2.5rem,calc(env(safe-area-inset-left)+1rem))] sm:pr-[max(2.5rem,calc(env(safe-area-inset-right)+1rem))]">
				<div
					aria-hidden
					className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(26,92,99,.12)_1px,transparent_1px)] bg-[length:22px_22px] [mask-image:linear-gradient(180deg,#000,transparent_60%)]"
				/>
				<div className="relative flex items-center justify-between gap-3">
					<BrandMark subtitle="Sec-Concepts Networks Academy" />
					<span className="hidden items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-ink sm:inline-flex">
						<Lock aria-hidden className="size-3.5" />
						Secure portal
					</span>
				</div>

				<div className="relative m-auto w-full max-w-[460px] overflow-hidden rounded-3xl border border-line bg-surface px-6 pb-6 pt-8 shadow-pop sm:px-[34px]">
					<div aria-hidden className="brand-stripe absolute inset-x-0 top-0 h-1" />
					{children}
				</div>

				{/* TODO: link Terms of use / Privacy policy once those pages exist */}
				<div className="relative flex flex-wrap justify-center gap-x-[18px] gap-y-1.5 text-[12.5px] text-ink-3">
					<span>Terms of use</span>
					<span>Privacy policy</span>
					<a href={`mailto:${site.email}`} className="hover:text-ink-2 hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
						{site.email}
					</a>
				</div>
			</div>

			{/* Photo side */}
			<aside className="relative hidden flex-col justify-end overflow-hidden bg-[#0b2e32] p-14 text-white md:flex">
				<Image
					src="/static/images/hero-photo.jpg"
					alt=""
					fill
					priority
					sizes="50vw"
					// Landscape photo in a tall half-screen panel: anchor left of centre so the
					// students' faces stay in frame (faces sit in the middle band of the photo)
					className="object-cover object-[4%_50%]"
				/>
				<div
					aria-hidden
					className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,30,33,0)_0%,rgba(6,30,33,0)_52%,rgba(6,30,33,.55)_70%,rgba(6,30,33,.88)_100%)]"
				/>
				<div aria-hidden className="brand-stripe absolute inset-x-0 top-0 z-10 h-1" />

				<div className="relative">
					<h2 className="text-[clamp(34px,3.6vw,52px)] font-bold leading-[1.05] tracking-[-1.5px] [text-shadow:0_2px_18px_rgba(0,0,0,.35)]">
						Certifications
						<span className="mt-1.5 block text-[0.62em] font-semibold tracking-[-0.5px] opacity-85">
							without boundaries.
						</span>
					</h2>
					<ul className="mt-7 grid grid-cols-2 gap-3">
						{perks.map((perk) => (
							<li
								key={perk}
								className="flex items-center gap-2.5 rounded-xl border border-white/20 bg-[rgba(8,30,33,.35)] px-3.5 py-3 text-[13.5px] font-medium backdrop-blur-md"
							>
								<span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-red">
									<Check aria-hidden className="size-3" strokeWidth={3} />
								</span>
								{perk}
							</li>
						))}
					</ul>
				</div>
			</aside>
		</LightScope>
	);
}
