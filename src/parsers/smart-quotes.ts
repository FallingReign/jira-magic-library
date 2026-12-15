/**
 * Smart quote delimiters
 *
 * Editors such as Slack auto-correct straight double quotes to curly ones
 * (U+201C “ and U+201D ”). YAML, JSON and CSV only treat `"` as a quote,
 * so a curly quote that opens or closes a value breaks parsing.
 *
 * This converts curly double quotes to `"` only where they sit on a value
 * edge. Curly quotes inside text are left as typed. Literal `<<< >>>`
 * blocks are protected before this runs, so their content is never changed.
 */

const CURLY = '[\u201C\u201D]';

// YAML value opening: optional `- ` list marker, optional `key:`, then a curly quote.
const YAML_OPEN = new RegExp(`^([ \\t]*(?:-[ \\t]+)?(?:[^\\n:#"]+:[ \\t]+)?)${CURLY}`);
const YAML_CLOSE = new RegExp(`${CURLY}([ \\t]*)$`);

/**
 * YAML: convert an opening quote at a value start, then the first curly
 * quote ending a line (same or later line) as its closing pair. A closing
 * quote without a converted opening quote is plain text and stays.
 */
function normalizeYaml(content: string): string {
  const lines = content.split('\n');
  let open = false;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]!;
    let rest = line;
    let head = '';
    if (!open) {
      const match = YAML_OPEN.exec(line);
      if (!match) continue;
      head = `${match[1]!}"`;
      rest = line.slice(match[0].length);
      open = true;
    }
    if (YAML_CLOSE.test(rest)) {
      rest = rest.replace(YAML_CLOSE, '"$1');
      open = false;
    }
    line = head + rest;
    lines[i] = line;
  }
  return lines.join('\n');
}

const EDGE_PATTERNS: Record<'csv' | 'json', { open: RegExp; close: RegExp }> = {
  // Opening: after `{ [ , :` or line start. Closing: before `, : } ]` or line end.
  json: {
    open: new RegExp(`((?:^|[{\\[,:])[ \\t]*)${CURLY}`, 'gm'),
    close: new RegExp(`${CURLY}([ \\t]*(?:[,:}\\]]|$))`, 'gm'),
  },
  // Opening: at a field start. Closing: at a field end.
  csv: {
    open: new RegExp(`((?:^|,)[ \\t]*)${CURLY}`, 'gm'),
    close: new RegExp(`${CURLY}([ \\t]*(?:,|$))`, 'gm'),
  },
};

export function normalizeSmartQuoteDelimiters(content: string, format: 'csv' | 'json' | 'yaml'): string {
  if (!/[\u201C\u201D]/.test(content)) return content;
  if (format === 'yaml') return normalizeYaml(content);
  const { open, close } = EDGE_PATTERNS[format];
  return content.replace(open, '$1"').replace(close, '"$1');
}
