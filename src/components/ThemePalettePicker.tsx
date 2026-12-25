import React, { useState, useRef, useEffect } from 'react';
import { Sun, Moon, Monitor, Palette, Check, SlidersHorizontal, RotateCcw } from 'lucide-react';
import {
  useAppTheme,
  THEME_PRESET_LIST,
  type ThemeMode,
} from '../hooks/useAppTheme';

interface ThemePalettePickerProps {
  onOpenStudio?: () => void;
}

export const ThemePalettePicker: React.FC<ThemePalettePickerProps> = ({
  onOpenStudio,
}) => {
  const {
    preset,
    presetConfig,
    mode,
    isEffectiveDark,
    setPreset,
    setMode,
    toggleDarkMode,
    resetTheme,
  } = useAppTheme();

  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onEscape);
    };
  }, []);

  const modeOptions: Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'light', label: 'আলো', icon: Sun },
    { id: 'dark', label: 'অন্ধকার', icon: Moon },
    { id: 'system', label: 'অটো', icon: Monitor },
  ];

  return (
    <div className="flex items-center gap-1.5" ref={popoverRef}>
      {/* 1-Click Sun/Moon Circular Ripple Toggle */}
      <button
        type="button"
        onClick={(e) => toggleDarkMode(e.currentTarget)}
        title={isEffectiveDark ? 'লাইট মোড চালু করুন' : 'ডার্ক (নাইট) মোড চালু করুন'}
        aria-label={isEffectiveDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="p-2 rounded-xl border transition-all cursor-pointer shadow-2xs"
        style={{
          backgroundColor: 'var(--theme-field)',
          borderColor: 'var(--theme-line-2)',
          color: 'var(--theme-ink)',
        }}
      >
        {isEffectiveDark ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4" style={{ color: 'var(--theme-accent-text)' }} />
        )}
      </button>

      {/* Theme Palette Popover Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          title={`থিম প্যাল্যাট: ${presetConfig.labelBn}`}
          aria-label="Open theme palette picker"
          aria-expanded={open}
          className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border transition-all cursor-pointer shadow-2xs"
          style={{
            backgroundColor: 'var(--theme-field)',
            borderColor: open ? 'var(--theme-accent)' : 'var(--theme-line-2)',
            color: 'var(--theme-ink)',
          }}
        >
          <span
            className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0 shadow-2xs"
            style={{
              background: `linear-gradient(135deg, ${presetConfig.sidebarColor} 50%, ${presetConfig.primaryColor} 50%)`,
            }}
          />
          <Palette className="w-3.5 h-3.5 hidden sm:block opacity-80" />
        </button>

        {open && (
          <div
            className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl shadow-2xl border p-3.5 z-50 space-y-3.5"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-line-2)',
              color: 'var(--theme-ink)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-extrabold" style={{ color: 'var(--theme-ink)' }}>
                  অ্যাপিয়ারেন্স ও থিম
                </p>
                <p className="text-[11px]" style={{ color: 'var(--theme-muted)' }}>
                  {presetConfig.labelBn} ({presetConfig.labelEn})
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => resetTheme(e.currentTarget)}
                title="ডিফল্ট ফরেস্ট গোল্ড থিমে ফিরে যান"
                className="p-1.5 rounded-lg border transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-field)',
                  borderColor: 'var(--theme-line)',
                  color: 'var(--theme-muted)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mode Segmented Control */}
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
              style={{
                backgroundColor: 'var(--theme-surface-2)',
                borderColor: 'var(--theme-line)',
              }}
            >
              {modeOptions.map((opt) => {
                const Icon = opt.icon;
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={(e) => setMode(opt.id, e.currentTarget)}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-ink)',
                          }
                        : {
                            color: 'var(--theme-ink-2)',
                          }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 6 Brand Preset Swatches */}
            <div className="space-y-1.5">
              <div
                className="text-[10px] font-extrabold uppercase tracking-wider px-0.5"
                style={{ color: 'var(--theme-muted)' }}
              >
                কালার প্রিসেট (৬টি ব্র্যান্ড থিম)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {THEME_PRESET_LIST.map((item) => {
                  const isActive = preset === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => setPreset(item.id, e.currentTarget)}
                      className="flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer"
                      style={{
                        backgroundColor: isActive ? 'var(--theme-accent-tint)' : 'var(--theme-surface-2)',
                        borderColor: isActive ? 'var(--theme-accent)' : 'var(--theme-line)',
                      }}
                    >
                      <span
                        className="w-6 h-6 rounded-lg shrink-0 flex items-center justify-center border border-black/15 shadow-2xs"
                        style={{
                          background: `linear-gradient(135deg, ${item.sidebarColor} 52%, ${item.primaryColor} 52%)`,
                        }}
                      >
                        {isActive && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                      </span>
                      <span className="min-w-0">
                        <span
                          className="block text-[11px] font-extrabold truncate"
                          style={{ color: 'var(--theme-ink)' }}
                        >
                          {item.labelBn}
                        </span>
                        <span
                          className="block text-[9px] truncate"
                          style={{ color: 'var(--theme-muted)' }}
                        >
                          {item.labelEn}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Link to Full Appearance Studio */}
            {onOpenStudio && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenStudio();
                }}
                className="w-full py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition-all cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-field)',
                  borderColor: 'var(--theme-line-2)',
                  color: 'var(--theme-accent-text)',
                }}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>অ্যাপিয়ারেন্স স্টুডিও খুলুন</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
