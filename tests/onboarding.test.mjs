import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  SANDBOX_ONBOARDING_KEY,
  DEFAULT_ONBOARDING_STATE,
  getOnboardingStorageKey,
  normalizeOnboardingState
} from '../src/utils/onboardingUtils.js';

import { TOUR_STEPS, LAST_TOUR_STEP_INDEX } from '../src/components/Onboarding/tourSteps.js';

describe('onboardingService.js — state isolation & normalization', () => {
  test('isolates storage keys per authenticated UID and sandbox', () => {
    assert.equal(getOnboardingStorageKey(null), SANDBOX_ONBOARDING_KEY);
    assert.equal(getOnboardingStorageKey(''), SANDBOX_ONBOARDING_KEY);
    assert.equal(getOnboardingStorageKey('user-A'), 'zyra_onboarding_user_user-A_v1');
    assert.equal(getOnboardingStorageKey('user-B'), 'zyra_onboarding_user_user-B_v1');
    assert.notEqual(getOnboardingStorageKey('user-A'), getOnboardingStorageKey('user-B'));
    assert.notEqual(getOnboardingStorageKey('user-A'), getOnboardingStorageKey(null));
  });

  test('normalizes invalid, missing, or out-of-range onboarding payloads safely', () => {
    assert.deepEqual(normalizeOnboardingState(null), DEFAULT_ONBOARDING_STATE);
    assert.deepEqual(normalizeOnboardingState('bad'), DEFAULT_ONBOARDING_STATE);

    const badStatus = normalizeOnboardingState({ status: 'hacked', currentStep: 99 }, LAST_TOUR_STEP_INDEX);
    assert.equal(badStatus.status, 'unseen');
    assert.equal(badStatus.currentStep, LAST_TOUR_STEP_INDEX);

    const negStep = normalizeOnboardingState({ status: 'in_progress', currentStep: -5 }, LAST_TOUR_STEP_INDEX);
    assert.equal(negStep.status, 'in_progress');
    assert.equal(negStep.currentStep, 0);

    const completed = normalizeOnboardingState({ status: 'completed', currentStep: 10, completedAt: 123456 }, LAST_TOUR_STEP_INDEX);
    assert.equal(completed.status, 'completed');
    assert.equal(completed.completedAt, 123456);
  });
});

describe('tourSteps.js — step completeness & route coverage', () => {
  test('contains all 11 required tour steps in order with unique IDs', () => {
    assert.equal(TOUR_STEPS.length, 11);
    const ids = TOUR_STEPS.map((s) => s.id);
    assert.equal(new Set(ids).size, 11);
    assert.equal(TOUR_STEPS[0].id, 'welcome');
    assert.equal(TOUR_STEPS[0].isCentered, true);
    assert.equal(TOUR_STEPS[10].id, 'complete');
    assert.equal(TOUR_STEPS[10].isComplete, true);
  });

  test('every non-centered step defines at least one valid selector and route', () => {
    TOUR_STEPS.forEach((step) => {
      assert.ok(step.title && step.title.length > 0);
      assert.ok(step.description && step.description.length > 0);
      assert.ok(step.route && step.route.startsWith('/'));
      if (!step.isCentered) {
        assert.ok(Array.isArray(step.selectors) && step.selectors.length > 0, `Step ${step.id} needs selectors`);
      }
    });
  });
});
