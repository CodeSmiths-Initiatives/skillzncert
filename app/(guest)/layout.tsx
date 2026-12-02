import { LightScope } from "@/components/theme/LightScope";
import React from "react";

export default function GuestLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return <LightScope surface="landing">{children}</LightScope>;
}
