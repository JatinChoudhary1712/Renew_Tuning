export type DashboardNav = 'users' | 'history' | 'blogs' | 'scheduled-demos';

export interface DashboardUserRecord {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
  mode: 'free' | 'premium';
  avatar?: string | null;
  quotaId?: string | null;
  quotaLimit?: number | null;
  quotaUsedCount?: number | null;
  quotaIsActive?: boolean | null;
  quotaNote?: string | null;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
  isApproved: boolean;
}
