/** Re-mounts on every dashboard navigation so each section fades in. */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-fadeIn">{children}</div>;
}
