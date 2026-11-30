/** Format editorial drafts in place and preserve Markdown as their saved text. */
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { Node } from '@tiptap/core'
import { TableKit } from '@tiptap/extension-table'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { micromark } from 'micromark'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { referencedStudioImage, STUDIO_IMAGE_PREFIX, type StudioArtifact, type StudioArtifactId, type StudioSnapshot } from '../studio-contract.ts'
import { EditorialMediaPicker, type EditorialMediaIndex } from './EditorialMedia.tsx'
import type { CopyKey } from './locales.ts'
import { studioArtifactUrl } from './studio-api.ts'
import css from './EditorialPages.module.css'

const ImageReference = Node.create({
  name: 'imageReference', group: 'inline', inline: true, atom: true, markdownTokenName: 'image',
  addAttributes: () => ({ src: { default: '' }, alt: { default: '' } }),
  parseMarkdown: (token, helpers) => helpers.createNode('imageReference', { src: token.href ?? '', alt: token.text ?? '' }),
  parseHTML() {
    return [{ tag: 'img[data-studio-image]', getAttrs: element => {
      const src = element.getAttribute('data-studio-image') ?? ''
      return referencedStudioImage(src) ? { src, alt: element.getAttribute('alt') ?? '' } : false
    } }]
  },
  renderMarkdown(node) {
    const src = String(node.attrs?.src ?? '').replace(/[<>\r\n]/g, character => encodeURIComponent(character))
    const alt = String(node.attrs?.alt ?? '').replace(/[\\\[\]]/g, '\\$&')
    return src ? `![${alt}](<${src}>)` : alt
  },
  renderHTML({ node }) {
    const name = String(node.attrs.alt || node.attrs.src || '')
    const id = referencedStudioImage(String(node.attrs.src ?? ''))
    if (id) return ['img', { class: css.richImage, src: studioArtifactUrl(id), alt: name, loading: 'lazy',
      'data-studio-image': STUDIO_IMAGE_PREFIX + id, contenteditable: 'false' }]
    return ['span', { class: css.richImageReference, contenteditable: 'false' }, name]
  },
})

/** Retain library images that appear as Markdown image nodes, in document order.
 * @param markdown - Saved content-library draft.
 * @returns Unique library references for the new publication draft.
 */
export function referencedStudioImages(markdown: string): readonly StudioArtifactId[] {
  const template = document.createElement('template')
  template.innerHTML = micromark(markdown)
  const assets = new Set<StudioArtifactId>()
  for (const image of template.content.querySelectorAll('img[src]')) {
    const id = referencedStudioImage(image.getAttribute('src') ?? '')
    if (id) assets.add(id)
  }
  return [...assets]
}

/** Edit the formatted body or its Markdown source without replacing the active selection.
 * @param props - Localized controls and the Markdown body owned by the surrounding draft.
 * @returns The formatting controls and editable body.
 */
