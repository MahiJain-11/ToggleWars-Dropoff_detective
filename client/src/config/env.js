export const clientEnv = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, ''),
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  flagsmithClientKey: import.meta.env.VITE_FLAGSMITH_CLIENT_KEY || '',
  flagsmithApiUrl: import.meta.env.VITE_FLAGSMITH_API_URL || 'https://edge.api.flagsmith.com/api/v1/',
  get hasSupabaseAuth() {
    return Boolean(
      this.supabaseUrl &&
      this.supabaseAnonKey &&
      !this.supabaseUrl.includes('your-project-ref') &&
      !this.supabaseAnonKey.includes('your-supabase')
    );
  },
  get hasFlagsmithClient() {
    return Boolean(
      this.flagsmithClientKey &&
      !this.flagsmithClientKey.includes('your-flagsmith')
    );
  }
};
