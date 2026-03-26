// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GOODTV CONFIGURATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Supabase Configuration
// Replace these with your actual Supabase project credentials
window.SUPABASE_URL = 'https://mxthvkxzmuemjnennjct.supabase.co'; // e.g., 'https://xxxxx.supabase.co'
window.SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im14dGh2a3h6bXVlbWpuZW5uamN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA3NTQ1MzQsImV4cCI6MjA4NjMzMDUzNH0.TqUvIhTy4TGz0gM1krm03c9zErbkbeMNR-opdKDxtsU'; // Your project's anon/public key

// Validate Supabase configuration
function validateSupabaseConfig() {
    if (!window.SUPABASE_URL || window.SUPABASE_URL === 'https://mxthvkxzmuemjnennjct.supabase.co') {
        console.error('❌ Supabase URL not configured');
        return false;
    }
    if (!window.SUPABASE_ANON_KEY || window.SUPABASE_ANON_KEY === 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im14dGh2a3h6bXVlbWpuZW5uamN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA3NTQ1MzQsImV4cCI6MjA4NjMzMDUzNH0.TqUvIhTy4TGz0gM1krm03c9zErbkbeMNR-opdKDxtsU') {
        console.error('❌ Supabase Anon Key not configured');
        return false;
    }
    console.log('✅ Supabase configuration validated');
    return true;
}

// Export for use in other modules
window.validateSupabaseConfig = validateSupabaseConfig;
