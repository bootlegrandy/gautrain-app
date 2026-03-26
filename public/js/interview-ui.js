/**
 * Interview UI Controller - Conversational Chat Interface
 * Handles rendering and user interactions using Alfred chat style
 */

let interviewController = null;
let currentAnswer = null;
let selectedOptions = [];

// Initialize interview when page loads or when navigating to interview page
function initInterviewIfNeeded() {
    const currentPage = window.location.hash.substring(1) || 'interview';
    if (currentPage === 'interview') {
        setTimeout(initializeInterview, 100);
    }
}

// Listen for page changes
window.addEventListener('hashchange', initInterviewIfNeeded);

// Initialize on load
document.addEventListener('DOMContentLoaded', initInterviewIfNeeded);

/**
 * Initialize interview controller and UI
 */
async function initializeInterview() {
    console.log('🎤 Initializing interview...');
    
    const transcript = document.getElementById('interview-transcript');
    const orb = document.getElementById('interview-orb');
    
    if (!transcript) {
        console.error('❌ Interview transcript element not found');
        return;
    }
    
    if (!orb) {
        console.error('❌ Interview orb element not found');
        return;
    }
    
    // Clear any existing content
    transcript.innerHTML = '';
    
    // Initialize controller
    interviewController = new InterviewController();
    console.log('✅ Interview controller created');
    
    // Check if interview already completed
    const isComplete = await interviewController.checkInterviewStatus();
    
    if (isComplete) {
        console.log('✅ Interview already completed');
        showCompletionMessage();
    } else {
        console.log('🎬 Starting new interview');
        // Show progress bar
        const progressBar = document.getElementById('interview-progress');
        if (progressBar) {
            progressBar.style.display = 'block';
        }
        
        // Start interview
        showQuestion();
        setupEventListeners();
    }
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
    const sendBtn = document.getElementById('interview-send-btn');
    const input = document.getElementById('interview-input');
    
    if (sendBtn) {
        sendBtn.addEventListener('click', handleTextInput);
    }
    
    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                handleTextInput();
            }
        });
    }
}

/**
 * Show current question in chat style
 */
function showQuestion() {
    const question = interviewController.getCurrentQuestion();
    if (!question) {
        console.error('❌ No question to show');
        return;
    }
    
    console.log('📝 Showing question:', question.id, question.question);
    
    // Update progress
    updateProgress();
    
    // Add Alfred's question to transcript
    addMessage('alfred', question.question);
    
    // Render answer options based on type
    if (question.type === 'confirmation') {
        renderConfirmationOptions();
        renderNavigationButtons();
    } else if (question.type === 'multiple-choice') {
        renderMultipleChoiceOptions(question.options);
        renderNavigationButtons();
    } else if (question.type === 'single-choice') {
        renderSingleChoiceOptions(question.options);
        renderNavigationButtons();
    } else if (question.type === 'free-text') {
        // Render a large textarea for free text (includes its own submit button)
        renderFreeTextArea(question.placeholder);
        // Don't render navigation buttons - textarea has its own submit button
    }
}

/**
 * Add message to transcript
 */
function addMessage(sender, text) {
    const transcript = document.getElementById('interview-transcript');
    if (!transcript) {
        console.error('❌ Transcript element not found');
        return;
    }
    
    console.log(`💬 Adding ${sender} message:`, text);
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `interview-message ${sender}`;
    messageDiv.textContent = sender === 'alfred' ? `Alfred: ${text}` : `You: ${text}`;
    
    transcript.appendChild(messageDiv);
    transcript.scrollTop = transcript.scrollHeight;
    
    console.log('✅ Message added to transcript');
}

/**
 * Render confirmation options (Yes/No)
 */
function renderConfirmationOptions() {
    const transcript = document.getElementById('interview-transcript');
    if (!transcript) return;
    
    const optionsDiv = document.createElement('div');
    optionsDiv.className = 'interview-options';
    
    const yesBtn = document.createElement('div');
    yesBtn.className = 'interview-option';
    yesBtn.textContent = "Yes, let's start!";
    yesBtn.onclick = () => handleOptionClick('yes');
    
    optionsDiv.appendChild(yesBtn);
    transcript.appendChild(optionsDiv);
    transcript.scrollTop = transcript.scrollHeight;
}

/**
 * Render multiple choice options
 */
