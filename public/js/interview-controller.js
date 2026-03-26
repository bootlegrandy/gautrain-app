/**
 * Interview Controller
 * Manages interview state, navigation, and API interactions
 */

class InterviewController {
    constructor() {
        this.currentQuestionId = 1;
        this.responses = {};
        this.isComplete = false;
        this.token = localStorage.getItem('authToken'); // Changed from 'token' to 'authToken'
        
        // Check if interview already completed
        this.checkInterviewStatus();
    }

    /**
     * Check if user has already completed interview
     */
    async checkInterviewStatus() {
        if (!this.token) {
            return false;
        }

        try {
            const userId = localStorage.getItem('userId'); // Get userId from localStorage
            if (!userId) return false;

            const response = await fetch(`/api/profile/${userId}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                if (data.success && data.profile && data.profile.interview_completed) {
                    this.isComplete = true;
                    return true;
                }
            }
        } catch (error) {
            console.error('Error checking interview status:', error);
        }

        return false;
    }

    /**
     * Get current question
     */
    getCurrentQuestion() {
        return getQuestion(this.currentQuestionId);
    }

    /**
     * Save response for current question
     */
    saveResponse(answer) {
        const question = this.getCurrentQuestion();
        
        if (question.field) {
            this.responses[question.field] = answer;
        }

        // Also save to backend incrementally
        this.saveResponseToBackend(question, answer);
    }

    /**
     * Save response to backend API
     */
    async saveResponseToBackend(question, answer) {
        if (!this.token) {
            console.warn('No auth token, skipping backend save');
            return;
        }

        try {
            const response = await fetch('/api/interview/response', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify({
                    questionId: question.id,
                    question: question.question,
                    answer: answer
                })
            });

            if (!response.ok) {
                console.error('Failed to save response to backend');
            }
        } catch (error) {
            console.error('Error saving response:', error);
        }
    }

    /**
     * Go to next question
     */
    goToNext() {
        const nextId = getNextQuestionId(this.currentQuestionId);
        
        if (nextId === null) {
            // Interview complete
            this.completeInterview();
            return null;
        }
        
        this.currentQuestionId = nextId;
        return this.getCurrentQuestion();
    }

    /**
     * Go to previous question
     */
    goToPrevious() {
        const prevId = getPreviousQuestionId(this.currentQuestionId);
        
        if (prevId === null) {
            return null; // Already at start
        }
        
        this.currentQuestionId = prevId;
        return this.getCurrentQuestion();
    }

    /**
     * Skip current question
     */
    skipQuestion() {
        const question = this.getCurrentQuestion();
        
        if (!question.skipAllowed) {
            return false;
        }
        
        // Save empty response
        if (question.field) {
            this.responses[question.field] = question.type === 'multiple-choice' ? [] : null;
        }
        
        return this.goToNext();
    }

    /**
     * Get progress percentage
     */
    getProgress() {
        return Math.round((this.currentQuestionId / TOTAL_QUESTIONS) * 100);
    }

    /**
     * Get progress text
     */
    getProgressText() {
        return `Question ${this.currentQuestionId} of ${TOTAL_QUESTIONS}`;
    }

    /**
     * Check if can go back
     */
    canGoBack() {
        return this.currentQuestionId > 1;
    }

    /**
     * Check if can skip
     */
    canSkip() {
        const question = this.getCurrentQuestion();
        return question && question.skipAllowed;
    }

    /**
     * Complete interview and build profile
     */
    async completeInterview() {
        if (!this.token) {
            console.error('❌ No auth token, cannot complete interview');
            return { success: false, error: 'Not authenticated' };
        }

        try {
            console.log('📤 Sending interview completion request...');
            console.log('📝 Responses:', this.responses);
            
            const response = await fetch('/api/interview/complete', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify({
                    responses: this.responses
                })
            });

            console.log('📥 Response status:', response.status, response.statusText);
            
            const data = await response.json();
            console.log('📥 Response data:', data);
            
            if (data.success) {
                this.isComplete = true;
                localStorage.setItem('interviewComplete', 'true');
                console.log('✅ Interview completed successfully');
            } else {
                console.error('❌ Interview completion failed:', data);
            }
            
            return data;
        } catch (error) {
            console.error('❌ Error completing interview:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get user matches
     */
    async getMatches(limit = 10) {
        if (!this.token) {
            return { success: false, error: 'Not authenticated' };
        }

        try {
            const userId = localStorage.getItem('userId'); // Get userId from localStorage
            if (!userId) {
                return { success: false, error: 'User not found' };
            }

            const response = await fetch(`/api/matches/${userId}?limit=${limit}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            return await response.json();
        } catch (error) {
            console.error('Error getting matches:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Reset interview (for retaking)
     */
    reset() {
        this.currentQuestionId = 1;
        this.responses = {};
        this.isComplete = false;
        localStorage.removeItem('interviewComplete');
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = InterviewController;
}
