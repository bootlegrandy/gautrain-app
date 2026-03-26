// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SUPABASE CLIENT INITIALIZATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Global user state (replaces Firebase userId)
let supabaseUser = null;
let userId = null;

// Initialize Supabase auth (non-blocking)
async function initializeSupabaseAuth() {
    try {
        // Validate configuration first
        if (!window.validateSupabaseConfig || !window.validateSupabaseConfig()) {
            console.error('❌ Supabase configuration invalid');
            // Fallback to local userId
            userId = 'anonymous-' + Math.random().toString(36).substr(2, 9);
            return;
        }

        // Check if user is already logged in
        const { data: { user } } = await window.supabase.auth.getUser();
        
        if (user) {
            supabaseUser = user;
            userId = user.id;
            console.log('✅ Supabase user authenticated:', userId);
        } else {
            // Anonymous sign in (replaces Firebase anonymous auth)
            const { data, error } = await window.supabase.auth.signInAnonymously();
            
            if (error) throw error;
            
            supabaseUser = data.user;
            userId = data.user.id;
            console.log('✅ Supabase anonymous user created:', userId);
        }

        // Create personal vibe room if doesn't exist
        await ensurePersonalVibeRoom();
        
    } catch (error) {
        console.error('❌ Supabase auth failed:', error);
        // Fallback to local userId (existing behavior)
        userId = 'anonymous-' + Math.random().toString(36).substr(2, 9);
    }
}

// Listen for auth state changes
if (window.supabase) {
    window.supabase.auth.onAuthStateChange((event, session) => {
        if (session?.user) {
            supabaseUser = session.user;
            userId = session.user.id;
            console.log('🔄 Supabase auth state changed:', event, userId);
        }
    });
}

// Ensure user has a personal vibe room
async function ensurePersonalVibeRoom() {
    if (!userId) return null;

    try {
        // Check if personal room exists
        const { data: existingRoom, error: fetchError } = await window.supabase
            .from('vibe_rooms')
            .select('*')
            .eq('owner_id', userId)
            .eq('room_type', 'personal')
            .single();

        if (existingRoom) {
            console.log('✅ Personal vibe room exists:', existingRoom.id);
            return existingRoom;
        }

        // Create personal room if doesn't exist
        const { data: newRoom, error: createError } = await window.supabase
            .from('vibe_rooms')
            .insert({
                owner_id: userId,
                room_type: 'personal',
                name: 'My Vibe',
                description: 'Your personal cinema space',
                tags: ['personal'],
                is_public: false,
                member_count: 1
            })
            .select()
            .single();

        if (createError) throw createError;

        // Add user to their own room
        await window.supabase
            .from('user_vibe_rooms')
            .insert({
                user_id: userId,
                vibe_room_id: newRoom.id,
                role: 'owner'
            });

        console.log('✅ Personal vibe room created:', newRoom.id);
        return newRoom;
        
    } catch (error) {
        console.error('❌ Failed to ensure personal vibe room:', error);
        return null;
    }
}

// Replace existing initializeFirebase function
async function initializeFirebase() {
    // Now handled by initializeSupabaseAuth() - keeping function for compatibility
    await initializeSupabaseAuth();
}

// Export functions for global access
window.initializeSupabaseAuth = initializeSupabaseAuth;
window.ensurePersonalVibeRoom = ensurePersonalVibeRoom;
window.initializeFirebase = initializeFirebase;

// Export user state getters
window.getSupabaseUser = () => supabaseUser;
window.getUserId = () => userId;
