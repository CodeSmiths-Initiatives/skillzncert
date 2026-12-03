import { cn } from "@/lib/utils";

type LightScopeProps = {
  children: React.ReactNode;
  className?: string;
  /** "landing" switches --primary to the landing teal. */
  surface?: "landing";
};

/**
 * Forces the light palette for everything inside it, whatever the <html> theme is.
 * Used by the landing, auth and application/payment flow layouts (dark mode is dashboard only).
 */
export function LightScope({ children, className, surface }: LightScopeProps) {
  return (
    <div
      data-theme="light"
      data-surface={surface}
      className={cn("min-h-screen bg-background text-foreground", className)}
    >
      {children}
    </div>
  );
}
