import type { StudentProfile } from '../types';

export type JourneyStep =
  | 'destination'
  | 'location'
  | 'programme'
  | 'course'
  | 'scorecard'
  | 'budget'
  | 'accommodation'
  | 'services'
  | 'colleges';

export function getCompletedJourneySteps(profile: StudentProfile): JourneyStep[] {
  const steps: JourneyStep[] = [];
  if (profile.destination) steps.push('destination');
  if (profile.location) steps.push('location');
  if (profile.level) steps.push('programme');
  if (profile.course) steps.push('course');
  if (profile.marks || profile.marksUploaded || profile.examName) steps.push('scorecard');
  if (profile.budget) steps.push('budget');
  if (profile.accommodation) steps.push('accommodation');
  if (profile.services.length > 0) steps.push('services');
  return steps;
}

export function getNextJourneyStep(profile: StudentProfile): JourneyStep {
  if (!profile.destination) return 'destination';
  if (!profile.location) return 'location';
  if (!profile.level) return 'programme';
  if (!profile.course) return 'course';
  if (!(profile.marks || profile.marksUploaded || profile.examName)) return 'scorecard';
  if (!profile.budget) return 'budget';
  if (!profile.accommodation) return 'accommodation';
  if (profile.services.length === 0) return 'services';
  return 'colleges';
}
