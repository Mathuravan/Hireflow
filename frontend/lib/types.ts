// Hand-written mirror of the backend DTOs (see docs/ARCHITECTURE.md ADR-7 for moving to generated OpenAPI types).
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
export interface Membership { organizationId: string; role: OrgRole; organization: { id: string; name: string; slug: string } }
export interface Me extends User { isPlatformAdmin: boolean; memberships: Membership[] }
export interface PublicJob { id: string; title: string; description: string; location: string; employmentType: EmploymentType; publishedAt: string | null; organization: { name: string; slug: string } }
export interface OrgJob { id: string; title: string; description: string; location: string; status: JobStatus; employmentType: EmploymentType }
export interface HistoryEntry { fromStage: Stage | null; toStage: Stage; createdAt: string }
export interface MyApplication { id: string; stage: Stage; createdAt: string; job: { id: string; title: string; location: string; organization: { name: string } }; history: HistoryEntry[] }
export interface OrgApplication { id: string; stage: Stage; version: number; createdAt: string; job: { id: string; title: string }; candidate: User }
export interface Metrics { activeJobs: number; totalApplications: number; applicationsByStage: Record<Stage, number> }
export interface Profile { headline: string | null; phone: string | null; location: string | null; summary: string | null; skills: string[] }
export interface CandidateDetail {
  user: User & { profile: Profile | null };
  applications: { id: string; stage: Stage; job: { id: string; title: string }; history: HistoryEntry[] }[];
}
export interface Member { id: string; role: OrgRole; user: User }
export interface OrgDetail { id: string; name: string; slug: string }
export interface AuditEvent { id: string; action: string; entityType: string; entityId: string; createdAt: string; metadata: Record<string, unknown> | null }
export interface AdminOverview {
  organizations: number; users: number; recruiters: number; orgAdmins: number; candidates: number;
  recentActivity: { id: string; action: string; entityType: string; createdAt: string; organizationName: string | null }[];
}
export interface AdminOrg { id: string; name: string; slug: string; createdAt: string; _count: { memberships: number; jobs: number } }
export interface AdminUser {
  id: string; email: string; name: string; isPlatformAdmin: boolean; createdAt: string;
  memberships: { id?: string; role: OrgRole; organization: { id: string; name: string } }[];
  _count?: { applications: number };
}
