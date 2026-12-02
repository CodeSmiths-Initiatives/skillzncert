import { LightScope } from "@/components/theme/LightScope";

/** Application/payment flow stays light; dark mode is dashboard only. */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
	return <LightScope>{children}</LightScope>;
}
