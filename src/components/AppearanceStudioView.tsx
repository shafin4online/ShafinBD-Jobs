import React from 'react';
import {
  Sun,
  Moon,
  Monitor,
  Palette,
  Check,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Eye,
  ArrowLeft,
} from 'lucide-react';
import {
  useAppTheme,
  THEME_PRESET_LIST,
  type ThemeMode,
} from '../hooks/useAppTheme';

interface AppearanceStudioViewProps {
  onBack?: () => void;
}

export const AppearanceStudioView: React.FC<AppearanceStudioViewProps> = ({ onBack }) => {
  const {
    preset,
    presetConfig,
    mode,
    effectiveMode,
    setPreset,
    setMode,
    resetTheme,
  } = useAppTheme();

  const modeCards: Array<{
    id: ThemeMode;
    titleBn: string;
    titleEn: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    previewBg: string;
    previewCard: string;
    previewSidebar: string;
    previewBar: string;
  }> = [
    {
      id: 'light',
      titleBn: 'আলো (Light)',
      titleEn: 'Crisp Daylight',
      desc: 'দিনের বেলা ও উজ্জ্বল আলোতে পড়ার জন্য প্রশান্ত টিন্টেড ক্যানভাস।',
      icon: Sun,
      previewBg: '#e1e9e6',
      previewCard: '#fbfcfb',
      previewSidebar: presetConfig.sidebarColor,
      previewBar: presetConfig.primaryColor,
    },
    {
      id: 'dark',
      titleBn: 'অন্ধকার (Night)',
      titleEn: 'Night Reading',
      desc: 'রাতে প্রশ্নব্যাংক ও কুইজ অনুশীলনে চোখের আরামের জন্য WCAG AA নাইট মোড।',
      icon: Moon,
      previewBg: '#0f1513',
      previewCard: '#19211e',
      previewSidebar: '#1b2723',
      previewBar: presetConfig.primaryColor,
    },
    {
      id: 'system',
      titleBn: 'সিস্টেম অটো',
      titleEn: 'Follow Device OS',
      desc: 'আপনার মোবাইল বা কম্পিউটারের সিস্টেম সেটিংস অনুযায়ী স্বয়ংক্রিয় পরিবর্তন।',
      icon: Monitor,
      previewBg: 'linear-gradient(135deg, #e1e9e6 50%, #0f1513 50%)',
      previewCard: 'linear-gradient(135deg, #fbfcfb 50%, #19211e 50%)',
      previewSidebar: presetConfig.sidebarColor,
      previewBar: presetConfig.primaryColor,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-0 space-y-6 pb-10">
      {/* Studio Hero Banner */}
      <div className="theme-hero-banner rounded-3xl p-5 sm:p-7 shadow-lg relative overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 transition-colors mb-2 cursor-pointer"
                style={{ color: 'var(--theme-deep-ink)' }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>ফিরে যান</span>
              </button>
            )}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-extrabold bg-white/15">
              <Sparkles className="w-3.5 h-3.5" />
              <span>ShafinBD Appearance Studio</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              অ্যাপিয়ারেন্স ও থিম স্টুডিও
            </h1>
            <p className="text-xs sm:text-sm opacity-85 max-w-xl">
              পছন্দের কালার প্রিসেট ও লাইট/ডার্ক মোড বেছে নিন। স্বয়ংক্রিয় WCAG 2.1 AA কন্ট্রাস্ট ইঞ্জিন প্রতিটি বাটন, কার্ড ও প্রশ্নব্যাংকের লেখা স্পষ্ট রাখে।
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => resetTheme(e.currentTarget)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-sm"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ডিফল্ট রিসেট (Aviro)</span>
          </button>
        </div>

        {/* Live Active Status Pill */}
        <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="px-3 py-1 rounded-full bg-white/15 inline-flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" />
            <span>সক্রিয় প্রিসেট: {presetConfig.labelBn}</span>
          </span>
          <span className="px-3 py-1 rounded-full bg-white/15 inline-flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            <span>
              বর্তমান মোড: {mode === 'system' ? `সিস্টেম অটো (${effectiveMode === 'dark' ? 'অন্ধকার' : 'আলো'})` : effectiveMode === 'dark' ? 'অন্ধকার (Night)' : 'আলো (Light)'}
            </span>
          </span>
          <span className="px-3 py-1 rounded-full bg-white/15 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>WCAG AA (≥ 4.5:1) · প্রিন্ট-সেফ</span>
          </span>
        </div>
      </div>

      {/* Section 1: Display Mode Interactive Wireframe Cards */}
      <section
        className="rounded-3xl border p-5 sm:p-6 space-y-4 shadow-xs"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-line-2)',
        }}
      >
        <div>
          <h2 className="text-base font-extrabold" style={{ color: 'var(--theme-ink)' }}>
            ১. ডিসপ্লে মোড (Light / Dark / System)
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted)' }}>
            যেকোনো কার্ডে ক্লিক করলে ৪৫০ms মসৃণ সার্কুলার ট্রানজিশনসহ পুরো অ্যাপের মোড বদলে যাবে।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {modeCards.map((card) => {
            const Icon = card.icon;
            const isSelected = mode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={(e) => setMode(card.id, e.currentTarget)}
                className="text-left rounded-2xl border-2 p-3.5 transition-all cursor-pointer flex flex-col gap-3"
                style={{
                  backgroundColor: isSelected ? 'var(--theme-accent-tint)' : 'var(--theme-surface-2)',
                  borderColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-line)',
                }}
              >
                {/* Mini Interactive Wireframe Preview */}
                <div
                  className="h-24 rounded-xl border border-black/10 p-2 flex gap-2 overflow-hidden"
                  style={{ background: card.previewBg }}
                >
                  <div
                    className="w-7 rounded-lg shrink-0 flex flex-col gap-1.5 p-1.5"
                    style={{ backgroundColor: card.previewSidebar }}
                  >
                    <span className="h-1.5 rounded-full bg-white/70 w-full" />
                    <span
                      className="h-1.5 rounded-full w-full"
                      style={{ backgroundColor: card.previewBar }}
                    />
                    <span className="h-1.5 rounded-full bg-white/35 w-3/4" />
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div
                      className="h-4 rounded-md border border-black/5 flex items-center justify-between px-1.5"
                      style={{ background: card.previewCard }}
                    >
                      <span className="h-1.5 w-10 rounded-full bg-slate-400/50" />
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: card.previewBar }}
                      />
                    </div>
                    <div
                      className="flex-1 rounded-lg border border-black/5 p-1.5 space-y-1"
                      style={{ background: card.previewCard }}
                    >
                      <span className="block h-1.5 w-2/3 rounded-full bg-slate-400/50" />
                      <span className="block h-1.5 w-1/2 rounded-full bg-slate-400/35" />
                      <span
                        className="inline-block h-2.5 w-8 rounded mt-1"
                        style={{ backgroundColor: card.previewBar }}
                      />
                    </div>
                  </div>
                </div>

                {/* Label & Description */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Icon className="w-4 h-4" />
                      <span className="text-sm font-extrabold" style={{ color: 'var(--theme-ink)' }}>
                        {card.titleBn}
                      </span>
                    </div>
                    <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--theme-muted)' }}>
                      {card.desc}
                    </p>
                  </div>
                  {isSelected && (
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-ink)',
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: 6 Brand Color Presets */}
      <section
        className="rounded-3xl border p-5 sm:p-6 space-y-4 shadow-xs"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-line-2)',
        }}
      >
        <div>
          <h2 className="text-base font-extrabold" style={{ color: 'var(--theme-ink)' }}>
            ২. ব্র্যান্ড কালার প্রিসেট (৬টি প্যাল্যাট)
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted)' }}>
            প্রতিটি প্রিসেটের ৩টি মূল রঙ থেকে ক্যানভাস, কার্ড, সাইডবার, বর্ডার ও অ্যাকসেন্ট কালার অ্যালগরিদমিকভাবে তৈরি হয়।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {THEME_PRESET_LIST.map((item) => {
            const isSelected = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => setPreset(item.id, e.currentTarget)}
                className="p-4 rounded-2xl border-2 text-left transition-all cursor-pointer space-y-3"
                style={{
                  backgroundColor: isSelected ? 'var(--theme-accent-tint)' : 'var(--theme-surface-2)',
                  borderColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-line)',
                }}
              >
                {/* Dual-Swatch Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-9 h-9 rounded-xl border border-black/15 shadow-xs flex items-center justify-center shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${item.sidebarColor} 50%, ${item.primaryColor} 50%)`,
                      }}
                    >
                      {isSelected && <Check className="w-4 h-4 text-white drop-shadow" />}
                    </span>
                    <div>
                      <div className="text-sm font-extrabold" style={{ color: 'var(--theme-ink)' }}>
                        {item.labelBn}
                      </div>
                      <div className="text-[11px] font-semibold" style={{ color: 'var(--theme-muted)' }}>
                        {item.labelEn}
                      </div>
                    </div>
                  </div>
                  {item.id === 'aviro' && (
                    <span
                      className="text-[10px] font-extrabold px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: 'var(--theme-accent-tint)',
                        color: 'var(--theme-accent-text)',
                      }}
                    >
                      ডিফল্ট
                    </span>
                  )}
                </div>

                {/* 3 Seed Swatches Strip */}
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-3 flex-1 rounded-full border border-black/10"
                    style={{ backgroundColor: item.sidebarColor }}
                    title={`Sidebar: ${item.sidebarColor}`}
                  />
                  <span
                    className="h-3 flex-1 rounded-full border border-black/10"
                    style={{ backgroundColor: item.primaryColor }}
                    title={`Accent: ${item.primaryColor}`}
                  />
                  <span
                    className="h-3 flex-1 rounded-full border border-black/10"
                    style={{ backgroundColor: item.tintColor }}
                    title={`Canvas Tint: ${item.tintColor}`}
                  />
                </div>

                <p className="text-[11px] leading-snug" style={{ color: 'var(--theme-muted)' }}>
                  {item.descriptionBn}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
