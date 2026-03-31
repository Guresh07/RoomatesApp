export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'MEMBER' | 'GROUP_ADMIN' | 'CENTRAL_ADMIN';
  profile_image?: string;
  email_verified: boolean;
  created_at: string;
  last_active_at: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  admin_id: string;
  monthly_budget: number;
  current_balance: number;
  currency: string;
  start_date: string;
  end_date?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  members?: User[];
  member_count?: number;
}

export interface Expense {
  id: string;
  group_id: string;
  user_id: string;
  amount: number;
  description: string;
  category: ExpenseCategory;
  date: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  receipt_image?: string;
  submitted_at: string;
  reviewed_at?: string;
  reviewed_by?: string;
  rejection_reason?: string;
  user_name?: string;
  user_email?: string;
}

export type ExpenseCategory =
  | 'GROCERIES'
  | 'UTILITIES'
  | 'RENT'
  | 'INTERNET'
  | 'CLEANING'
  | 'MAINTENANCE'
  | 'ENTERTAINMENT'
  | 'OTHER';

export interface Notification {
  id: string;
  user_id: string;
  group_id?: string;
  type: string;
  title: string;
  message: string;
  data?: any;
  is_read: boolean;
  created_at: string;
}

export interface DashboardStats {
  total_groups: number;
  total_expenses: number;
  pending_approvals: number;
  active_groups: number;
}

export interface GroupStats {
  total_spent: number;
  remaining_budget: number;
  total_expenses: number;
  pending_expenses: number;
  approved_expenses: number;
  category_breakdown: Record<string, number>;
  member_spending: Array<{
    user_id: string;
    user_name: string;
    amount: number;
  }>;
  daily_spending: Array<{
    date: string;
    amount: number;
  }>;
}

export type WorkType = 'UTENSILS_CLEANING' | 'FLOOR_CLEANING' | 'CUSTOM';

export interface Work {
  id: string;
  name: string;
  work_type: WorkType;
  description?: string;
  group_id: string;
  created_by: string;
  is_active: boolean;
  created_at: string;
}

export interface WorkAssignment {
  id: string;
  work_id: string;
  user_id: string;
  group_id: string;
  assigned_date: string;
  status: 'PENDING' | 'COMPLETED' | 'SKIPPED';
  completed_at?: string;
  created_at: string;
  work_name?: string;
  work_type?: string;
  user_name?: string;
}
