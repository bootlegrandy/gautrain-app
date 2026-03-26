# Interview Page Debugging Guide

## Problem
You can't see anything on the interview page.

## Steps to Debug

### 1. Open Browser Console
- Press F12 or right-click → Inspect
- Go to Console tab
- Look for these messages:

```
✅ Expected messages:
🎤 Initializing interview...
✅ Interview controller created
🎬 Starting new interview
📝 Showing question: 1 Welcome! I'm Alfred...
💬 Adding alfred message: Welcome! I'm Alfred...
✅ Message added to transcript
```

```
❌ Error messages to look for:
❌ Interview transcript element not found
❌ Interview orb element not found
❌ No question to show
❌ Transcript element not found
```

### 2. Check if Page is Active
In console, type:
```javascript
document.getElementById('interview-page').classList.contains('active')
```
Should return `true`

### 3. Check if Elements Exist
```javascript
console.log('Transcript:', document.getElementById('interview-transcript'));
console.log('Orb:', document.getElementById('interview-orb'));
console.log('Input:', document.getElementById('interview-input'));
```
All should show HTML elements, not `null`

### 4. Manually Trigger Interview
If nothing appears, try running in console:
```javascript
// Force initialize
if (typeof initializeInterview === 'function') {
    initializeInterview();
} else {
    console.error('initializeInterview function not found');
}
```

### 5. Check if Scripts Loaded
```javascript
console.log('Questions loaded:', typeof INTERVIEW_QUESTIONS);
console.log('Controller loaded:', typeof InterviewController);
console.log('UI loaded:', typeof initializeInterview);
```
All should return `'object'` or `'function'`, not `'undefined'`

### 6. Check Network Tab
- Go to Network tab in DevTools
- Reload page
- Look for these files (should all be 200 OK):
  - `/js/interview-questions.js`
  - `/js/interview-controller.js`
  - `/js/interview-ui.js`

### 7. Check Page Structure
```javascript
// Should show the interview page HTML
console.log(document.getElementById('interview-page').innerHTML.substring(0, 500));
```

## Common Issues & Fixes

### Issue 1: Scripts Not Loading
**Symptom:** `InterviewController is not defined`
**Fix:** Check that scripts are in correct order in HTML:
1. interview-questions.js
2. interview-controller.js  
3. interview-ui.js

### Issue 2: Page Not Active
**Symptom:** Page exists but not visible
**Fix:** Navigate to interview page:
```javascript
showPage('interview');
```

### Issue 3: Elements Not Found
**Symptom:** `❌ Interview transcript element not found`
**Fix:** Check HTML has correct IDs:
- `interview-transcript` (not just `transcript`)
- `interview-orb` (not just `orb`)
- `interview-input` (not just `text-input`)

### Issue 4: Authentication Required
**Symptom:** API calls fail with 401
**Fix:** Login first:
```javascript
// Check if logged in
console.log('Token:', localStorage.getItem('token'));
console.log('User:', localStorage.getItem('user'));
```

## Quick Fix Commands

### Force Show Interview Page
```javascript
document.querySelectorAll('.page-container').forEach(p => p.classList.remove('active'));
document.getElementById('interview-page').classList.add('active');
```

### Manually Start Interview
```javascript
// Create controller
const controller = new InterviewController();

// Get first question
const q = controller.getCurrentQuestion();
console.log('First question:', q);

// Add to page
const transcript = document.getElementById('interview-transcript');
transcript.innerHTML = `<div class="interview-message alfred">Alfred: ${q.question}</div>`;
```

### Check What's Visible
```javascript
// List all visible elements
Array.from(document.querySelectorAll('*')).filter(el => {
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
}).map(el => el.id || el.className).filter(Boolean);
```

## What to Report

If still not working, please share:

1. **Console output** - Copy all messages
2. **Network errors** - Any failed requests
3. **Element check results** - From step 3 above
4. **Current page** - What page are you on?
5. **Browser** - Chrome, Firefox, Safari, etc.

## Expected Behavior

When working correctly, you should see:

1. **GOODTV** header at top
2. **Progress bar** showing "Question 1 of 9"
3. **Alfred's orb** (cyan glowing circle)
4. **Welcome message** from Alfred in transcript
5. **"Yes, let's start!" button** below message
6. **Text input** at bottom (disabled until free-text question)

The page should look like a chat interface with Alfred asking questions.
