import type { Metadata } from "next";
import ForgetPassword from "@/features/auth/ForgetPassword";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgetPasswordPage() {
	return <ForgetPassword />;
}
