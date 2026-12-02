export function Mark({ className = "" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.1"
    >
      {Array.from({ length: 14 }, (_, i) => (
        <path
          key={i}
          d="M24 3v14"
          transform={`rotate(${(i * 360) / 14} 24 24)`}
        />
      ))}
    </svg>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <Mark />
      <span>
        Systemic<span className="brand-light">Nur</span>
      </span>
    </span>
  );
}
