
export enum UserRole {
  ADMIN = 'ADMIN',
  MENTOR = 'MENTOR',
  STUDENT = 'STUDENT'
}

export enum SubmissionStatus {
  NOT_SUBMITTED = 'NOT_SUBMITTED',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  REVISION = 'REVISION',
  REJECTED = 'REJECTED'
}

export interface User {
  id: string;
  name: string;
  phone: string;
  password?: string;
  role: UserRole;
  group_id?: string;
  mentor_id?: string;
  status: 'active' | 'blocked';
  is_deleted?: boolean;
  created_at?: string;
}

export interface MentorStats extends User {
  student_count: number;
  homework_count: number;
  avg_turnaround_time: string; // e.g. "2.4 hours"
  review_count: number;
}

export interface Group {
  id: string;
  name: string;
  mentor_id: string;
  stream: string;
  start_date: string;
  is_active: boolean;
  created_at?: string;
}

export interface HomeworkTask {
  id: string;
  day_number: number;
  title: string;
  instruction: string;
  group_id: string;
  deadline?: string;
  created_at?: string;
  version?: number;
}

export interface Submission {
  id: string;
  user_id: string;
  task_id: string;
  content_text: string;
  image_urls: string[];
  status: SubmissionStatus;
  mentor_feedback?: string;
  score?: number;
  updated_at?: string;
  is_deleted?: boolean;
}

export interface AuditLog {
  id: string;
  actor_id: string;
  action: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
