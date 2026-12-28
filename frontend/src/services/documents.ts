export const documentExtensions = '.pdf,.ppt,.pptx,.docx,.txt'

export function validateDocument(file: File) {
  if (!documentExtensions.split(',').includes(file.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? '')) {
    return 'Choose a PDF, PPT, PPTX, DOCX, or TXT file.'
  }
  if (!file.size) return 'This file is empty. Choose another document.'
  if (file.size > 25 * 1024 * 1024) return 'Choose a file no larger than 25 MB.'
  return ''
}
