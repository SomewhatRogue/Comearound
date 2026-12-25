/** Small pictures drawn by hand: the treats, a bone, a padlock, and the trails for the wardrobe. */
import type { Treat } from '../shared/treats';

const svg = (inner: string, cls = '', box = '0 0 32 32') => `<svg class="ico ${cls}" viewBox="${box}" aria-hidden="true"><g stroke="#2b2a22" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" fill="none">${inner}</g></svg>`;
const BONE = 'M9.2 11.700a3.6 3.6 0 1 1 5.4-4.300l8.8 0a3.6 3.6 0 1 1 5.3 4.5 3.6 3.6 0 1 1-5.3 4.500h-8.800a3.6 3.6 0 1 1-5.4-4.700z';

const TREAT: Record<Treat, string> = {
  boots: '<path d="M10 4h9v13.500l7.5 3.300q2 1 2 4.200H10z" fill="#e2553f"/><path d="M10 4h9v3.800h-9z" fill="#fff1d6"/><path d="M9.5 25h19.500v3H9.500z" fill="#7b2d22"/><path d="M13.5 25v3M18 25v3M22.5 25v3"/>',
  bark: '<path d="M4 13.500l11-7v19l-11-7z" fill="#f2c84b"/><path d="M4 13v6.2" /><path d="M6.5 20l1.8 6h4l-1.6-4.5" fill="#d9a92c"/><path d="M19.5 11.500q3.2 4.5 0 9M23.5 8.200q5.6 7.8 0 15.6" stroke-width="2.6"/>',
  wind: '<g stroke="#4f97c4" stroke-width="3.2"><path d="M3.5 12.500h15a4 4 0 1 0-3.8-5.3"/><path d="M6 18h18.500a3.6 3.6 0 1 1-3.4 4.8"/><path d="M3.5 23.500h10a2.8 2.8 0 1 1-2.5 4"/></g>',
  paws: '<g fill="#f0a9b8"><ellipse cx="16" cy="21" rx="7" ry="5.8"/><ellipse cx="7" cy="14.5" rx="2.9" ry="3.7"/><ellipse cx="13" cy="9" rx="2.9" ry="3.9"/><ellipse cx="19.5" cy="9" rx="2.9" ry="3.9"/><ellipse cx="25.2" cy="14.5" rx="2.9" ry="3.7"/></g>',
  nose: '<path d="M5.5 12.500Q6 6.5 16 6.500t10.5 6q0 6-7 9.5-1.3.8-1.3 5.500h-4.400q0-4.7-1.3-5.5-7-3.5-7-9.500z" fill="#4a4440"/><path d="M10.5 13.200q2.5-1.5 3.2 1.300M21.5 13.200q-2.5-1.5-3.2 1.3" stroke="#15110f" stroke-width="2.6"/><path d="M10 9.700q3-1.5 6-1.4" stroke="#9b918a" stroke-width="1.8"/>',
  guard: '<path d="M16 3.500l11 3.700v8q0 9-11 13.500Q5 24.2 5 15.200v-8z" fill="#5f9bd8"/><path d="M16 3.500l11 3.700v8q0 9-11 13.500z" fill="#3f78c0"/><path d="M10.5 15.500l4 4.2 7.5-8.2" stroke="#fff" stroke-width="3"/>',
  steady: '<path d="M8.5 18.500a5 5 0 0 1 .4-10 7 7 0 0 1 13.3-.4 5.3 5.3 0 0 1 1.3 10.400z" fill="#b9c3d6"/><path d="M17.5 15.500l-6 7.500h4.500l-1.8 6 7-8.500h-4.600z" fill="#f2c84b"/>',
  squeaky: '<path d="M8 17.500q-4.5-.5-4.5 3Q4 28 15 28q11.5 0 12.5-9 .3-3.5-2.5-3-3 1.8-6 .5 2.7-2 2.7-5.300A7 7 0 0 0 14.7 4 7 7 0 0 0 7.8 11q0 3 2.2 5z" fill="#f7cf3f"/><path d="M8 9.500L3 11q-.8 1.3 0 2.300l5.5.4z" fill="#ee7f2d"/><circle cx="12.8" cy="9.3" r="1.3" fill="#2b2a22"/><path d="M15 22q4.5 1.5 7.5-2"/>',
  stare: '<path d="M2.5 16Q9 7 16 7t13.5 9Q23 25 16 25T2.5 16z" fill="#fff"/><circle cx="16" cy="16" r="6.2" fill="#5cb2dc"/><circle cx="16" cy="16" r="3" fill="#15161b"/><circle cx="18" cy="13.8" r="1.3" fill="#fff" stroke="none"/><path d="M4 9.500L7 7.200M28 9.500l-3-2.300M16 3.800V2" stroke-width="2.2"/>',
  sausage: '<path d="M4.5 13.500q-1.2 11 9 14 11.5 2 14.2-9.5 1-4.2-2-4.8-2.9-.4-3.7 3.1-1.2 5.7-6.5 5-5-1.2-4.5-7.3 0-3.6-3-3.7-3.1 0-3.5 3.200z" fill="#c5583a"/><path d="M8 13q-.8 8.5 5 11" stroke="#f0a583" stroke-width="2.2"/><path d="M7.5 10L6 6.500M26 13l2.5-3"/>',
  rolled: '<path d="M4 20.500l5-3.500q8-5.5 15-.5l4 3-4 3.500q-7 5-15 0z" fill="#a9b7a2"/><path d="M9 17l-5-4v13l5-3.5" fill="#8c9b86"/><path d="M12 16.500v7M15.5 15.500v9M19 15.500v9"/><path d="M23.2 18.200l1.8 1.800m0-1.800l-1.8 1.8"/><g stroke="#7f9c3c" stroke-width="2.2"><path d="M9 12q-2-2 0-4t0-4M16 11q-2-2 0-4t0-4M23 12q-2-2 0-4t0-4"/></g>',
  tin: '<path d="M5 11h22v14q0 3-11 3T5 25z" fill="#d2453c"/><ellipse cx="16" cy="10.5" rx="11.5" ry="4.5" fill="#e96a5a"/><g transform="translate(6.6 11.8) scale(.58)"><path d="' + BONE + '" fill="#fff1d6"/></g>',
};
export const treatIcon = (t: Treat): string => svg(TREAT[t], 'treat-ico');
export const boneIcon = `<svg class="bone" viewBox="4 4 28 20" aria-hidden="true"><path d="${BONE}" fill="#fff8e6" stroke="#2b2a22" stroke-width="1.9" stroke-linejoin="round"/></svg>`;
export const lockIcon = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="currentColor"/></svg>';
export const noneIcon = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12.5 27.500l15-15" stroke="currentColor" stroke-width="2.6"/></svg>';

