"use server";

import { requestPasswordReset } from "@/lib/services/auth.service";
import { friendlyAuthError } from "@/lib/auth/auth-errors";

export async function forgotPasswordAction(email: string) {
  if (!email) {
    return {
      success: false,
      message: "Enter your email address.",
    };
  }

  try {
    await requestPasswordReset(email);

    // Always return success to prevent enumeration
    return { success: true };
  } catch (error) {
    console.error("[forgotPasswordAction]", error);
    return {
      success: false,
      message: friendlyAuthError("forgot", error),
    };
  }
}
