export type DashboardNav = 'users' | 'history' | 'blogs' | 'scheduled-demos';

export interface DashboardUserRecord {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
  mode: 'free' | 'premium';
  avatar?: string | null;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
  isApproved: boolean;
}
