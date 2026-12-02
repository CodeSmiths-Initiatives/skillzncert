"use server";

import { resetPassword } from "@/lib/services/auth.service";
import { friendlyAuthError } from "@/lib/auth/auth-errors";

export async function resetPasswordAction(data: {
  code: string;
  password: string;
  passwordConfirmation: string;
}) {
  if (
    !data.code ||
    !data.password ||
    !data.passwordConfirmation
  ) {
    return {
      success: false,
      message: "Enter the reset code and your new password.",
    };
  }

  if (data.password !== data.passwordConfirmation) {
    return {
      success: false,
      message: "The two passwords don't match.",
    };
  }

  try {
    await resetPassword(data);
    return { success: true };
  } catch (error) {
    console.error("[resetPasswordAction]", error);
    return {
      success: false,
      message: friendlyAuthError("reset", error),
    };
  }
}
