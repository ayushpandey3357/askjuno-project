// ============================================================================
// ASK JUNO — shared domain types
// ============================================================================

export type Destination = 'India' | 'Abroad' | 'Both';

export type ProgrammeLevel =
  | 'Diploma'
  | "Bachelor's"
  | "Master's"
  | 'PG Diploma'
  | 'PhD';

export type CourseCategory =
  | 'Engineering'
  | 'Computer Science'
  | 'Management'
  | 'Medical'
  | 'Arts'
  | 'Commerce'
  | 'Science'
  | 'Law'
  | 'Other';

// A recommendation categorisation — NOT an admission probability.
export type RiskCategory = 'Ambitious' | 'Target' | 'Safe';

export type DataStatus = 'verified' | 'unverified' | 'historical';

// Accommodation preferences collected before scholarship recommendations.
export type AccommodationPreference =
  | 'College hostel'
  | 'Private hostel / PG'
  | 'Rental accommodation'
  | 'Day scholar'
  | 'Living with family'
  | 'No accommodation required'
  | 'Need recommendations';

export interface College {
  id: string;
  name: string;
  city: string;
  state: string;
  country: string;
  region: string;
  type: string; // e.g. "Engineering", "Business", "Medical"
  levels: ProgrammeLevel[];
  courses: CourseCategory[];
  annualFees: number; // in INR
  currency: string;
  // minimum admission score/percentile per level (%). 0 = not applicable.
  cutoff: Record<ProgrammeLevel, number>;
  admission: string;
  hostel: string;
  attendance: string;
  placements: string;
  placementRate?: number; // % if available
  campusLife: string;
  facilities: string[];
  accreditation: string;
  ranking?: string; // e.g. NIRF rank if available
  verified: boolean;
  source: string;
  sourceUrl: string;
  lastUpdated: string; // ISO date
}

export interface Scholarship {
  id: string;
  name: string;
  provider: string;
  amount: string;
  eligibility: string;
  deadline: string;
  link: string;
  forAbroad: boolean;
  verified: boolean;
}

export interface Loan {
  id: string;
  name: string;
  bank: string;
  amount: string;
  interest: string;
  tenure: string;
  eligibility: string;
  link: string;
  verified: boolean;
}

export interface StudentProfile {
  destination: Destination | '';
  location: string;
  level: ProgrammeLevel | '';
  course: CourseCategory | '';
  budget: number | ''; // annual tuition budget (INR)
  budgetCurrency: string;
  totalBudget: number | '';
  hostelBudget: number | ''; // monthly accommodation budget
  needsScholarship: boolean;
  marks: number | '';
  marksUploaded: boolean;
  extractedMarks: number | '';
  marksVerified: boolean;
  // Accommodation (collected before scholarship recommendations)
  accommodation: AccommodationPreference | '';
  parentJourney: boolean;
  foodPreference: string;
  // Academic scorecard detail
  examName: string;
  highestQualification: string;
  examinationName: string;
  passingYear: string;
  entranceExam: string;
  entranceScore: number | '';
  // Email collection (final step)
  studentName: string;
  studentEmail: string;
  phone: string; // optional contact phone
  // Additional support & services selected after accommodation.
  // Values: 'scholarship' | 'loan' | 'sop' | 'ielts' | 'internship' | 'lor'
  services: string[];
}

export interface Recommendation {
  college: College;
  score: number; // 0–100 recommendation score (NOT admission probability)
  risk: RiskCategory;
  reasons: string[];
  gaps: string[]; // missing data caveats
}

export interface SavedCollege {
  college: College;
  savedAt: string;
}

export interface ComparisonRow {
  label: string;
  values: (string | number)[];
}


// ---------------------------------------------------------------------------
// Auth & platform types
// ---------------------------------------------------------------------------
export interface User {
  id: string;
  fullName: string;
  email: string;
  profileImage: string | null;
  isVerified: boolean;
  createdAt: string;
}

export interface JourneyProgress {
  currentStep: string;
  completedSteps: string;
  journeyStatus: string;
}

export interface ApplicationStatus {
  id: string;
  collegeId: string;
  collegeName: string;
  location: string;
  status: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicDocument {
  id: string;
  documentName: string;
  documentType: string;
  createdAt: string;
}

export interface DashboardStats {
  recommended: number;
  saved: number;
  shortlisted: number;
  scholarshipsTracked: number;
  applicationsInProgress: number;
}

export interface RecentActivity {
  type: 'viewed' | 'saved' | 'searched' | 'scholarship';
  collegeName?: string;
  description: string;
  at: string;
}
