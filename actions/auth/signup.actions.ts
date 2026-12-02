"use server";

import { signupUser } from "@/lib/services/auth.service";
import { friendlyAuthError } from "@/lib/auth/auth-errors";

export async function signupAction(data: {
  username: string;
  email: string;
  password: string;
  agree: boolean;
}) {
  if (!data.agree) {
    return {
      success: false,
      message: "Please accept the Terms of Service to continue.",
    };
  }

  if (!data.username || !data.email || !data.password) {
    return {
      success: false,
      message: "Please fill in your username, email and password.",
    };
  }

  try {
    await signupUser({
      username: data.username,
      email: data.email,
      password: data.password,
    });

    return { success: true };
  } catch (error) {
    console.error("[signupAction]", error);
    return {
      success: false,
      message: friendlyAuthError("signup", error),
    };
  }
}
