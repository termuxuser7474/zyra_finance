import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { acquireScrollLock, getActiveScrollLocks } from '../src/utils/scrollLock.js';

describe('scrollLock.js — reference-counted scroll locking', () => {
  test('keeps scroll locked across nested overlays and restores exact scroll position only when last lock releases', () => {
    const htmlStyle = { overflow: 'auto' };
    const bodyStyle = { overflow: '', paddingRight: '' };
    const attrs = new Map();
    const scrollCalls = [];

    const appScroller = {
      scrollTop: 240,
      style: { overflowY: 'auto' }
    };

    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;

    globalThis.window = {
      innerWidth: 1200,
      scrollX: 0,
      scrollY: 320,
      pageXOffset: 0,
      pageYOffset: 320,
      getComputedStyle: (el) => {
        if (el === appScroller) return { overflowY: 'auto' };
        return { paddingRight: '0px' };
      },
      scrollTo: (x, y) => scrollCalls.push([x, y])
    };

    globalThis.document = {
      documentElement: { style: htmlStyle, clientWidth: 1185 },
      body: {
        style: bodyStyle,
        setAttribute: (k, v) => attrs.set(k, v),
        removeAttribute: (k) => attrs.delete(k),
        contains: (el) => el === appScroller
      },
      querySelector: (sel) => (sel === '.page-content' ? appScroller : null)
    };

    try {
      const release1 = acquireScrollLock();
      assert.equal(getActiveScrollLocks(), 1);
      assert.equal(htmlStyle.overflow, 'hidden');
      assert.equal(bodyStyle.overflow, 'hidden');
      assert.equal(bodyStyle.paddingRight, '15px');
      assert.equal(appScroller.style.overflowY, 'hidden');
      assert.equal(attrs.get('data-scroll-locked'), 'true');

      const release2 = acquireScrollLock();
      assert.equal(getActiveScrollLocks(), 2);

      // Closing first overlay must NOT unlock while second overlay is still open
      release1();
      assert.equal(getActiveScrollLocks(), 1);
      assert.equal(bodyStyle.overflow, 'hidden');
      assert.equal(appScroller.style.overflowY, 'hidden');

      // Double-releasing first lock must be a safe no-op
      release1();
      assert.equal(getActiveScrollLocks(), 1);
      assert.equal(bodyStyle.overflow, 'hidden');

      // Closing final overlay must restore styles and scroll positions
      release2();
      assert.equal(getActiveScrollLocks(), 0);
      assert.equal(htmlStyle.overflow, 'auto');
      assert.equal(bodyStyle.overflow, '');
      assert.equal(bodyStyle.paddingRight, '');
      assert.equal(attrs.has('data-scroll-locked'), false);
      assert.equal(appScroller.style.overflowY, 'auto');
      assert.equal(appScroller.scrollTop, 240);
      assert.deepEqual(scrollCalls, [[0, 320]]);
    } finally {
      globalThis.window = prevWindow;
      globalThis.document = prevDocument;
    }
  });
});

