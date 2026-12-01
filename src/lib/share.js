import { SITE_URL } from '../config.js';

export async function shareText(text) {
  const full = `${text}\n${SITE_URL}`;
  try {
    if (navigator.share) {
      await navigator.share({ text: full });
      return 'shared';
    }
    await navigator.clipboard.writeText(full);
    return 'copied';
  } catch {
    return 'failed';
  }
}

// Share a text plus a link (used for Blind Runner challenges).
export async function shareLink(text, url) {
  try {
    if (navigator.share) {
      await navigator.share({ text, url });
      return 'shared';
    }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return 'copied';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
