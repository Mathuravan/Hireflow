// Hand-written mirror of the backend DTOs. `npm run gen:types` generates lib/openapi.d.ts from the
// running API's OpenAPI JSON; migrate these to the generated types to eliminate drift (see docs/ARCHITECTURE.md).
export type Stage = 'SUBMITTED' | 'SCREENING' | 'INTERVIEW' | 'OFFER' | 'REJECTED';
export type JobStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
export type OrgRole = 'ADMIN' | 'RECRUITER';

export const STAGES: Stage[] = ['SUBMITTED', 'SCREENING', 'INTERVIEW', 'OFFER', 'REJECTED'];
/** Must match backend/src/applications/stage-machine.ts. The server remains the authority. */
export const NEXT_STAGES: Record<Stage, Stage[]> = {
  SUBMITTED: ['SCREENING', 'REJECTED'], SCREENING: ['INTERVIEW', 'REJECTED'],
  INTERVIEW: ['OFFER', 'REJECTED'], OFFER: ['REJECTED'], REJECTED: [],
};

export interface Page<T> { items: T[]; page: number; pageSize: number; total: number }
export interface User { id: string; email: string; name: string }
export interface Me extends User { memberships: { organizationId: string; role: OrgRole; organization: { id: string; name: string; slug: string } }[] }
export interface PublicJob { id: string; title: string; description: string; location: string; employmentType: EmploymentType; publishedAt: string | null; organization: { name: string; slug: string } }
export interface OrgJob { id: string; title: string; description: string; location: string; status: JobStatus; employmentType: EmploymentType }
export interface MyApplication { id: string; stage: Stage; createdAt: string; job: { id: string; title: string; location: string; organization: { name: string } }; history: { fromStage: Stage | null; toStage: Stage; createdAt: string }[] }
export interface OrgApplication { id: string; stage: Stage; version: number; createdAt: string; job: { id: string; title: string }; candidate: User }
export interface Metrics { activeJobs: number; totalApplications: number; applicationsByStage: Record<Stage, number> }
