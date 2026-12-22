export function extractUnclosedPrefillPrefix(prefillTxt: string): { prefix: string; checkHead: string } {
  if (typeof prefillTxt !== 'string' || !prefillTxt.trim()) return { prefix: '', checkHead: '' }
  const trimmed = prefillTxt.trim()
  const openMatches = Array.from(trimmed.matchAll(/<([A-Za-z0-9_~\u4e00-\u9fa5-]+)(?:\s[^>]*)?>/g))
  for (let i = openMatches.length - 1; i >= 0; i--) {
    const fullTag = openMatches[i]![0]
    const tagName = openMatches[i]![1]
    if (!trimmed.includes('</' + tagName + '>')) {
      return { prefix: fullTag + '\n', checkHead: '<' + tagName }
    }
  }
  return { prefix: '', checkHead: '' }
}
