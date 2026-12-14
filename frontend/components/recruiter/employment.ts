export type { EmploymentType, OrgJob } from '@/lib/types';
export const EMPLOYMENT: { value: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP'; label: string }[] = [
  { value: 'FULL_TIME', label: 'Full time' }, { value: 'PART_TIME', label: 'Part time' },
  { value: 'CONTRACT', label: 'Contract' }, { value: 'INTERNSHIP', label: 'Internship' },
];
