// The three sibling sites on one domain. Each site styles the switch itself.
// Usage: import { SITES, mountSiteSwitch } from '/shared/sites.js'; mountSiteSwitch(el, 'fungi');
export const SITES = [
  { id: 'plants', href: '/', label: 'Растения', title: 'Зелёная летопись' },
  { id: 'fungi', href: '/fungi/', label: 'Грибы', title: 'Грибница' },
  { id: 'animals', href: '/animals/', label: 'Животные', title: 'Эволюция животных' },
];

export function mountSiteSwitch(el, current) {
  if (!el) return;
  el.classList.add('site-switch');
  el.innerHTML = SITES.map((s) => (s.id === current
    ? `<a href="${s.href}" aria-current="page">${s.label}</a>`
    : `<a href="${s.href}">${s.label}</a>`)).join('');
}
