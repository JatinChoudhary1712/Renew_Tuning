export type ChatTransportMode = 'mock' | 'http-stream';

// Central API config keeps placeholder endpoints in one place so backend wiring
// later is just a matter of updating URLs and, when ready, switching transport.
export const API_CONFIG = {
  baseUrl: 'https://p01--renew-backend--hycyh8czjzm8.code.run',
  //'http://localhost:5555',
  transport: {
    chat: 'http-stream' as ChatTransportMode
  },
  endpoints: {
    auth: {
      signIn: '/api/v1/auth/login',
      me: '/api/v1/auth/me',
      register: '/api/v1/auth/sign-up',
      updateUser: '/api/v1/auth/update-user',
      verifyUser: '/api/v1/auth/verify-user',
      verifyEmail: '/api/v1/auth/verify-email',
      forgotPassword: '/api/v1/auth/forgot-password',
      resetPassword: '/api/v1/auth/reset-password',
      google: '/auth/google'
    },
    quota: {
      create: '/api/v1/quota',
      update: '/api/v1/quota',
      detail: '/api/v1/quota',
      reset: '/api/v1/quota/reset',
      me: '/api/v1/quota/me',
      list: '/api/v1/quota/list'
    },
    chat: {
      list: '/api/v1/aiConversation/allConversations',
      detail: '/api/v1/aiConversation',
      count: '/api/v1/aiConversation/count',
      create: '/api/v1/aiConversation',
      update: '/api/v1/aiConversation',
      delete: '/api/v1/aiConversation',
      upload: '/api/v1/aiConversation/upload',
      stream: '/api/v1/ai/start-streaming'
    },
    users: {
      list: '/api/v1/admin/allusers',
      chats: '/api/v1/admin/chats',
      export: '/api/v1/admin/export',
      delete: '/api/v1/admin'
    }
  }
} as const;
