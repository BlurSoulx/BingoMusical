export function Dropdown({
  options = [],
  selected = [],
  multi = false,
  placeholder = 'Seleccionar',
  onChange = null,
} = {}) {
  let values = multi ? [...selected] : selected.slice(0, 1);

  const el = document.createElement('div');
  el.className = 'dropdown';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'dropdown-toggle';

  const valueEl = document.createElement('span');
  valueEl.className = 'dropdown-value';
  const chevron = document.createElement('span');
  chevron.className = 'dropdown-chevron';
  chevron.textContent = '\u25BE';
  toggle.append(valueEl, chevron);

  const panel = document.createElement('div');
  panel.className = 'dropdown-panel';
  panel.hidden = true;

  el.append(toggle, panel);

  const labelOf = (v) => {
    const opt = options.find((o) => o.value === v);
    return opt ? opt.label : v;
  };

  function renderToggle() {
    if (values.length === 0) {
      valueEl.textContent = placeholder;
      valueEl.classList.add('placeholder');
    } else if (multi && values.length > 2) {
      valueEl.textContent = values.length + ' seleccionados';
      valueEl.classList.remove('placeholder');
    } else {
      valueEl.textContent = values.map(labelOf).join(', ');
      valueEl.classList.remove('placeholder');
    }
  }

  function renderPanel() {
    panel.innerHTML = '';
    options.forEach((opt) => {
      const label = document.createElement('label');
      label.className = 'dropdown-option';
      label.dataset.value = opt.value;
      if (multi) {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = values.includes(opt.value);
        label.append(input, document.createTextNode(opt.label));
        input.addEventListener('change', () => {
          const i = values.indexOf(opt.value);
          if (i >= 0) values.splice(i, 1);
          else values.push(opt.value);
          renderToggle();
          syncOptions();
          if (onChange) onChange([...values]);
        });
      } else {
        label.append(document.createTextNode(opt.label));
        const check = document.createElement('span');
        check.className = 'dropdown-check';
        check.textContent = '\u2713';
        label.append(check);
        label.addEventListener('click', (e) => {
          e.preventDefault();
          values = [opt.value];
          renderToggle();
          syncOptions();
          close();
          if (onChange) onChange([...values]);
        });
      }
      panel.appendChild(label);
    });
    syncOptions();
  }

  function syncOptions() {
    panel.querySelectorAll('.dropdown-option').forEach((opt) => {
      const v = opt.dataset.value;
      const on = values.includes(v);
      opt.classList.toggle('selected', on);
      const input = opt.querySelector('input');
      if (input) input.checked = on;
    });
  }

  function open() {
    el.classList.add('open');
    panel.hidden = false;
  }

  function close() {
    el.classList.remove('open');
    panel.hidden = true;
  }

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (panel.hidden) open();
    else close();
  });

  panel.addEventListener('click', (e) => e.stopPropagation());

  const onDocClick = (e) => {
    if (!el.isConnected) {
      document.removeEventListener('click', onDocClick);
      return;
    }
    if (!el.contains(e.target)) close();
  };
  document.addEventListener('click', onDocClick);

  renderToggle();
  renderPanel();

  return {
    el,
    getValues: () => [...values],
    setValues: (vals) => {
      values = multi ? [...vals] : vals.slice(0, 1);
      renderToggle();
      renderPanel();
    },
  };
}
