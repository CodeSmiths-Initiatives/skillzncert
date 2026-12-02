function Steps({
  label,
  step,
  status,
}: {
  label: string;
  step: string;
  status: "done" | "pending";
}) {
  return (
    <li className="flex items-center justify-between border-b border-line pb-2 text-ink">
      <span>{label}</span>
      <span
        className={
          status === "done"
            ? "font-semibold text-brand-ink"
            : "font-semibold text-accent-red"
        }
      >
        {step}
      </span>
    </li>
  );
}
export { Steps };
