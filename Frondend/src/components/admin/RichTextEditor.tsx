import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Italic,
  Link2,
  List,
  ListOrdered,
  RemoveFormatting,
  Strikethrough,
  Underline,
} from 'lucide-react'

/**
 * Rich text editor for admin-authored product descriptions.
 *
 * Configuration lives here so Create and Edit share one behaviour. The value is
 * plain HTML: the parent keeps it in its form state, the API sanitises it, and
 * the storefront renders it. Formatting marks (bold/italic/font/colour) are
 * applied to the current selection only, so mixed formatting inside one
 * paragraph is preserved.
 */

const FONT_FAMILIES = [
  { label: 'Default', value: '' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Helvetica', value: 'Helvetica, Arial, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
]

const FONT_SIZES = [
  { label: 'Default', value: '' },
  { label: 'Small', value: '14px' },
  { label: 'Normal', value: '16px' },
  { label: 'Large', value: '20px' },
  { label: 'Extra Large', value: '26px' },
]

const BLOCK_STYLES = [
  { label: 'Normal text', value: 'paragraph' },
  { label: 'Heading 1', value: 'h1' },
  { label: 'Heading 2', value: 'h2' },
  { label: 'Heading 3', value: 'h3' },
]

const ALIGNMENTS = [
  { value: 'left', label: 'Align left', Icon: AlignLeft },
  { value: 'center', label: 'Align center', Icon: AlignCenter },
  { value: 'right', label: 'Align right', Icon: AlignRight },
  { value: 'justify', label: 'Align justify', Icon: AlignJustify },
] as const

const HIGHLIGHT_COLOR = '#fff0b3'
const TEXT_COLORS = ['#111111', '#c9a24b', '#b91c1c', '#1d4ed8', '#047857', '#7c3aed']

const toolbarButtonClass =
  'inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-200 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
const toolbarButtonActiveClass = 'bg-slate-950 text-white hover:bg-slate-950 hover:text-white dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-100'
const toolbarSelectClass =
  'h-8 max-w-[7rem] rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 outline-none transition focus:border-slate-500 sm:max-w-[8.5rem] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'

/** Compares HTML ignoring insignificant whitespace/empty markup differences. */
function isEquivalentHtml(current: string, incoming: string) {
  const normalise = (value: string) => value.replace(/\s|&nbsp;/g, '').replace(/<\/p>(\s*<p>)*$/, '')
  return normalise(current) === normalise(incoming)
}

function ToolbarButton({
  label,
  active,
  disabled,
  className = '',
  onClick,
  children,
}: {
  label: string
  active?: boolean
  disabled?: boolean
  className?: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the text selection alive while clicking the toolbar.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`${toolbarButtonClass} ${active ? toolbarButtonActiveClass : ''} ${className} disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  )
}

function ToolbarDivider() {
  return <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-slate-300 dark:bg-slate-700" />
}

function ToolbarSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: Array<{ label: string; value: string }>
  onChange: (value: string) => void
}) {
  return (
    <select
      aria-label={label}
      title={label}
      value={value}
      onMouseDown={(event) => event.stopPropagation()}
      onChange={(event) => onChange(event.target.value)}
      className={toolbarSelectClass}
    >
      {options.map((option) => (
        <option key={option.label} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

export interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  ariaLabel?: string
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write product description...',
  ariaLabel = 'Product description',
}: RichTextEditorProps) {
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const linkPanelRef = useRef<HTMLDivElement>(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer nofollow' },
        },
      }),
      TextStyle,
      Color,
      FontFamily,
      FontSize,
      Highlight.configure({ multicolor: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || '',
    editorProps: {
      attributes: {
        class: 'siora-rte-content',
        'aria-label': ariaLabel,
      },
    },
    onUpdate: ({ editor: currentEditor }) => onChange(currentEditor.getHTML()),
  })

  // Load stored HTML into the editor (edit flow) without re-emitting changes.
  useEffect(() => {
    if (!editor) return
    const incoming = value || ''
    if (isEquivalentHtml(editor.getHTML(), incoming)) return
    editor.commands.setContent(incoming, { emitUpdate: false })
  }, [editor, value])

  useEffect(() => {
    if (!linkOpen) return

    function handleClickOutside(event: MouseEvent) {
      if (linkPanelRef.current && !linkPanelRef.current.contains(event.target as Node)) {
        setLinkOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [linkOpen])

  const applyLink = useCallback(() => {
    if (!editor) return
    const href = linkUrl.trim()
    if (href === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
    }
    setLinkUrl('')
    setLinkOpen(false)
  }, [editor, linkUrl])

  const run = useCallback(
    (action: (currentEditor: Editor) => void) => {
      if (!editor) return
      action(editor)
    },
    [editor],
  )

  if (!editor) {
    return (
      <div className="rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        Loading editor...
      </div>
    )
  }

  const activeBlock = BLOCK_STYLES.find((option) => editor.isActive(option.value))?.value ?? 'paragraph'
  const activeFontFamily = (editor.getAttributes('textStyle').fontFamily as string | undefined) ?? ''
  const activeFontSize = (editor.getAttributes('textStyle').fontSize as string | undefined) ?? ''
  const activeColor = (editor.getAttributes('textStyle').color as string | undefined) ?? '#111111'

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white transition focus-within:border-slate-500 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-300 bg-slate-50 px-2 py-2 dark:border-slate-800 dark:bg-slate-900">
        <ToolbarButton
          label="Bold"
          active={editor.isActive('bold')}
          onClick={() => run((instance) => instance.chain().focus().toggleBold().run())}
        >
          <Bold size={15} />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={editor.isActive('italic')}
          onClick={() => run((instance) => instance.chain().focus().toggleItalic().run())}
        >
          <Italic size={15} />
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          active={editor.isActive('underline')}
          onClick={() => run((instance) => instance.chain().focus().toggleUnderline().run())}
        >
          <Underline size={15} />
        </ToolbarButton>
        <ToolbarButton
          label="Strikethrough"
          active={editor.isActive('strike')}
          onClick={() => run((instance) => instance.chain().focus().toggleStrike().run())}
        >
          <Strikethrough size={15} />
        </ToolbarButton>

        <ToolbarDivider />

        <ToolbarSelect
          label="Font family"
          value={activeFontFamily}
          options={FONT_FAMILIES}
          onChange={(next) =>
            run((instance) =>
              next === ''
                ? instance.chain().focus().unsetFontFamily().run()
                : instance.chain().focus().setFontFamily(next).run(),
            )
          }
        />
        <ToolbarSelect
          label="Font size"
          value={activeFontSize}
          options={FONT_SIZES}
          onChange={(next) =>
            run((instance) =>
              next === ''
                ? instance.chain().focus().unsetFontSize().run()
                : instance.chain().focus().setFontSize(next).run(),
            )
          }
        />
        <ToolbarSelect
          label="Text style"
          value={activeBlock}
          options={BLOCK_STYLES}
          onChange={(next) =>
            run((instance) =>
              next === 'paragraph'
                ? instance.chain().focus().setParagraph().run()
                : instance
                    .chain()
                    .focus()
                    .setHeading({ level: Number(next.replace('h', '')) as 1 | 2 | 3 })
                    .run(),
            )
          }
        />

        <ToolbarDivider />

        <div className="flex items-center gap-1">
          <span className="relative inline-flex h-8 items-center justify-center rounded-lg px-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <span className="sr-only">Text colour</span>
            <span aria-hidden="true">A</span>
            <span
              aria-hidden="true"
              className="absolute inset-x-1 bottom-1 h-0.5 rounded-full"
              style={{ backgroundColor: activeColor }}
            />
            <input
              type="color"
              aria-label="Text colour"
              title="Text colour"
              value={activeColor}
              onMouseDown={(event) => event.stopPropagation()}
              onChange={(event) =>
                run((instance) => instance.chain().focus().setColor(event.target.value).run())
              }
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </span>
          {TEXT_COLORS.slice(1).map((color) => (
            <ToolbarButton
              key={color}
              label={`Colour ${color}`}
              active={activeColor.toLowerCase() === color}
              // Preset swatches are a shortcut; the colour input stays available
              // on small screens to keep the toolbar compact.
              className="hidden sm:inline-flex"
              onClick={() => run((instance) => instance.chain().focus().setColor(color).run())}
            >
              <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full border border-slate-300" style={{ backgroundColor: color }} />
            </ToolbarButton>
          ))}
        </div>
        <ToolbarButton
          label="Highlight"
          active={editor.isActive('highlight')}
          onClick={() =>
            run((instance) =>
              instance.isActive('highlight')
                ? instance.chain().focus().unsetHighlight().run()
                : instance.chain().focus().toggleHighlight({ color: HIGHLIGHT_COLOR }).run(),
            )
          }
        >
          <Eraser size={15} />
        </ToolbarButton>

        <ToolbarDivider />

        {ALIGNMENTS.map(({ value, label, Icon }) => (
          <ToolbarButton
            key={value}
            label={label}
            active={editor.isActive({ textAlign: value })}
            onClick={() =>
              run((instance) =>
                instance.isActive({ textAlign: value })
                  ? instance.chain().focus().unsetTextAlign().run()
                  : instance.chain().focus().setTextAlign(value).run(),
              )
            }
          >
            <Icon size={15} />
          </ToolbarButton>
        ))}

        <ToolbarDivider />

        <ToolbarButton
          label="Bullet list"
          active={editor.isActive('bulletList')}
          onClick={() => run((instance) => instance.chain().focus().toggleBulletList().run())}
        >
          <List size={15} />
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          active={editor.isActive('orderedList')}
          onClick={() => run((instance) => instance.chain().focus().toggleOrderedList().run())}
        >
          <ListOrdered size={15} />
        </ToolbarButton>

        <div className="relative" ref={linkPanelRef}>
          <ToolbarButton
            label="Link"
            active={editor.isActive('link')}
            onClick={() => {
              setLinkUrl(editor.getAttributes('link').href ?? '')
              setLinkOpen((open) => !open)
            }}
          >
            <Link2 size={15} />
          </ToolbarButton>
          {linkOpen ? (
            <div className="absolute right-0 top-9 z-30 w-64 rounded-2xl border border-slate-300 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <label className="mb-2 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Link URL
                <input
                  autoFocus
                  value={linkUrl}
                  placeholder="https://example.com"
                  onChange={(event) => setLinkUrl(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      applyLink()
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={applyLink}
                  className="h-9 flex-1 rounded-xl bg-slate-950 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950"
                >
                  Apply
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLinkUrl('')
                    applyLink()
                  }}
                  className="h-9 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Remove
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <ToolbarButton
          label="Clear formatting"
          onClick={() => run((instance) => instance.chain().focus().unsetAllMarks().clearNodes().run())}
        >
          <RemoveFormatting size={15} />
        </ToolbarButton>
      </div>

      <EditorContent className="siora-rte" editor={editor} />
    </div>
  )
}