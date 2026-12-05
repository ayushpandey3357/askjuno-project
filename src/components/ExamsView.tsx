// ============================================================================
// ASK JUNO — Exam Details
// ============================================================================
// Shows the student's entrance exam information (exam name, score, passing
// year) plus a reference list of common entrance exams relevant to the chosen
// course/level.

import { useEffect, useState, useCallback } from 'react';
import {
  ClipboardCheck,
  Award,
  Calendar,
  BookOpen,
  Edit3,
} from 'lucide-react';
import { data } from '../lib/store';
import { type StudentProfileData } from '../lib/api';
import { Card, LoadingState, EmptyState, Button } from './ui';

interface ExamInfo {
  name: string;
  fields: { label: string; field: string };
}

const EXAM_REFERENCE: ExamInfo[] = [
  { name: 'JEE Main', fields: { label: 'Fields', field: 'Engineering (B.Tech)' } },
  { name: 'JEE Advanced', fields: { label: 'Fields', field: 'IITs (B.Tech)' } },
  { name: 'BITSAT', fields: { label: 'Fields', field: 'BITS Campuses' } },
  { name: 'NEET', fields: { label: 'Fields', field: 'Medical (MBBS/BDS)' } },
  { name: 'CUET', fields: { label: 'Fields', field: 'Central Universities' } },
  { name: 'CAT', fields: { label: 'Fields', field: 'Management (MBA)' } },
  { name: 'XAT', fields: { label: 'Fields', field: 'XLRI & others' } },
  { name: 'SAT / ACT', fields: { label: 'Fields', field: 'Undergraduate abroad' } },
  { name: 'GMAT', fields: { label: 'Fields', field: 'Business schools' } },
  { name: "GRE", fields: { label: "Fields", field: "Masters / PhD abroad" } },
  { name: 'CLAT', fields: { label: 'Fields', field: 'Law (LLB)' } },
];

export function ExamsView() {
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await data.journey.get();
      setProfile(res.profile as StudentProfileData | null);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading exam details…" />;

  const _p = profile as unknown as Record<string, string | number>;
  const examName = (_p.examName as string) || (_p.entranceExam as string) || '';
  const examScore = _p.entranceScore || _p.marks || '';
  const passingYear = (_p.passingYear as string) || '';
  const qualification = (_p.highestQualification as string) || (_p.examinationName as string) || '';

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-neutral-800">Exam Details</h1>
        <p className="text-sm text-neutral-500">
          Your entrance exam information and a reference of common exams.
        </p>
      </div>

      {/* Your exam info */}
      {examName || examScore || passingYear ? (
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <ClipboardCheck className="size-5 text-indigo-600" />
            <h2 className="text-sm font-semibold text-neutral-800">Your exam profile</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <DetailRow icon={<Award className="size-4" />} label="Exam / Board" value={examName || 'Not set'} />
            <DetailRow icon={<Award className="size-4" />} label="Score / Rank" value={examScore ? `${examScore}%` : 'Not set'} />
            <DetailRow icon={<Calendar className="size-4" />} label="Passing Year" value={passingYear || 'Not set'} />
            <DetailRow icon={<BookOpen className="size-4" />} label="Qualification" value={qualification || 'Not set'} />
          </div>
          <div className="mt-4">
            <Button variant="secondary" className="gap-1.5">
              <Edit3 className="size-3.5" /> Edit in profile
            </Button>
          </div>
        </Card>
      ) : (
        <EmptyState
          icon={<ClipboardCheck className="size-8" />}
          title="No exam details yet"
          description="Add your entrance exam and scorecard details in your profile or during the Juno conversation."
        />
      )}

      {/* Reference of common exams */}
      <Card>
        <h2 className="mb-3 text-sm font-semibold text-neutral-700">Common entrance exams</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {EXAM_REFERENCE.map((e) => (
            <div
              key={e.name}
              className="flex items-center justify-between rounded-lg border border-neutral-100 px-4 py-2.5"
            >
              <div>
                <div className="text-sm font-medium text-neutral-800">{e.name}</div>
                <div className="text-xs text-neutral-400">{e.fields.field}</div>
              </div>
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] text-indigo-600">
                {e.fields.label}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-neutral-400">{icon}</div>
      <div>
        <div className="text-xs text-neutral-400">{label}</div>
        <div className="text-sm font-medium text-neutral-800">{value}</div>
      </div>
    </div>
  );
}
