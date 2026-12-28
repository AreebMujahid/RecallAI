import { useId, useRef } from 'react'
import { FileText, UploadCloud } from 'lucide-react'
import { documentExtensions } from '../../services/documents'

export default function DocumentPicker({ file, disabled, onSelect }: {
  file: File | null
  disabled?: boolean
  onSelect: (file: File) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const hint = useId()
  return <div className="document-picker dropzone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
    event.preventDefault()
    const dropped = event.dataTransfer.files[0]
    if (dropped && !disabled) onSelect(dropped)
  }}>
    <UploadCloud size={28} aria-hidden="true" />
    <button className="button primary" type="button" disabled={disabled} aria-describedby={hint} onClick={() => input.current?.click()}>
      {file ? 'Choose a different file' : 'Upload files'}
    </button>
    <p id={hint}>Or drag one file here. PDF, PPT, PPTX, DOCX, or TXT · 25 MB max.</p>
    <input ref={input} type="file" accept={documentExtensions} onChange={(event) => {
      const selected = event.currentTarget.files?.[0]
      if (selected) onSelect(selected)
      event.currentTarget.value = ''
    }} />
    {file && <strong className="selected-document"><FileText size={16} aria-hidden="true" />{file.name}</strong>}
  </div>
}
