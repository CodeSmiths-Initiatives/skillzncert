import { Suspense } from "react";
import Onboarding from "@/features/auth/onboarding";

export default function page() {
	return (
		<div>
			{/* Suspense: Onboarding reads ?plan=&category= with useSearchParams */}
			<Suspense>
				<Onboarding />
			</Suspense>
		</div>
	);
}
