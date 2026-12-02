import { LightScope } from "@/components/theme/LightScope";

/** Application/payment flow stays light; dark mode is dashboard only. */
export default function TransactionSummaryLayout({ children }: { children: React.ReactNode }) {
	return <LightScope>{children}</LightScope>;
}
