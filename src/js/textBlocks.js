// Turns free text typed in the admin screens into paragraphs and bullet lists.
// A line that starts with "-", "*" or "•" is a bullet point; consecutive bullet
// lines form one list. Any other line is a paragraph. Blank lines are ignored.
// Inline bullets on one line ("• one • two") are split into separate points.

const BULLET = /^\s*[-*•]\s+|^\s*•\s*/

export function parseTextBlocks(text) {
  const blocks = []
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n')

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue

    if (BULLET.test(line)) {
      const items = line
        .replace(BULLET, '')
        .split(/\s+•\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
      const last = blocks[blocks.length - 1]
      if (last && last.type === 'list') last.items.push(...items)
      else blocks.push({ type: 'list', items })
    } else {
      blocks.push({ type: 'paragraph', text: line })
    }
  }
  return blocks
}

// Keeps at most `limit` paragraphs plus bullet points, in order. Used for short previews.
export function limitTextBlocks(blocks, limit) {
  if (!limit) return blocks
  const out = []
  let left = limit
  for (const b of blocks) {
    if (left <= 0) break
    if (b.type === 'paragraph') {
      out.push(b)
      left--
    } else {
      const items = b.items.slice(0, left)
      out.push({ type: 'list', items })
      left -= items.length
    }
  }
  return out
}
