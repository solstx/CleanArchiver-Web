import { MonitorDown } from 'lucide-react'
import { DESKTOP_DOWNLOAD_URL } from '../config'
import type { Lang, Messages } from '../i18n'

function LogoMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7.5" fill="#007AFF" />
      <path d="M11.2 7h6.9L23.5 12.4V22.3A2.7 2.7 0 0 1 20.8 25h-9.6a2.7 2.7 0 0 1-2.7-2.7V9.7A2.7 2.7 0 0 1 11.2 7Z" fill="#fff" />
      <path d="M18.1 7v3.6a1.8 1.8 0 0 0 1.8 1.8h3.6Z" fill="#B9D9FF" />
      <path d="M11.8 15.4h8.4M11.8 18.4h8.4M11.8 21.4h4.6" stroke="#007AFF" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

interface Props {
  t: Messages
  lang: Lang
  onLangChange: (lang: Lang) => void
}

export function TopNav({ t, lang, onLangChange }: Props) {
  return (
    <header className="glass sticky top-0 z-40 border-b border-line print:hidden">
      <div className="mx-auto flex h-14 max-w-[1120px] items-center gap-3 px-4 sm:px-6">
        <a href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg">
          <LogoMark />
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-ink">CleanArchiver</span>
          <span className="hidden rounded-md border border-line px-1.5 py-px text-[11px] font-medium text-muted min-[420px]:inline">Web</span>
        </a>

        <div className="ml-auto flex items-center gap-2.5">
          <div role="group" aria-label={t.nav.switchLang} className="flex rounded-full bg-track p-0.5 text-[12px] font-medium">
            {(
              [
                ['zh', '中', '中文'],
                ['en', 'EN', 'English'],
              ] as const
            ).map(([id, label, name]) => (
              <button
                key={id}
                type="button"
                lang={id}
                aria-label={name}
                aria-pressed={lang === id}
                onClick={() => onLangChange(id)}
                className={`h-6 min-w-[30px] rounded-full px-2 transition-colors duration-200 ${
                  lang === id ? 'bg-thumb text-ink shadow-[0_1px_2px_rgba(0,0,0,0.12)]' : 'text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 下载桌面版：新标签页打开；悬停或键盘聚焦时给出一句说明 */}
          <div className="group relative">
            <a
              href={DESKTOP_DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-describedby="desktop-app-hint"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3.5 text-[13px] font-semibold text-white shadow-[0_1px_2px_rgba(0,60,140,0.3)] transition-[background-color,transform] duration-200 hover:bg-[#0A84FF] active:scale-[0.97]"
            >
              <MonitorDown size={15} strokeWidth={2.2} aria-hidden="true" />
              <span className="hidden sm:inline">{t.nav.desktop}</span>
              <span className="sm:hidden">{t.nav.desktopShort}</span>
            </a>
            <div
              id="desktop-app-hint"
              role="tooltip"
              className="pointer-events-none absolute right-0 top-full z-50 mt-2 w-[250px] translate-y-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-[12.5px] leading-[1.5] text-ink opacity-0 shadow-float transition-[opacity,transform] duration-200 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
            >
              {t.nav.desktopHint}
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
