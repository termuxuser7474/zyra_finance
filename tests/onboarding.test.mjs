import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  SANDBOX_ONBOARDING_KEY,
  DEFAULT_ONBOARDING_STATE,
  getOnboardingStorageKey,
  normalizeOnboardingState
} from '../src/utils/onboardingUtils.js';

import {
  TOUR_STEPS,
  ESSENTIAL_TOUR_STEPS,
  FULL_TOUR_STEPS,
  LAST_TOUR_STEP_INDEX,
  getTourStepsByMode
} from '../src/components/Onboarding/tourSteps.js';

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

describe('tourSteps.js — essential & full walkthrough coverage', () => {
  test('contains focused essential intro with unique IDs and completion screen', () => {
    assert.equal(ESSENTIAL_TOUR_STEPS.length, 9);
    assert.equal(TOUR_STEPS.length, ESSENTIAL_TOUR_STEPS.length);
    const ids = ESSENTIAL_TOUR_STEPS.map((s) => s.id);
    assert.equal(new Set(ids).size, ESSENTIAL_TOUR_STEPS.length);
    assert.equal(ESSENTIAL_TOUR_STEPS[0].id, 'welcome');
    assert.equal(ESSENTIAL_TOUR_STEPS[0].isCentered, true);
    assert.equal(ESSENTIAL_TOUR_STEPS[ESSENTIAL_TOUR_STEPS.length - 1].id, 'complete');
    assert.equal(ESSENTIAL_TOUR_STEPS[ESSENTIAL_TOUR_STEPS.length - 1].isComplete, true);
  });

  test('contains full module walkthrough covering all live Zyra modules', () => {
    assert.ok(FULL_TOUR_STEPS.length >= 16);
    const ids = FULL_TOUR_STEPS.map((s) => s.id);
    assert.equal(new Set(ids).size, FULL_TOUR_STEPS.length);
    ['dashboard', 'add-income', 'add-expense', 'transactions', 'accounts', 'payment-methods', 'credit-cards', 'bills', 'gift-cards', 'investments', 'analytics', 'budgets', 'settings-data'].forEach((requiredId) => {
      assert.ok(ids.includes(requiredId), `Missing module step: ${requiredId}`);
    });
    assert.equal(getTourStepsByMode('full'), FULL_TOUR_STEPS);
    assert.equal(getTourStepsByMode('essential'), ESSENTIAL_TOUR_STEPS);
  });

  test('every non-centered step in both modes defines valid selectors and routes', () => {
    [...ESSENTIAL_TOUR_STEPS, ...FULL_TOUR_STEPS].forEach((step) => {
      assert.ok(step.title && step.title.length > 0);
      assert.ok(step.description && step.description.length > 0);
      assert.ok(step.route && step.route.startsWith('/'));
      if (!step.isCentered) {
        assert.ok(Array.isArray(step.selectors) && step.selectors.length > 0, `Step ${step.id} needs selectors`);
      }
    });
  });
});
