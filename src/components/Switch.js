export function Switch({ label, description = '', checked = true, onChange = null } = {}) {
  const el = document.createElement('div');
  el.className = 'switch-row';

  const text = document.createElement('span');
  text.className = 'switch-text';
  const lab = document.createElement('span');
  lab.className = 'switch-label';
  lab.textContent = label;
  text.appendChild(lab);
  if (description) {
    const desc = document.createElement('span');
    desc.className = 'switch-desc';
    desc.textContent = description;
    text.appendChild(desc);
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'switch';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-label', label);

  const knob = document.createElement('span');
  knob.className = 'switch-knob';
  btn.appendChild(knob);

  let on = !!checked;
  function apply() {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-checked', String(on));
  }
  apply();

  btn.addEventListener('click', () => {
    on = !on;
    apply();
    if (onChange) onChange(on);
  });

  el.append(text, btn);

  return { el, get: () => on, set: (v) => { on = !!v; apply(); } };
}
