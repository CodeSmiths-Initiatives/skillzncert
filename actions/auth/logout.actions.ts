"use server";

import { cookies } from "next/headers";
import { AUTH_COOKIE_OPTIONS } from "@/lib/auth/cookie-options";

export async function logoutAction() {
  const cookieStore = await cookies();

  // Both cookies set by loginAction
  cookieStore.delete({ name: "auth_token", ...AUTH_COOKIE_OPTIONS });
  cookieStore.delete({ name: "auth_user", ...AUTH_COOKIE_OPTIONS });
}
