"use client";

import { logoutAction } from "@/actions/auth/logout.actions";
import { clearAllDrafts } from "@/lib/application/draft";

/** Log out from the browser: clear device-only data (application drafts), then the auth cookies. */
export async function logoutFromClient(): Promise<void> {
  clearAllDrafts();
  await logoutAction();
}
