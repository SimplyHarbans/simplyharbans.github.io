import {options,matches} from './catalog-data.mjs';
export {options,matches};

export function mountCatalog(section) {
  const filter = section.querySelector('.filter');
  const groups = Array.from(section.querySelectorAll('.group'), title => {
    const list = title.nextElementSibling;
    const projects = Array.from(list.querySelectorAll('li'), row => ({
      row, label: row.querySelector('small').textContent
    }));
    return {title, list, projects};
  });
  const buttons = options.map(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option;
    button.addEventListener('click', () => select(option));
    filter.append(button);
    return button;
  });
  function select(option) {
    let total = 0;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.textContent === option));
    }
    for (const {title, list, projects} of groups) {
      let count = 0;
      for (const {row, label} of projects) {
        row.hidden = !matches(label, option);
        if (!row.hidden) count++;
      }
      total += count;
      title.hidden = count === 0 || option !== 'All';
      list.hidden = count === 0;
    }
    section.querySelector('.count').textContent = total +
      (total === 1 ? ' example' : ' examples') + (option === 'All' ? ' across the portfolio' : ' using ' + option);
  }
  select('All');
  filter.hidden = false;
}

if (typeof document !== 'undefined') {
  const catalog = document.getElementById('projects');
  if (catalog) mountCatalog(catalog);
}

