"use server";

import { cookies } from "next/headers";

export async function logoutAction() {
  const cookieStore = await cookies();

  // Both cookies set by loginAction
  cookieStore.delete("auth_token");
  cookieStore.delete("auth_user");
}
