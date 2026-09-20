export function MarqueeTop() {
  const el = document.createElement('div');
  el.className = 'marquee-bar marquee-bar--top';

  const text = '♫ BINGO MUSICAL ';
  const repeated = text.repeat(20);

  el.innerHTML = `
    <div class="marquee-row">
      <div class="marquee-track">${repeated}${repeated}</div>
    </div>
  `;

  return el;
}

export function MarqueeBottom() {
  const el = document.createElement('div');
  el.className = 'marquee-bar marquee-bar--bottom';

  const text = '♫ BINGO MUSICAL ';
  const repeated = text.repeat(20);

  el.innerHTML = `
    <div class="marquee-row">
      <div class="marquee-track marquee-track--reverse">${repeated}${repeated}</div>
    </div>
  `;

  return el;
}
