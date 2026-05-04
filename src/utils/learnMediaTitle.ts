/** Display title from Mongo filename (client-side fallback when `title` empty). */
export function filenameToDisplayTitle(fileName: string | undefined): string {
  const base = String(fileName ?? '')
    .trim()
    .split(/[/\\]/)
    .pop() || ''
  const stem = base.replace(/\.[^.]+$/i, '').replace(/[_]+/g, ' ').trim()
  if (!stem) return 'Video'
  const words = stem.split(/[-\s]+/).filter(Boolean)
  if (words.length === 0) return 'Video'
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')
}