const heart = (x: number, y: number, s: number, c: string) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 3.500C-8-2.5-3.5-8 0-4 3.5-8 8-2.5 0 3.500z" fill="${c}"/>`;
const star = (x: number, y: number, s: number, c: string) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-6l1.7 3.7 4.1.5-3 2.7.8 4L0 2.900l-3.6 2 .8-4-3-2.7 4.1-.5z" fill="${c}"/>`;
const flower = (x: number, y: number, s: number, c: string) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map((a) => `<ellipse rx="2.2" ry="3.2" cy="-3.3" transform="rotate(${a})" fill="${c}"/>`).join('')}<circle r="1.9" fill="#ffd23f"/></g>`;
/** A trail, as a picture: getting smaller as it goes. */
const TRAILS: Record<string, string> = {
  leaves: [[31, 27, 1.2, '#d9702b', 20], [20, 17, 1, '#e8a13a', -40], [11, 27, 0.8, '#b5482c', 60], [6, 14, 0.6, '#e8a13a', 10]].map(([x, y, s, c, r]) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 6Q-6 1 0-7 6 1 0 6zM0 8V-3" fill="${c}" stroke="#7a3d1c" stroke-width=".9"/>`).join(''),
  hearts: heart(30, 26, 1.35, '#ef5f8a') + heart(18, 16, 1, '#f58bab') + heart(9, 27, 0.75, '#ef5f8a'),
  bubbles: [[30, 25, 6], [19, 14, 4.5], [11, 26, 3.4], [6, 15, 2.2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dff3fc" stroke="#7dbbd9" stroke-width="1.3"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.22}" fill="#fff"/>`).join(''),
  flowers: flower(30, 26, 1.25, '#fff') + flower(19, 16, 1, '#f49ac0') + flower(9, 27, 0.8, '#b79be6'),
  stars: star(30, 25, 1.35, '#ffd23f') + star(18, 15, 1, '#ffe27a') + star(9, 27, 0.75, '#ffd23f'),
  rainbow: ['#e8574a', '#f39a3b', '#f7d548', '#6dbb5a', '#4f97d8', '#8d6bcf'].map((c, i) => `<path d="M4 ${31 - i * 3.2}Q20 ${29 - i * 3.2} 36 ${17 - i * 2.3}" fill="none" stroke="${c}" stroke-width="3.4"/>`).join(''),
};
export const trailIcon = (id: string): string => `<svg class="trail-ico" viewBox="0 0 40 40" aria-hidden="true">${TRAILS[id] ?? ''}</svg>`;
