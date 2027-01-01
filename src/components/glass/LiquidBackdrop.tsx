export function LiquidBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Top-left soft blush & rose aura */}
      <div className="animate-liquid-float absolute -top-28 -left-24 h-[28rem] w-[28rem] rounded-full bg-gradient-to-br from-[#F8D7DD]/75 via-[#D6336C]/15 to-transparent blur-3xl" />

      {/* Center-right pure lavender droplet */}
      <div
        className="animate-liquid-float absolute top-1/4 -right-24 h-[30rem] w-[30rem] rounded-full bg-gradient-to-bl from-[#E8E6FA]/85 via-[#F8D7DD]/45 to-transparent blur-3xl"
        style={{ animationDelay: "-6s" }}
      />

      {/* Bottom ambient blush-lavender pool */}
      <div
        className="animate-liquid-float absolute -bottom-36 left-1/3 h-[26rem] w-[34rem] rounded-full bg-gradient-to-tr from-[#F8D7DD]/65 via-[#E8E6FA]/70 to-[#D6336C]/10 blur-3xl"
        style={{ animationDelay: "-12s" }}
      />

      {/* Subtle crystalline mesh sheen */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.62),transparent_55%)]" />
    </div>
  );
}
