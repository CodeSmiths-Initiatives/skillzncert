import { redirect } from "next/navigation";
import { getAuthUser, type AuthUser } from "./get-auth-user";
import { isAdmin } from "./roles";

/** For dashboard pages: the signed-in user and whether they are an admin. Redirects to /login otherwise. */
export async function requireDashboardUser(): Promise<{ user: AuthUser; admin: boolean }> {
  const { user } = await getAuthUser();
  if (!user) redirect("/login?next=%2Fdashboard");
  return { user, admin: isAdmin(user) };
}
