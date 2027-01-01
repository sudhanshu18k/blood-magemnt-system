export function LiquidBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Top-left crystal sky glow */}
      <div className="animate-liquid-float absolute -top-28 -left-24 h-[28rem] w-[28rem] rounded-full bg-gradient-to-br from-sky-300/35 via-cyan-200/30 to-transparent blur-3xl" />

      {/* Center-right pure aqua droplet */}
      <div
        className="animate-liquid-float absolute top-1/4 -right-24 h-[30rem] w-[30rem] rounded-full bg-gradient-to-bl from-cyan-300/30 via-teal-200/25 to-transparent blur-3xl"
        style={{ animationDelay: "-6s" }}
      />

      {/* Bottom ambient pool */}
      <div
        className="animate-liquid-float absolute -bottom-36 left-1/3 h-[26rem] w-[34rem] rounded-full bg-gradient-to-tr from-blue-200/30 via-sky-200/25 to-teal-100/25 blur-3xl"
        style={{ animationDelay: "-12s" }}
      />

      {/* Subtle crystalline mesh sheen */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.55),transparent_55%)]" />
    </div>
  );
}
