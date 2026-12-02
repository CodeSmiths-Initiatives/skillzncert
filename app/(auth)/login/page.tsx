import { Suspense } from "react";
import Login from "@/features/auth/Login";

export default function page() {
	return (
		<div>
			{/* Suspense: Login reads ?plan=&category= with useSearchParams */}
			<Suspense>
				<Login />
			</Suspense>
		</div>
	);
}
