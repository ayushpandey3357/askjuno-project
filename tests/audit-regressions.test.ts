import assert from 'node:assert/strict';
import test from 'node:test';
import { isPlaceholderUrl } from '../src/lib/funding.ts';
import { getCompletedJourneySteps, getNextJourneyStep } from '../src/lib/journey.ts';
import { readSavedCompareIds } from '../src/lib/compare.ts';
import type { StudentProfile } from '../src/types.ts';

const profile: StudentProfile = {
  destination: 'India',
  location: 'Delhi',
  level: "Bachelor's",
  course: 'Computer Science',
  budget: '500000',
  budgetCurrency: 'INR',
  totalBudget: '',
  hostelBudget: '',
  needsScholarship: false,
  marks: '',
  marksUploaded: true,
  extractedMarks: '',
  marksVerified: false,
  accommodation: 'College hostel',
  examName: '',
  passingYear: '',
  entranceScore: '',
  studentName: '',
  studentEmail: '',
  phone: '',
  services: ['scholarship'],
};

test('resumes at the first unanswered journey step and skips a completed scorecard', () => {
  assert.equal(getNextJourneyStep(profile), 'colleges');
  assert.deepEqual(getCompletedJourneySteps(profile), [
    'destination', 'location', 'programme', 'course', 'scorecard', 'budget', 'accommodation', 'services',
  ]);
  assert.equal(getNextJourneyStep({ ...profile, accommodation: '', services: [] }), 'accommodation');
});

test('ignores malformed saved comparisons and limits valid selections to three unique IDs', () => {
  assert.deepEqual(readSavedCompareIds('not-json'), []);
  assert.deepEqual(readSavedCompareIds('{"college":"a"}'), []);
  assert.deepEqual(readSavedCompareIds('["a", 1, "b", "a", "c", "d"]'), ['a', 'b', 'c']);
  assert.deepEqual(readSavedCompareIds(null), []);
});

test('identifies example.com placeholders but allows real provider URLs', () => {
  assert.equal(isPlaceholderUrl('https://example.com/funding'), true);
  assert.equal(isPlaceholderUrl('https://apply.example.com/funding'), true);
  assert.equal(isPlaceholderUrl('https://sbi.co.in/education-loan'), false);
  assert.equal(isPlaceholderUrl('not a url'), false);
});