export function EditorialRichText({ t, label, value, disabled, images, imagePicker, preview, onChange }: PropsLocale<'redfox-social'> & {
  readonly label: string
  readonly value: string
  readonly disabled: boolean
  readonly images?: readonly StudioArtifact[]
  readonly imagePicker?: {
    readonly index: EditorialMediaIndex
    readonly attached: readonly StudioArtifactId[]
    readonly limit: number
    readonly pngOrJpeg?: true
    readonly inheritedBody?: string
    readonly onRetry: () => void
    readonly onSnapshot: (snapshot: StudioSnapshot) => void
    readonly onInsert: (body: string, image: StudioArtifactId) => void
  }
  readonly preview?: true
  readonly onChange?: (text: string) => void
}): ReactNode {
  const last = useRef(value)
  const [source, setSource] = useState(false)
  const [choosingImage, setChoosingImage] = useState(false)
  const [imageIssue, setImageIssue] = useState<CopyKey>()
  const editor = useEditor({
    extensions: [StarterKit.configure({ underline: false, link: { openOnClick: false } }), TableKit, ImageReference, Markdown],
    content: value,
    contentType: 'markdown',
    editable: !disabled,
    editorProps: { attributes: { class: css.richBody ?? '', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label,
      ...(preview && { 'aria-readonly': 'true' }) } },
    onUpdate: ({ editor }) => {
      const markdown = editor.getMarkdown()
      last.current = markdown
      onChange?.(markdown)
    },
  })
  useEffect(() => {
    if (last.current === value) return
    editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false })
    last.current = value
  }, [editor, value])
  useEffect(() => { editor.setEditable(!disabled, false) }, [editor, disabled])
  const state = useEditorState({ editor, selector: ({ editor: current }) => ({
    heading: [1, 2, 3, 4, 5, 6].find(level => current.isActive('heading', { level })) ?? 0,
    bold: current.isActive('bold'), italic: current.isActive('italic'), quote: current.isActive('blockquote'),
    bullets: current.isActive('bulletList'), ordered: current.isActive('orderedList'), table: current.isActive('table'),
    code: current.isActive('codeBlock'), undo: current.can().undo(), redo: current.can().redo(),
  }) })

  function control(label: CopyKey, action: () => void, pressed?: boolean, unavailable = false): ReactNode {
    return <Button type="button" size="sm" variant={pressed ? 'outline' : 'ghost'} aria-pressed={pressed}
      disabled={disabled || unavailable} onMouseDown={event => { event.preventDefault() }} onClick={action}>
      {t(label)}
    </Button>
  }

  function insertArticleImage(ids: readonly StudioArtifactId[]): void {
    const asset = ids[0] && imagePicker?.index.assets.get(ids[0])
    if (!imagePicker || disabled || !asset) return
    if (!imagePicker.attached.includes(asset.id) && imagePicker.attached.length >= imagePicker.limit) return
    const content = { type: 'paragraph', content: [{ type: 'imageReference',
      attrs: { src: STUDIO_IMAGE_PREFIX + asset.id, alt: asset.title } }] }
    const inherited = !value.trim() && imagePicker.inheritedBody
    const chain = editor.chain().setMeta('preventUpdate', true)
    const inserted = inherited
      ? chain.setContent(inherited, { contentType: 'markdown', emitUpdate: false })
        .command(({ tr, commands }) => commands.insertContentAt(tr.doc.content.size, content, { updateSelection: true })).run()
      : chain.insertContentAt(editor.state.selection.to, content, { updateSelection: true }).run()
    const markdown = editor.getMarkdown()
    if (!inserted || !referencedStudioImages(markdown).includes(asset.id)) {
      editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false })
      setImageIssue('editorialArticleImageInsertFailed')
    } else {
      last.current = markdown
      imagePicker.onInsert(markdown, asset.id)
    }
    setChoosingImage(false)
  }

  if (preview) return <div className={css.richPreview}><EditorContent editor={editor} /></div>

  return <div className={css.richEditor}>
    <div className={css.richToolbar} role="group" aria-label={t('editorialRichMode')}>
      <Button type="button" size="sm" variant={source ? 'ghost' : 'outline'} aria-pressed={!source}
        onClick={() => { setSource(false) }}>{t('editorialRichVisual')}</Button>
      <Button type="button" size="sm" variant={source ? 'outline' : 'ghost'} aria-pressed={source}
        onClick={() => { setSource(true) }}>{t('editorialRichMarkdown')}</Button>
    </div>
    {!source && <div className={css.richToolbar} role="group" aria-label={t('editorialRichToolbar')}>
      <select className={css.control} aria-label={t('editorialRichFormat')} value={state.heading} disabled={disabled} onChange={change => {
        const level = Number(change.currentTarget.value)
        if (level === 0) editor.chain().focus().setParagraph().run()
        else if (level === 1 || level === 2 || level === 3 || level === 4 || level === 5 || level === 6) {
          editor.chain().focus().setHeading({ level }).run()
        }
      }}>
        <option value={0}>{t('editorialRichParagraph')}</option>
        {[1, 2, 3, 4, 5, 6].map(level => <option key={level} value={level}>{t('editorialRichHeading', { level })}</option>)}
      </select>
      {control('editorialRichBold', () => { editor.chain().focus().toggleBold().run() }, state.bold)}
      {control('editorialRichItalic', () => { editor.chain().focus().toggleItalic().run() }, state.italic)}
      {control('editorialRichBullets', () => { editor.chain().focus().toggleBulletList().run() }, state.bullets)}
      {control('editorialRichOrdered', () => { editor.chain().focus().toggleOrderedList().run() }, state.ordered)}
      {control('editorialRichQuote', () => { editor.chain().focus().toggleBlockquote().run() }, state.quote)}
      {control('editorialRichCode', () => { editor.chain().focus().toggleCodeBlock().run() }, state.code)}
      {control('editorialRichTable', () => { editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() }, undefined, state.table)}
      {state.table && control('editorialRichDeleteTable', () => { editor.chain().focus().deleteTable().run() })}
      {imagePicker && control('editorialInsertImage', () => { setImageIssue(undefined); setChoosingImage(true) })}
      {!imagePicker && images && images.length > 0 && <select className={css.control} aria-label={t('editorialRichImage')} value="" disabled={disabled}
        onChange={change => {
          const image = images.find(asset => asset.id === change.currentTarget.value)
          if (image) editor.chain().focus().insertContent({ type: 'imageReference',
            attrs: { src: STUDIO_IMAGE_PREFIX + image.id, alt: image.title } }).run()
        }}>
        <option value="">{t('editorialRichImage')}</option>
        {images.map(image => <option key={image.id} value={image.id}>{image.title}</option>)}
      </select>}
      {control('editorialRichUndo', () => { editor.chain().focus().undo().run() }, undefined, !state.undo)}
      {control('editorialRichRedo', () => { editor.chain().focus().redo().run() }, undefined, !state.redo)}
    </div>}
    {imageIssue && <p className={css.notice} role="alert">{t(imageIssue)}</p>}
    {source ? <textarea className={css.richSource} rows={8} aria-label={label} disabled={disabled} value={value}
      onChange={change => { onChange?.(change.currentTarget.value) }} /> : <EditorContent editor={editor} />}
    {choosingImage && imagePicker && <EditorialMediaPicker t={t} index={imagePicker.index} selected={[]} limit={1}
      imageOnly={{ ...(imagePicker.pngOrJpeg && { pngOrJpeg: true }),
        ...(imagePicker.attached.length >= imagePicker.limit && { restrictTo: imagePicker.attached }) }}
      onApply={insertArticleImage} onClose={() => { setChoosingImage(false) }}
      onRetry={imagePicker.onRetry} onSnapshot={imagePicker.onSnapshot} />}
  </div>
}
