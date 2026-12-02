import { Suspense } from "react";
import Register from "@/features/auth/Register";

export default function page() {
	return (
		<div>
			{/* Suspense: Register reads ?plan=&category= with useSearchParams */}
			<Suspense>
				<Register />
			</Suspense>
		</div>
	);
}
