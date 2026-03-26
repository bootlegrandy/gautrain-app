// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SUPABASE REALTIME SUBSCRIPTION MANAGER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// IMPORTANT: This replaces Socket.IO for vibe room DATA updates only
// Socket.IO is still used for chat messages (vibe-message, holographic-message)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let vibeRoomsSubscription = null;

// Setup Supabase Realtime updates
function setupSupabaseRealtimeUpdates() {
    // Unsubscribe from existing subscription if any
    if (vibeRoomsSubscription) {
        window.supabase.removeChannel(vibeRoomsSubscription);
    }

    // Subscribe to vibe_rooms table changes
    vibeRoomsSubscription = window.supabase
        .channel('vibe-rooms-changes')
        .on('postgres_changes', 
            {
                event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
                schema: 'public',
                table: 'vibe_rooms'
            },
            (payload) => {
                console.log('🔄 Vibe room updated:', payload);
                
                if (payload.eventType === 'UPDATE') {
                    updateVibeRoomCardUI(payload.new);
                } else if (payload.eventType === 'INSERT') {
                    // New room created - reload discovery if on that tab
                    const discoverSection = document.getElementById('discover-section');
                    if (discoverSection && discoverSection.classList.contains('active')) {
                        if (window.loadAndRenderDiscoveryRooms) {
                            window.loadAndRenderDiscoveryRooms();
                        }
                    }
                } else if (payload.eventType === 'DELETE') {
                    // Room deleted - remove card from UI
                    const card = document.querySelector(`[data-room-id="${payload.old.id}"]`);
                    if (card) {
                        card.remove();
                    }
                }
            }
        )
        .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                console.log('✅ Realtime subscribed to vibe rooms');
            } else if (status === 'CHANNEL_ERROR') {
                console.error('❌ Realtime subscription error');
            } else if (status === 'TIMED_OUT') {
                console.warn('⚠️ Realtime subscription timed out');
            }
        });
}

// Update vibe room card UI with new data
function updateVibeRoomCardUI(roomData) {
    const card = document.querySelector(`[data-room-id="${roomData.id}"]`);
    if (!card) return;

    // Update active count
    const activeCountEl = card.querySelector('.active-count');
    if (activeCountEl) {
        activeCountEl.textContent = `• ${roomData.active_count || 0} ACTIVE`;
    }

    // Update member count
    const memberCountEl = card.querySelector('.member-count');
    if (memberCountEl) {
        memberCountEl.textContent = `${roomData.member_count || 0} MEMBERS`;
    }

    // Update currently watching
    const contentTitleEl = card.querySelector('.currently-watching .content-title');
    if (contentTitleEl) {
        if (roomData.current_video_title) {
            contentTitleEl.textContent = `${roomData.current_video_title} (${roomData.current_video_year || ''})`;
        } else {
            contentTitleEl.textContent = 'Nothing playing';
        }
    }
}

// Unsubscribe from realtime updates (cleanup)
function unsubscribeFromVibeRooms() {
    if (vibeRoomsSubscription) {
        window.supabase.removeChannel(vibeRoomsSubscription);
        vibeRoomsSubscription = null;
        console.log('🔌 Unsubscribed from vibe rooms realtime');
    }
}

// Export functions for global access
window.setupSupabaseRealtimeUpdates = setupSupabaseRealtimeUpdates;
window.updateVibeRoomCardUI = updateVibeRoomCardUI;
window.unsubscribeFromVibeRooms = unsubscribeFromVibeRooms;