function renderMultipleChoiceOptions(options) {
    const transcript = document.getElementById('interview-transcript');
    if (!transcript) return;
    
    selectedOptions = [];
    
    const optionsDiv = document.createElement('div');
    optionsDiv.className = 'interview-options';
    
    options.forEach(option => {
        const optionDiv = document.createElement('div');
        optionDiv.className = 'interview-option';
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = option;
        checkbox.id = 'opt-' + option.replace(/\s+/g, '-');
        checkbox.onchange = (e) => {
            if (e.target.checked) {
                selectedOptions.push(option);
                optionDiv.classList.add('selected');
            } else {
                selectedOptions = selectedOptions.filter(o => o !== option);
                optionDiv.classList.remove('selected');
            }
        };
        
        const label = document.createElement('label');
        label.htmlFor = checkbox.id;
        label.textContent = option;
        label.style.cursor = 'pointer';
        
        optionDiv.appendChild(checkbox);
        optionDiv.appendChild(label);
        optionsDiv.appendChild(optionDiv);
    });
    
    transcript.appendChild(optionsDiv);
    transcript.scrollTop = transcript.scrollHeight;
}

/**
 * Render single choice options
 */
function renderSingleChoiceOptions(options) {
    const transcript = document.getElementById('interview-transcript');
    if (!transcript) return;
    
    const optionsDiv = document.createElement('div');
    optionsDiv.className = 'interview-options';
    
    options.forEach(option => {
        const optionDiv = document.createElement('div');
        optionDiv.className = 'interview-option';
        optionDiv.textContent = option;
        optionDiv.onclick = () => handleOptionClick(option);
        
        optionsDiv.appendChild(optionDiv);
    });
    
    transcript.appendChild(optionsDiv);
    transcript.scrollTop = transcript.scrollHeight;
}

/**
 * Render free text area
 */
function renderFreeTextArea(placeholder) {
    const transcript = document.getElementById('interview-transcript');
    if (!transcript) return;
    
    const textareaContainer = document.createElement('div');
    textareaContainer.className = 'interview-textarea-container';
    
    const textarea = document.createElement('textarea');
    textarea.className = 'interview-textarea';
    textarea.placeholder = placeholder || 'Share your thoughts...';
    textarea.rows = 6;
    textarea.id = 'interview-free-text';
    
    // Add character counter
    const charCounter = document.createElement('div');
    charCounter.className = 'char-counter';
    charCounter.textContent = '0 characters';
    
    textarea.oninput = (e) => {
        const length = e.target.value.length;
        charCounter.textContent = `${length} character${length !== 1 ? 's' : ''}`;
        currentAnswer = e.target.value;
    };
    
    // Add submit button
    const submitBtn = document.createElement('button');
    submitBtn.className = 'interview-nav-btn primary';
    submitBtn.textContent = 'Submit →';
    submitBtn.onclick = () => {
        const value = textarea.value.trim();
        if (!value) {
            alert('Please share your thoughts before continuing');
            return;
        }
        handleTextSubmit(value);
    };
    
    textareaContainer.appendChild(textarea);
    textareaContainer.appendChild(charCounter);
    textareaContainer.appendChild(submitBtn);
    
    transcript.appendChild(textareaContainer);
    transcript.scrollTop = transcript.scrollHeight;
    
    // Focus the textarea
    setTimeout(() => textarea.focus(), 100);
}

// Note: Obsessions is now handled as free-text (renderFreeTextArea)
// The old renderObsessionsList and handleObsessionsSubmit functions have been removed

/**
 * Render navigation buttons
 */
function renderNavigationButtons() {
    const transcript = document.getElementById('interview-transcript');
    if (!transcript) return;
    
    const question = interviewController.getCurrentQuestion();
    
    const navDiv = document.createElement('div');
    navDiv.className = 'interview-nav-buttons';
    
    // Back button
    if (interviewController.canGoBack()) {
        const backBtn = document.createElement('button');
        backBtn.className = 'interview-nav-btn';
        backBtn.textContent = '← Back';
        backBtn.onclick = handleBack;
        navDiv.appendChild(backBtn);
    }
    
    // Skip button
    if (interviewController.canSkip()) {
        const skipBtn = document.createElement('button');
        skipBtn.className = 'interview-nav-btn';
        skipBtn.textContent = 'Skip';
        skipBtn.onclick = handleSkip;
        navDiv.appendChild(skipBtn);
    }
    
    // Continue button (for multiple choice)
    if (question.type === 'multiple-choice') {
        const continueBtn = document.createElement('button');
        continueBtn.className = 'interview-nav-btn primary';
        continueBtn.textContent = 'Continue →';
        continueBtn.onclick = handleContinue;
        navDiv.appendChild(continueBtn);
    }
    
    transcript.appendChild(navDiv);
    transcript.scrollTop = transcript.scrollHeight;
}

