# Alfred YouTube Curator - Testing Guide

## Why You Don't See Anything Yet

Alfred is **invisible by design** - it monitors your conversations in the background and only appears when it detects cultural signals. The app looks the same because Alfred hasn't been triggered yet.

## How to See Alfred in Action

### Step 1: Configure API Keys (Required)

Alfred needs two API keys to work. Without them, it stays silent.

1. **Get Anthropic API Key**:
   - Go to https://console.anthropic.com/
   - Sign up or log in
   - Create an API key
   - Copy it

2. **Get YouTube API Key**:
   - Go to https://console.cloud.google.com/
   - Create a new project (or use existing)
   - Enable "YouTube Data API v3"
   - Go to Credentials → Create Credentials → API Key
   - Copy it

3. **Add to .env file**:
   ```bash
   ANTHROPIC_API_KEY=your_anthropic_key_here
   YOUTUBE_API_KEY=your_youtube_key_here
   ```

4. **Restart the server**:
   ```bash
   npm start
   ```

5. **Check the console** - you should see:
   ```
   ✅ Alfred YouTube curator API keys configured
   ```

### Step 2: Open My Vibe and Start Chatting

1. Open http://localhost:3001
2. Log in with any username
3. Click "My Vibe" in the navigation
4. Click the "💬 Chat" button to open chat

### Step 3: Send Messages with Cultural References

Send at least 5 messages that mention:
- **Artists**: "Wes Anderson", "Hayao Miyazaki", "David Lynch"
- **Filmmakers**: "Criterion Collection", "A24 films", "MUBI"
- **Musicians**: "Boiler Room", "Pitchfork", "Resident Advisor"
- **Themes**: "cyberpunk aesthetic", "minimalism", "surrealism"

**Example conversation**:
```
Message 1: "I've been really into Wes Anderson films lately"
Message 2: "That symmetrical aesthetic is so satisfying"
Message 3: "Have you seen any A24 movies?"
Message 4: "I love how they do indie cinema"
Message 5: "The color palettes are always perfect"
```

### Step 4: Wait 90 Seconds

After your 5th message, Alfred's context engine checks every 90 seconds. Be patient!

### Step 5: Watch for Alfred's Recommendations

After 90 seconds, if cultural signals were detected, you'll see:

1. **Alfred's message** appears in chat with cyan styling
2. **Video cards** with thumbnails, titles, and channel names
3. **Play buttons** on each recommendation

It looks like this:
```
🎬 Alfred: I noticed you're into Wes Anderson's aesthetic! 
Here are some curated videos that match that vibe...

[Video Card 1: Thumbnail + Title + Channel + Play Button]
[Video Card 2: Thumbnail + Title + Channel + Play Button]
[Video Card 3: Thumbnail + Title + Channel + Play Button]
```

### Step 6: Click Play

Click the play button on any recommendation:
- Watch interface opens automatically
- YouTube video loads in the player
- Video plays with minimal YouTube branding

## Troubleshooting

### "Nothing happens after 90 seconds"

**Check browser console** (F12 → Console tab):

1. **Look for initialization**:
   ```
   🤖 Initializing Alfred YouTube curator...
   ✅ Alfred YouTube curator initialized
   ```

2. **Look for recommendation checks**:
   ```
   Checking for Alfred recommendations...
   ```

3. **Look for errors**:
   - "No auth token" → You're not logged in
   - "API error: 401" → API keys are invalid
   - "No cultural signals detected" → Try more specific references

### "Alfred says no recommendations"

This means:
- **Cooldown active**: Wait 5 minutes between recommendations
- **No cultural signals**: Your messages didn't mention art/film/music
- **No matching videos**: YouTube filters were too strict (try different topics)

### "API keys not working"

1. Check `.env` file has both keys
2. Restart server completely
3. Check console for "✅ Alfred YouTube curator API keys configured"
4. Try the keys in Postman/curl to verify they work

## Testing Without API Keys

If you don't have API keys yet, you can still verify the integration:

1. **Open browser console** (F12)
2. **Go to My Vibe chat**
3. **Look for**:
   ```
   🤖 Initializing Alfred YouTube curator...
   ✅ Alfred YouTube curator initialized
   ```

This confirms Alfred is loaded and ready. It just won't make recommendations without API keys.

## What Alfred Filters For

Alfred only recommends videos from these channels:
- Criterion Collection
- A24
- MUBI
- Nowness
- Pitchfork
- Boiler Room
- Resident Advisor
- The Fader
- Dazed
- i-D Magazine

And only these content types:
- Documentary
- Short film
- Video essay
- Live performance
- Art film
- Experimental
- Music video
- Director interview
- Concert film
- Animation

**Alfred blocks**: pranks, vlogs, gaming, unboxing, compilations, clickbait

## Expected Behavior Timeline

```
0:00 - Open My Vibe chat
0:10 - Send message 1
0:20 - Send message 2
0:30 - Send message 3
0:40 - Send message 4
0:50 - Send message 5 ← Context engine starts checking
1:30 - First check (no recommendation yet, cooldown = 0)
3:00 - Second check → Alfred analyzes conversation
3:05 - Recommendations appear in chat! 🎉
```

## Quick Test Script

Open browser console and paste this to simulate Alfred:

```javascript
// Check if Alfred is initialized
console.log('Alfred State:', window.alfredState || 'Not found');

// Check if classes are loaded
console.log('MessageBuffer:', typeof MessageBuffer);
console.log('ContextEngine:', typeof ContextEngine);
console.log('RecommendationRenderer:', typeof RecommendationRenderer);
console.log('EmbeddedPlayer:', typeof EmbeddedPlayer);
```

Expected output:
```
Alfred State: {messageBuffer: MessageBuffer, contextEngine: ContextEngine, ...}
MessageBuffer: function
ContextEngine: function
RecommendationRenderer: function
EmbeddedPlayer: function
```

## Summary

Alfred is **fully integrated** but **invisible until triggered**. The app looks the same because:

1. Alfred monitors in the background
2. Only appears when cultural signals are detected
3. Requires API keys to function
4. Has a 5-minute cooldown between recommendations

To see it work: **Add API keys → Chat about art/film/music → Wait 90 seconds**
