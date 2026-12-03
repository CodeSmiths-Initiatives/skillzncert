"use client";

import { ApplicationWizard } from "@/features/application/ApplicationWizard";
import type { PlanIntent } from "@/lib/plan-intent";

/**
 * Application form (onboarding). All logic lives in
 * features/application/useApplicationForm.ts; the UI is in features/application/.
 */
export default function Onboarding(props: {
  userKey: string;
  email: string;
  username: string;
  planIntent: PlanIntent;
}) {
  return <ApplicationWizard {...props} />;
}
