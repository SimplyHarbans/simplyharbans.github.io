// The three panels and keyboard-accessible radio controls work without JS.
// Keep a shared URL on the same recorded run across refreshes.
const choices = [...document.querySelectorAll('input[name="case"]')];
function restoreCase() {
  const requested = new URLSearchParams(location.search).get('case');
  const choice = choices.find(input => input.value === requested) ?? choices.find(input => input.defaultChecked);
  choice.checked = true;
}
restoreCase();
window.addEventListener('pageshow', restoreCase);
window.addEventListener('popstate', restoreCase);
for (const input of choices) input.addEventListener('change', () => {
  const address = new URL(location.href);
  address.searchParams.set('case', input.value);
  history.replaceState(history.state, '', address);
});
