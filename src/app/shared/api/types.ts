export interface ApiUser {
  _id?: string;
  id?: string;
  email: string;
  fullName?: string;
  name?: string;
  avatar?: {
    url?: string | null;
  } | string | null;
  role: 'Admin' | 'User' | 'admin' | 'user';
  mode?: 'Free' | 'Premium' | 'free' | 'premium';
  isVerified?: boolean;
  verifiedAt?: string | null;
  isApproved?: boolean;
  monthlyLimit?: number;
  usedThisMonth?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiQuota {
  _id: string;
  userId: string;
  limit: number;
  usedCount: number;
  isActive: boolean;
  note?: string | null;
  createdAt?: string;
  updatedAt?: string;
  lastReset?: string;
  __v?: number;
  user?: ApiUser;
}

export interface AdminUsersPage {
  users: ApiUser[];
  total: number;
  totalPages: number;
  page: number;
  limit: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  prevPage: number | null;
}

export type AdminUsersListResponse = ApiResponse<{
  result: AdminUsersPage;
}>;

export type AdminUsersExportResponse = ApiResponse<{
  result: ApiUser[];
}>;

export interface DeleteAdminUserRequest {
  userId: string;
}

export type DeleteAdminUserResponse = ApiResponse<{
  userId: string;
}>;

export interface VerifyUserRequest {
  userId: string;
}

export type VerifyUserResponse = ApiResponse<Record<string, unknown>>;

export interface UpdateUserRequest {
  fullName?: string;
  avatar?: {
    url: string;
  };
  role?: 'Admin' | 'User';
  mode?: 'Free' | 'Premium';
}

export type UpdateUserResponse = ApiResponse<{
  user: ApiUser;
}>;

export interface CreateQuotaRequest {
  userId: string;
  limit: number;
  note?: string;
}

export interface UpdateQuotaRequest {
  userId: string;
  limit: number;
  note?: string;
}

export interface ResetQuotaRequest {
  userId: string;
}

export type QuotaDetailResponse = ApiResponse<
  | {
      quota: ApiQuota | null;
    }
  | ApiQuota
  | null
>;

export type CreateQuotaResponse = ApiResponse<{
  quota: ApiQuota;
}>;

export type UpdateQuotaResponse = ApiResponse<{
  quota: ApiQuota;
}>;

export type ResetQuotaResponse = ApiResponse<{
  quota: ApiQuota;
}>;

export type QuotaListResponse = ApiResponse<{
  data: ApiQuota[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}>;

export interface ApiConversation {
  _id: string;
  userId?: string;
  name: string;
  createdAt: string;
  updatedAt?: string;
  messageCount?: number;
}

export interface ApiConversationOwner {
  _id: string;
  fullName: string;
  email: string;
}

export interface ApiConversationDetail {
  _id: string;
  userId: string | ApiConversationOwner;
  name: string;
  webSearch?: boolean;
  isDeleted?: boolean;
  messageCount?: number;
  chats: ApiMessage[];
  createdAt: string;
  updatedAt?: string;
  __v?: number;
}

export interface ApiMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'step_update' | 'tool' | 'chart' | 'table';
  content: unknown;
  createdAt: string;
  name?: string;
  runId?: string;
  description?: string;
  goal?: string;
  reasoning?: string;
  tools?: Array<{
    name?: string;
    content: string;
    run_id?: string;
  }>;
  echarts?: Record<string, unknown> | Record<string, unknown>[];
  table_data?: unknown;
}

export interface SignInRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  fullName: string;
  password: string;
}

export interface VerifyEmailRequest {
  token: string;
  password: string;
  confirmPassword: string;
}

export interface ApiResponse<T> {
  statusCode: number;
  data: T;
  message: string;
  success: boolean;
}

export interface SignInData {
  user: ApiUser;
  token: string;
}

export type SignInResponse = ApiResponse<SignInData>;
export type MeResponse = ApiResponse<SignInData>;
export type RegisterResponse = ApiResponse<Record<string, unknown>>;
export type VerifyEmailResponse = ApiResponse<SignInData>;

export interface CreateConversationRequest {
  name: string;
}

export type CreateConversationResponse = ApiResponse<ApiConversationDetail>;

export interface WorkflowReference {
  workflowId: string;
  name: string;
  value: string;
}

export interface ConversationChatEntry {
  role: 'user' | 'assistant' | 'chart' | 'table';
  content: unknown;
  files: unknown[];
  createdAt: string;
  id: string;
  workflow?: WorkflowReference;
  description?: string;
  reasoning?: string;
  tools?: Array<{
    name?: string;
    content: string;
    run_id?: string;
  }>;
  echarts?: Record<string, unknown> | Record<string, unknown>[];
  table_data?: unknown;
}

export interface UpdateConversationRequest {
  aiConversationId?: string;
  name?: string;
  chats: ConversationChatEntry[];
  workflow_name: string;
}

export interface DeleteConversationRequest {
  aiConversationId: string;
}

export interface ConversationListData {
  chats: {
    aiConversations: ApiConversation[];
    total: Record<string, unknown>;
  };
}

export type ConversationListResponse = ApiResponse<ConversationListData>;

export interface ConversationDetailRequest {
  aiConversationId: string;
}

export interface ConversationDetailResponse {
  statusCode: number;
  data: ApiConversationDetail;
  message: string;
  success: boolean;
}

export interface MessageCountResponse {
  count: number;
}

export interface UploadMediaResponse {
  url?: string;
  fileId?: string;
  fileName?: string;
}

export interface StreamMessageRequest {
  message?: string;
  conversationId?: string;
  chat?: ConversationChatEntry[];
  workflow_name?: string;
  messages: Array<{
    role: 'user' | 'assistant' | 'system' | 'step_update' | 'tool' | 'chart' | 'table';
    content: string;
  }>;
}

export interface StreamChunk {
  type: 'chunk' | 'done' | 'error';
  content?: string;
  error?: string;
}

export interface StreamEventPayload {
  role?: 'user' | 'assistant' | 'system' | 'step_update' | 'tool' | 'chart' | 'table';
  content?: unknown;
  name?: string;
  run_id?: string;
  runId?: string;
  step_id?: string;
  stepId?: string;
  description?: string;
  goal?: string;
  status?: 'started' | 'completed' | 'failed';
  echarts?: Record<string, unknown> | Record<string, unknown>[];
  table_data?: unknown;
}

export interface StreamCallbacks {
  onChunk?: (chunk: string) => void;
  onEvent?: (event: StreamEventPayload) => void;
  onDone?: (fullText: string) => void;
  onError?: (error: Error) => void;
}

export interface StreamHandle {
  abort: () => void;
  completed: Promise<string>;
}
