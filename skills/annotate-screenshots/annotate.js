// Paste into chrome-devtools evaluate_script as: () => { <this file>; return __ann([...]); }
// Each item: { el: 'css selector' | () => Element, label?: string, side?: 'left'|'right'|'top'|'topright'|'below', w?: number (label max width), dy?: number (move label down), color?: string }
// Draws boxes and callouts, then adds a div role=img aria-label="annotation-frame" around everything drawn.
// take_snapshot, find that uid, then take_screenshot({uid, filePath}) to capture exactly the annotated area.
window.__ann = (items, pad = 16) => {
  document.querySelectorAll('.__ann').forEach(n => n.remove());
  const boxes = [];
  const add = (tag, css) => { const n = document.createElement(tag); n.className = '__ann'; Object.assign(n.style, { position: 'absolute', zIndex: 2147483647, pointerEvents: 'none' }, css); document.body.appendChild(n); return n; };
  for (const it of items) {
    const el = typeof it.el === 'string' ? document.querySelector(it.el) : it.el();
    if (!el) continue;
    const r = el.getBoundingClientRect(); const x = r.left + scrollX, y = r.top + scrollY;
    add('div', { left: x - 4 + 'px', top: y - 3 + 'px', width: r.width + 8 + 'px', height: r.height + 6 + 'px', border: '3px solid ' + (it.color || '#f59e0b'), borderRadius: '6px', boxSizing: 'border-box' });
    boxes.push({ x: x - 4, y: y - 3, w: r.width + 8, h: r.height + 6 });
    if (!it.label) continue;
    const lab = add('div', { background: it.color || '#f59e0b', color: '#111', font: '600 14px/1.35 system-ui, sans-serif', padding: '6px 10px', borderRadius: '6px', maxWidth: (it.w || 260) + 'px', boxShadow: '0 2px 8px rgba(0,0,0,.4)' });
    lab.textContent = it.label;
    const lw = Math.min(lab.offsetWidth, it.w || 260), lh = lab.offsetHeight;
    let lx, ly;
    if (it.side === 'below') { lx = x; ly = y + r.height + 14; } else if (it.side === 'top') { lx = x; ly = y - lh - 14; } else if (it.side === 'topright') { lx = x + r.width - lw; ly = y - lh - 14; }
    else if (it.side === 'right') { lx = x + r.width + 28; ly = y + r.height / 2 - lh / 2; }
    else { lx = x - lw - 28; ly = y + r.height / 2 - lh / 2; }
    if (it.dy) ly += it.dy;
    lx = Math.max(scrollX + 8, Math.min(lx, scrollX + document.documentElement.clientWidth - lw - 8));
    lab.style.left = lx + 'px'; lab.style.top = ly + 'px';
    if (it.side !== 'top' && it.side !== 'topright' && it.side !== 'below') {
      const right = it.side === 'right';
      const ax = right ? lx : lx + lw, ay = ly + lh / 2, bx = right ? x + r.width + 4 : x - 4, by = y + r.height / 2;
      const minx = Math.min(ax, bx) - 4, miny = Math.min(ay, by) - 4, wv = Math.abs(bx - ax) + 8, hv = Math.abs(by - ay) + 8;
      const s = add('div', { left: minx + 'px', top: miny + 'px', width: wv + 'px', height: hv + 'px' });
      s.innerHTML = '<svg width="' + wv + '" height="' + hv + '"><line x1="' + (ax - minx) + '" y1="' + (ay - miny) + '" x2="' + (bx - minx) + '" y2="' + (by - miny) + '" stroke="' + (it.color || '#f59e0b') + '" stroke-width="3"/><circle cx="' + (bx - minx) + '" cy="' + (by - miny) + '" r="4" fill="' + (it.color || '#f59e0b') + '"/></svg>';
    }
    boxes.push({ x: lx, y: ly, w: lw, h: lh });
  }
  if (!boxes.length) throw new Error('__ann: no selector matched an element');
  const x0 = Math.min(...boxes.map(b => b.x)) - pad, y0 = Math.min(...boxes.map(b => b.y)) - pad;
  const x1 = Math.max(...boxes.map(b => b.x + b.w)) + pad, y1 = Math.max(...boxes.map(b => b.y + b.h)) + pad;
  const fr = add('div', { left: Math.max(0, x0) + 'px', top: Math.max(0, y0) + 'px', width: (x1 - Math.max(0, x0)) + 'px', height: (y1 - Math.max(0, y0)) + 'px' }); fr.setAttribute('role', 'img'); fr.setAttribute('aria-label', 'annotation-frame');
  return JSON.stringify({ x: Math.max(0, x0), y: Math.max(0, y0), width: x1 - Math.max(0, x0), height: y1 - Math.max(0, y0) });
};
