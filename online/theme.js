// The theme button and the sticky header, as on caelusresearch.io (assets/js/site.js there).
// Loaded in <head>, so the theme is set before the page paints.
{
  const KEY = 'cr:theme', root = document.documentElement;
  const dark = matchMedia('(prefers-color-scheme: dark)');
  let choice = 'white';
  try { choice = localStorage.getItem(KEY) || choice; } catch { /* storage may be off */ }
  if (!['white', 'night', 'auto'].includes(choice)) choice = 'white';
  const apply = () => {
    root.dataset.pref = choice;
    root.dataset.theme = choice === 'auto' ? (dark.matches ? 'night' : 'white') : choice;
  };
  apply();
  dark.addEventListener('change', apply);

  addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('themeToggle'), header = document.getElementById('siteHeader');
    const names = { white: 'White', night: 'Night', auto: 'Auto (follows the system)' };
    const label = () => { button.title = 'Theme: ' + names[choice]; button.setAttribute('aria-label', button.title); };
    label();
    button.addEventListener('click', () => {
      choice = { white: 'night', night: 'auto', auto: 'white' }[choice];
      try { localStorage.setItem(KEY, choice); } catch { /* storage may be off */ }
      apply(); label();
    });
    // The header hides while scrolling down and returns on scrolling up.
    let last = scrollY;
    addEventListener('scroll', () => {
      header.classList.toggle('is-hidden', scrollY > last && scrollY > 120);
      last = scrollY;
    }, { passive: true });
  });
}
