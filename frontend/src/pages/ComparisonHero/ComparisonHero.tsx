import React from "react";

const dashboardImg = "/dashboard.jpeg";

/* ---------- Icons ---------- */
const LogoIcon: React.FC<{ size?: number; sparkle?: boolean }> = ({ size = 30, sparkle }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className="shrink-0">
    <path
      d="M4 11V8a4 4 0 0 1 4-4h3M21 4h3a4 4 0 0 1 4 4v3M28 21v3a4 4 0 0 1-4 4h-3M11 28H8a4 4 0 0 1-4-4v-3"
      stroke="url(#g1)"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M7.5 16c2.2-3.6 5-5.2 8.5-5.2s6.3 1.6 8.5 5.2c-2.2 3.6-5 5.2-8.5 5.2S9.7 19.6 7.5 16Z"
      stroke="#5b50f0"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <circle cx="16" cy="16" r="2.8" fill="#5b50f0" />
    {sparkle && <path d="M27 1.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="#7a70ff" />}
    <defs>
      <linearGradient id="g1" x1="4" y1="4" x2="28" y2="28">
        <stop stopColor="#6d62ff" />
        <stop offset="1" stopColor="#c07ae8" />
      </linearGradient>
    </defs>
  </svg>
);

const UploadIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="#fff"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0"
  >
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
);

/* ---------- Page ---------- */
interface ComparisonHeroProps {
  onStart?: () => void;
}

const ComparisonHero: React.FC<ComparisonHeroProps> = ({ onStart }) => {
  return (
    <section className="relative w-full overflow-x-hidden bg-[radial-gradient(650px_420px_at_10%_32%,rgba(16,185,129,0.08),transparent_65%),radial-gradient(650px_420px_at_90%_34%,rgba(249,115,22,0.09),transparent_65%),radial-gradient(900px_500px_at_50%_0%,rgba(236,232,252,0.85),transparent_60%),linear-gradient(180deg,#f7f6fc_0%,#f2f2fa_50%,#e9effa_100%)] px-4 pb-24 font-['Inter',system-ui,-apple-system,'Segoe_UI',Roboto,sans-serif] text-[#151a2d] max-[1100px]:pb-16">
      <div className="relative mx-auto w-full max-w-[1040px]">
        {/* Hero Header — tetap di tengah vertikal (100vh) */}
        <div className="flex min-h-screen flex-col items-center justify-center py-12 text-center max-[1100px]:min-h-[80vh]">
          <div className="inline-flex items-center gap-3 text-[26px] font-semibold tracking-[-0.4px] text-[#151a2d]">
            <LogoIcon size={44} sparkle />
            RealCheck AI
          </div>

          <h1 className="mt-7 text-[88px] font-extrabold leading-[1.02] tracking-[-3.2px] text-[#151a2d] max-[1280px]:text-[74px] max-[1100px]:text-[48px] max-[1100px]:tracking-[-1.6px]">
            Is it <span className="text-[#15803d]">real</span>, or
            <br />
            <span className="bg-gradient-to-r from-[#c2410c] via-[#d97706] to-[#5b50f0] bg-clip-text text-transparent">
              AI-generated?
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-[460px] text-[18px] font-normal leading-[1.6] text-[#4a5064] max-[1100px]:text-[16px]">
            Upload any image to instantly detect AI-generated visuals and pixel artifacts.
          </p>

          <button
            type="button"
            onClick={onStart}
            className="mt-8 inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-[10px] border-none bg-[#5b50f0] px-8 text-[17px] font-semibold text-white shadow-[0_10px_24px_rgba(91,80,240,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#4f44e6] hover:shadow-[0_14px_28px_rgba(91,80,240,0.42)] active:translate-y-0"
          >
            <UploadIcon />
            Let&apos;s try
          </button>
        </div>

        {/* Dashboard Preview — ditarik lebih ke atas */}
        <div className="relative z-10 mx-auto -mt-48 w-full max-w-[1000px] overflow-hidden rounded-2xl border border-[#dcdfe8]/90 bg-white ring-1 ring-black/[0.03] shadow-[0_24px_60px_rgba(60,60,110,0.14),0_4px_14px_rgba(60,60,110,0.06)] max-[1100px]:-mt-10">
          <img
            src={dashboardImg}
            alt="RealCheck AI dashboard preview comparing real photo and AI-generated image"
            className="block h-auto w-full scale-[1.01] object-cover"
          />
        </div>
      </div>
    </section>
  );
};

export default ComparisonHero;