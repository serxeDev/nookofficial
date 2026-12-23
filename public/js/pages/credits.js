import { store } from '../store.js';
import { h } from '../ui.js';

/**
 * The build bar.
 *
 * It names the developer, the version and the maker of the app, the way a
 * splash screen does. The Android line is left out, since this runs in a
 * browser and not on a phone.
 */

/** The version as V1.0.0, the way the splash screens write it. */
export const versionLabel = () => `V${store.version || '1.0.0'}`;

/** The developer's own site. */
export const DEVELOPER_URL = 'https://serxe.dev';

/** The page for this app on the maker's site. */
export const APP_URL = 'https://appbuildersph.com/apps/nook-task-management-app';

/** The small round picture of the developer, which opens their site. */
const avatar = () => h('a', { href: DEVELOPER_URL, target: '_blank', rel: 'noopener noreferrer', class: 'credit-avatar-link', title: 'serxe.dev', 'aria-label': 'Serxe, the developer' },
  h('img', { src: '/images/serxe.png', alt: '', class: 'credit-avatar', width: 31, height: 31, loading: 'lazy', decoding: 'async' }));

/** The maker's logo, which opens this app's page on their site. */
const maker = () => h('a', { href: APP_URL, target: '_blank', rel: 'noopener noreferrer', class: 'credit-logo-link', title: APP_URL, 'aria-label': 'Nook on AppBuildersPH' },
  h('img', { src: '/images/appbuildersph_logo.png', alt: 'AppBuildersPH', class: 'credit-logo', width: 144, height: 54, loading: 'lazy', decoding: 'async' }));

/** A dot between two facts, the way the splash screens do it. */
const dot = () => h('span', { class: 'credit-dot', 'aria-hidden': 'true' }, '•');

/** The whole bar. */
export function creditBar() {
  return h('div', { class: 'credit-bar' },
    avatar(),
    h('a', { href: DEVELOPER_URL, target: '_blank', rel: 'noopener noreferrer', class: 'credit-name hover:underline', title: DEVELOPER_URL }, 'Developer'),
    dot(),
    h('span', { class: 'credit-version' }, versionLabel()),
    dot(),
    maker());
}
