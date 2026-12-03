"use server";

import { cookies } from "next/headers";
import { AUTH_COOKIE_MAX_AGE, AUTH_COOKIE_OPTIONS } from "@/lib/auth/cookie-options";
import { loginWithEmail } from "@/lib/services/auth.service";
import { friendlyAuthError } from "@/lib/auth/auth-errors";

export async function loginAction(data: {
  email: string;
  password: string;
}) {
  if (!data.email || !data.password) {
    return {
      success: false,
      message: "Enter your email or username and password.",
    };
  }

  try {
    const { jwt, user } = await loginWithEmail(data);

    const cookieStore = await cookies();

    // JWT cookie
    cookieStore.set({
      name: "auth_token",
      value: jwt,
      ...AUTH_COOKIE_OPTIONS,
      maxAge: AUTH_COOKIE_MAX_AGE,
    });

    // User metadata cookie
    cookieStore.set({
      name: "auth_user",
      value: JSON.stringify({
        documentId: user.documentId,
        username: user.username,
        id: user.id,
        email: user.email,
      }),
      ...AUTH_COOKIE_OPTIONS,
      maxAge: AUTH_COOKIE_MAX_AGE,
    });

    return { success: true, user };
  } catch (error) {
    console.error("[loginAction]", error);
    return {
      success: false,
      message: friendlyAuthError("login", error),
    };
  }
}
