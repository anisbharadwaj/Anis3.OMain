// Tiny markdown renderer (headings, bold, italic, code, lists, links, tables).
// Escapes HTML first to stay safe, then applies formatting.

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderMarkdown(src: string): string {
  let out = escapeHtml(src);

  // fenced code blocks first
  const blocks: string[] = [];
  out = out.replace(/```(\w*)\n?([\s\S]*?)```/g, (_m, lang: string, code: string) => {
    blocks.push(
      `<div class="md-code"><div class="md-code-lang">${lang || 'code'}</div><pre><code>${code}</code></pre>` +
      `<button class="md-copy" data-copy="${encodeURIComponent(code)}">Copy</button></div>`
    );
    return `\u0000BLOCK${blocks.length - 1}\u0000`;
  });

  out = out
    .replace(/^###### (.*)$/gm, '<h6>$1</h6>')
    .replace(/^##### (.*)$/gm, '<h5>$1</h5>')
    .replace(/^#### (.*)$/gm, '<h4>$1</h4>')
    .replace(/^### (.*)$/gm, '<h3>$1</h3>')
    .replace(/^## (.*)$/gm, '<h2>$1</h2>')
    .replace(/^# (.*)$/gm, '<h1>$1</h1>')
    .replace(/^\s*[-*] (.*)$/gm, '<li>$1</li>')
    .replace(/^\s*\d+\. (.*)$/gm, '<li data-ol="1">$1</li>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  // tables
  out = out.replace(/(^\|.+\|\s*$\n?)+/gm, (table) => {
    const rows = table.trim().split('\n').filter((r) => !/^\|[\s:|-]+\|$/.test(r));
    const cells = rows.map((r) => r.split('|').slice(1, -1).map((c) => c.trim()));
    if (cells.length === 0) return table;
    const head = cells[0];
    const body = cells.slice(1);
    return (
      `<table class="md-table"><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead>` +
      `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    );
  });

  // paragraphs: wrap loose lines
  out = out
    .replace(/(<\/(h[1-6]|li|div)>)/g, '$1\n')
    .split(/\n+/)
    .map((line) => {
      const l = line.trim();
      if (!l) return '';
      if (l.startsWith('<h') || l.startsWith('<li') || l.startsWith('<table') || l.startsWith('<div') || l.startsWith('\u0000BLOCK')) return l;
      return `<p>${l}</p>`;
    })
    .filter(Boolean)
    .join('\n');

  out = out.replace(/\u0000BLOCK(\d+)\u0000/g, (_m, i: string) => blocks[Number(i)] ?? '');
  return out;
}