/**
 * Handle option click (for single choice and confirmation)
 */
function handleOptionClick(value) {
    currentAnswer = value;
    
    // Show user's selection
    addMessage('user', value);
    
    // Save and continue
    saveAndContinue(value);
}

/**
 * Handle text input (for free text)
 */
function handleTextInput() {
    const input = document.getElementById('interview-input');
    if (!input) return;
    
    const value = input.value.trim();
    if (!value) return;
    
    // Show user's answer
    addMessage('user', value);
    
    // Clear input
    input.value = '';
    
    // Save and continue
    saveAndContinue(value);
}

/**
 * Handle text submit from textarea (for free text question)
 */
function handleTextSubmit(value) {
    // Show user's answer (truncated if too long)
    const displayValue = value.length > 100 ? value.substring(0, 100) + '...' : value;
    addMessage('user', displayValue);
    
    // Save and continue
    saveAndContinue(value);
}

/**
 * Handle continue button (for multiple choice)
 */
function handleContinue() {
    if (selectedOptions.length === 0) {
        alert('Please select at least one option');
        return;
    }
    
    // Show user's selections
    addMessage('user', selectedOptions.join(', '));
    
    // Save and continue
    saveAndContinue(selectedOptions);
}

/**
 * Handle back button
 */
function handleBack() {
    // Clear transcript
    const transcript = document.getElementById('interview-transcript');
    if (transcript) {
        transcript.innerHTML = '';
    }
    
    // Go to previous question
    interviewController.goToPrevious();
    showQuestion();
}

/**
 * Handle skip button
 */
function handleSkip() {
    addMessage('user', '(skipped)');
    
    const question = interviewController.getCurrentQuestion();
    const emptyAnswer = question.type === 'multiple-choice' ? [] : null;
    
    saveAndContinue(emptyAnswer);
}

/**
 * Save response and continue to next question
 */
function saveAndContinue(answer) {
    // Save response
    interviewController.saveResponse(answer);
    
    // Go to next question
    const nextQuestion = interviewController.goToNext();
    
    if (nextQuestion === null) {
        // Interview complete
        completeInterview();
    } else {
        // Show next question
        showQuestion();
    }
}

/**
 * Update progress bar
 */
function updateProgress() {
    const progressFill = document.getElementById('progress-fill');
    const progressText = document.getElementById('progress-text');
    
    if (progressFill) {
        progressFill.style.width = interviewController.getProgress() + '%';
    }
    
    if (progressText) {
        progressText.textContent = interviewController.getProgressText();
    }
}

/**
 * Complete interview and show results
 */
async function completeInterview() {
    addMessage('alfred', 'Thank you for completing the interview! Let me build your taste profile...');
    
    // Complete interview
    const result = await interviewController.completeInterview();
    
    console.log('📝 Interview completion result:', result);
    
    if (result.success) {
        // Show profile summary
        setTimeout(() => {
            addMessage('alfred', `Your taste profile: ${result.profile.taste_signature}`);
            
            if (result.matches && result.matches.length > 0) {
                addMessage('alfred', `I found ${result.matches.length} users with similar taste!`);
                
                result.matches.slice(0, 3).forEach(match => {
                    addMessage('alfred', `• ${match.username} (${match.matchScore}% match) - ${match.sharedInterests.slice(0, 2).join(', ')}`);
                });
            } else {
                addMessage('alfred', "You're the first with this unique taste profile! More matches will appear as others join.");
            }
            
            addMessage('alfred', 'Ready to explore GOODTV? Click "Vibes" to discover rooms and content!');
            
            // Hide progress bar
            const progressBar = document.getElementById('interview-progress');
            if (progressBar) {
                progressBar.style.display = 'none';
            }
        }, 1000);
    } else {
        console.error('❌ Interview completion failed:', result);
        const errorMsg = result.error || 'Unknown error';
        const errorDetails = result.details ? ` (${result.details})` : '';
        addMessage('alfred', `There was an error completing your interview: ${errorMsg}${errorDetails}. Please check the console for details.`);
    }
}

/**
 * Show completion message for users who already completed
 */
function showCompletionMessage() {
    addMessage('alfred', "Welcome back! You've already completed the interview.");
    addMessage('alfred', 'Your taste profile is active and helping us connect you with great content and people.');
    addMessage('alfred', 'Feel free to explore the Vibes page to discover rooms and matches!');
    
    // Hide progress bar
    const progressBar = document.getElementById('interview-progress');
    if (progressBar) {
        progressBar.style.display = 'none';
    }
}
