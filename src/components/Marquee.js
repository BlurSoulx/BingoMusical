export function Marquee() {
  const el = document.createElement('div');
  el.className = 'marquee-bar';

  const text = '♫ BINGO MUSICAL ';
  const repeated = text.repeat(20);

  el.innerHTML = `
    <div class="marquee-row marquee-row--top">
      <div class="marquee-track">${repeated}${repeated}</div>
    </div>
    <div class="marquee-row marquee-row--bottom">
      <div class="marquee-track marquee-track--reverse">${repeated}${repeated}</div>
    </div>
  `;

  return el;
}
