/**
 * Reference-counted scroll lock utility for overlapping modals, sheets, and overlays.
 * Prevents one overlay closing from unlocking background scroll while another overlay
 * is still open, and preserves exact scroll position on both window and `.page-content`.
 */

let lockCount = 0;
let savedState = null;

const getAppScrollContainer = () => {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector('.page-content');
  if (!el) return null;
  const style = window.getComputedStyle(el);
  const canScroll = /(auto|scroll)/.test(style.overflowY);
  return canScroll ? el : null;
};

export const acquireScrollLock = () => {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  if (lockCount === 0) {
    const html = document.documentElement;
    const body = document.body;
    const appScroller = getAppScrollContainer();
    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

    savedState = {
      scrollX: window.scrollX || window.pageXOffset || 0,
      scrollY: window.scrollY || window.pageYOffset || 0,
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
      appScroller,
      appScrollTop: appScroller ? appScroller.scrollTop : 0,
      appOverflowY: appScroller ? appScroller.style.overflowY : ''
    };

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.setAttribute('data-scroll-locked', 'true');

    if (scrollbarWidth > 0) {
      const existingPad = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${existingPad + scrollbarWidth}px`;
    }

    if (appScroller) {
      appScroller.style.overflowY = 'hidden';
    }
  }

  lockCount += 1;
  let released = false;

  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);

    if (lockCount === 0 && savedState) {
      const html = document.documentElement;
      const body = document.body;
      const state = savedState;
      savedState = null;

      html.style.overflow = state.htmlOverflow;
      body.style.overflow = state.bodyOverflow;
      body.style.paddingRight = state.bodyPaddingRight;
      body.removeAttribute('data-scroll-locked');

      if (state.appScroller && document.body.contains(state.appScroller)) {
        state.appScroller.style.overflowY = state.appOverflowY;
        state.appScroller.scrollTop = state.appScrollTop;
      }

      window.scrollTo(state.scrollX, state.scrollY);
    }
  };
};

export const getActiveScrollLocks = () => lockCount;

