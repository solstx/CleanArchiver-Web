import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Copy, Download, Eraser, FileCode2, FileDown, Image, ImageOff, Printer, RotateCcw, Undo2 } from 'lucide-react'
import type { Messages } from '../i18n'
import { THEME_IDS, THEMES, type FontSizeId, type ThemeId, type WidthId } from '../lib/themes'

export type ExportKind = 'pdf' | 'html' | 'md' | 'copy-md'

interface Props {
  t: Messages
  theme: ThemeId
  onTheme: (v: ThemeId) => void
  fontSize: FontSizeId
  onFontSize: (v: FontSizeId) => void
  width: WidthId
  onWidth: (v: WidthId) => void
  includeImages: boolean
  onIncludeImages: (v: boolean) => void
  erasing: boolean
  onErasing: (v: boolean) => void
  erasedCount: number
  onUndo: () => void
  onRestoreAll: () => void
  exporting: boolean
  onExport: (kind: ExportKind) => void
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} title={label} className="flex shrink-0 rounded-[10px] bg-track p-[3px]">
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={`h-7 min-w-[30px] rounded-[7px] px-2 text-[12.5px] font-medium transition-colors duration-200 ${
            value === id ? 'bg-thumb text-ink shadow-[0_1px_2px_rgba(0,0,0,0.12)]' : 'text-muted hover:text-ink'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function ToolButton({ active, tone = 'neutral', children, ...props }: { active?: boolean; tone?: 'neutral' | 'danger'; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const activeClass = tone === 'danger' ? 'bg-[#FF3B30] text-white' : 'bg-ink text-surface'
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-medium transition-[background-color,color,opacity] duration-200 disabled:cursor-not-allowed disabled:opacity-35 ${
        active ? activeClass : 'text-ink hover:bg-track'
      }`}
    >
      {children}
    </button>
  )
}

const Divider = () => <span aria-hidden="true" className="mx-0.5 hidden h-5 w-px shrink-0 bg-line sm:block" />

export function Toolbar(p: Props) {
  const { t } = p
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [menuOpen])

  const exportItems: { kind: ExportKind; icon: typeof Printer; label: string; hint?: string }[] = [
    { kind: 'pdf', icon: Printer, label: t.toolbar.exportPdf, hint: t.toolbar.exportPdfHint },
    { kind: 'html', icon: FileCode2, label: t.toolbar.exportHtml, hint: t.toolbar.exportHtmlHint },
    { kind: 'md', icon: FileDown, label: t.toolbar.exportMd },
    { kind: 'copy-md', icon: Copy, label: t.toolbar.copyMd },
  ]

  return (
    <div className="z-30 flex justify-center print:hidden sm:sticky sm:top-[64px]">
      <div className="glass flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1.5 rounded-[16px] border border-line px-2 py-1.5 shadow-float">
        <div role="radiogroup" aria-label={t.toolbar.theme} className="flex shrink-0 items-center gap-1.5 px-1">
          {THEME_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={p.theme === id}
              aria-label={t.toolbar.themes[id]}
              title={t.toolbar.themes[id]}
              onClick={() => p.onTheme(id)}
              className={`h-6 w-6 rounded-full border transition-shadow duration-200 ${
                p.theme === id ? 'border-brand shadow-[0_0_0_2px_var(--ca-surface),0_0_0_4px_#007AFF]' : 'border-line hover:border-muted'
              }`}
              style={{ background: THEMES[id].surface }}
            />
          ))}
        </div>

        <Divider />
        <Segmented label={t.toolbar.fontSize} value={p.fontSize} onChange={p.onFontSize} options={[['s', t.toolbar.sizes.s], ['m', t.toolbar.sizes.m], ['l', t.toolbar.sizes.l]]} />
        <Segmented
          label={t.toolbar.width}
          value={p.width}
          onChange={p.onWidth}
          options={[['narrow', t.toolbar.widths.narrow], ['medium', t.toolbar.widths.medium], ['wide', t.toolbar.widths.wide]]}
        />

        <Divider />
        <ToolButton role="switch" aria-checked={p.includeImages} onClick={() => p.onIncludeImages(!p.includeImages)} title={t.toolbar.images}>
          {p.includeImages ? <Image size={16} aria-hidden="true" /> : <ImageOff size={16} className="text-muted" aria-hidden="true" />}
          <span className={p.includeImages ? '' : 'text-muted line-through decoration-1'}>{t.toolbar.images}</span>
        </ToolButton>

        <Divider />
        <ToolButton active={p.erasing} tone="danger" aria-pressed={p.erasing} onClick={() => p.onErasing(!p.erasing)} title={t.eraser.hint}>
          <Eraser size={16} aria-hidden="true" />
          {t.toolbar.eraser}
        </ToolButton>
        <ToolButton disabled={p.erasedCount === 0} onClick={p.onUndo} title={`${t.toolbar.undo} (Cmd/Ctrl+Z)`} aria-label={t.toolbar.undo}>
          <Undo2 size={16} aria-hidden="true" />
          <span className="hidden md:inline">{t.toolbar.undo}</span>
        </ToolButton>
        <ToolButton disabled={p.erasedCount === 0} onClick={p.onRestoreAll} title={t.toolbar.restoreAll} aria-label={t.toolbar.restoreAll}>
          <RotateCcw size={15} aria-hidden="true" />
          <span className="hidden md:inline">{t.toolbar.restoreAll}</span>
          {p.erasedCount > 0 && <span className="rounded-full bg-[#FF3B30] px-1.5 text-[11px] font-semibold leading-[18px] text-white tabular-nums">{p.erasedCount}</span>}
        </ToolButton>

        <Divider />
        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            disabled={p.exporting}
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] bg-brand px-3 text-[13px] font-semibold text-white transition-[background-color,opacity] duration-200 hover:bg-[#0A84FF] disabled:opacity-60"
          >
            <Download size={15} strokeWidth={2.2} aria-hidden="true" />
            {t.toolbar.export}
            <ChevronDown size={14} className={`transition-transform duration-200 ${menuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div role="menu" aria-label={t.toolbar.export} className="absolute right-0 top-full z-40 mt-2 w-[252px] overflow-hidden rounded-[14px] border border-line bg-surface p-1.5 shadow-float">
              {exportItems.map(({ kind, icon: Icon, label, hint }) => (
                <button
                  key={kind}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false)
                    p.onExport(kind)
                  }}
                  className="flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors duration-150 hover:bg-track"
                >
                  <Icon size={17} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                  <span>
                    <span className="block text-[13.5px] font-medium text-ink">{label}</span>
                    {hint && <span className="block text-[11.5px] leading-[1.4] text-muted">{hint}</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
