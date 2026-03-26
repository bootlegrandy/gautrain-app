/**
 * Interview Questions Configuration
 * Structured onboarding questions for psychographic profiling
 */

const INTERVIEW_QUESTIONS = [
    {
        id: 1,
        category: 'welcome',
        question: "Welcome! I'm Alfred, your guide to GOODTV. I'd love to learn about your taste so I can connect you with amazing content and like-minded people. Ready to start?",
        type: 'confirmation',
        field: null,
        options: null,
        skipAllowed: false
    },
    {
        id: 2,
        category: 'content',
        question: "What kind of content draws you in?",
        type: 'multiple-choice',
        field: 'contentTypes',
        options: [
            'Films',
            'Documentaries',
            'Experimental',
            'Music Videos',
            'All of the above'
        ],
        skipAllowed: true
    },
    {
        id: 3,
        category: 'content',
        question: "What genres speak to you? Think about what you're naturally drawn to.",
        type: 'multiple-choice',
        field: 'genres',
        options: [
            'Drama',
            'Thriller',
            'Art-house',
            'Documentary',
            'Experimental',
            'Comedy',
            'Horror'
        ],
        skipAllowed: true
    },
    {
        id: 4,
        category: 'content',
        question: "What vibe are you usually looking for when you watch something?",
        type: 'multiple-choice',
        field: 'moods',
        options: [
            'Contemplative',
            'Energetic',
            'Melancholic',
            'Surreal',
            'Uplifting',
            'Dark'
        ],
        skipAllowed: true
    },
    {
        id: 5,
        category: 'discovery',
        question: "How do you like to discover new content?",
        type: 'single-choice',
        field: 'discoveryStyle',
        options: [
            'Curated recommendations',
            'Exploring on my own',
            'Through friends and community'
        ],
        skipAllowed: true
    },
    {
        id: 6,
        category: 'habits',
        question: "Do you prefer watching alone to focus, or with others to share the experience?",
        type: 'single-choice',
        field: 'viewingPreference',
        options: [
            'Alone',
            'With others',
            'Both depending on mood'
        ],
        skipAllowed: true
    },
    {
        id: 7,
        category: 'aesthetic',
        question: "What visual aesthetics appeal to you?",
        type: 'multiple-choice',
        field: 'visualStyle',
        options: [
            'Minimalist',
            'Maximalist',
            'Naturalistic',
            'Stylized',
            'Gritty',
            'Dreamlike'
        ],
        skipAllowed: true
    },
    {
        id: 8,
        category: 'culture',
        question: "What cultural topics interest you? What do you want to explore more?",
        type: 'multiple-choice',
        field: 'culturalInterests',
        options: [
            'Music scenes',
            'Art movements',
            'Fashion',
            'Subcultures',
            'Social movements',
            'Underground culture'
        ],
        skipAllowed: true
    },
    {
        id: 9,
        category: 'inspiration',
        question: "Tell me about a film, artist, or cultural moment that changed how you see the world. What made it special?",
        type: 'free-text',
        field: 'inspiration',
        options: null,
        skipAllowed: true,
        placeholder: "Share your thoughts..."
    },
    {
        id: 10,
        category: 'taste-evolution',
        question: "What changed your taste? Tell me about a moment or experience that shifted how you see art, film, or culture.",
        type: 'free-text',
        field: 'tasteChange',
        options: null,
        skipAllowed: true,
        placeholder: "Example: 'Seeing an Yves Tumor show. Realized genre is fake and you can just follow feeling.'"
    },
    {
        id: 11,
        category: 'discovery-process',
        question: "How do you discover things? Walk me through your process—where do you go, what pulls you in?",
        type: 'free-text',
        field: 'discoveryProcess',
        options: null,
        skipAllowed: true,
        placeholder: "Example: 'Reddit rabbit holes, then YouTube algorithm, then I buy the weird book someone mentioned in a comment thread.'"
    },
    {
        id: 12,
        category: 'polarizing-love',
        question: "Share one polarizing love and defend it. What do you love that others might not understand?",
        type: 'free-text',
        field: 'polarizingLove',
        options: null,
        skipAllowed: true,
        placeholder: "Example: 'I love Gaspar Noé films. Most people find them unwatchable/pretentious but the discomfort is the point—it's cinema as physical experience.'"
    },
    {
        id: 13,
        category: 'obsessions',
        question: "List 3-5 of your current obsessions (indie movies, fashion, pop culture, music) and explain why each resonates with you.",
        type: 'free-text',
        field: 'obsessions',
        options: null,
        skipAllowed: true,
        placeholder: "Example: 'Harmony Korine films, because the production feels like nostalgia for a place I've never been...'"
    },
    {
        id: 14,
        category: 'mood-chase',
        question: "Describe the mood or feeling you chase across everything—films, music, art, experiences. What's that vibe you're always looking for?",
        type: 'free-text',
        field: 'moodChase',
        options: null,
        skipAllowed: true,
        placeholder: "Example: 'I chase anything that feels like 3am clarity—when everything clicks but also falls apart. Melancholic but electric.'"
    }
];

// Total number of questions
const TOTAL_QUESTIONS = INTERVIEW_QUESTIONS.length;

// Get question by ID
function getQuestion(id) {
    return INTERVIEW_QUESTIONS.find(q => q.id === id);
}

// Get next question ID
function getNextQuestionId(currentId) {
    if (currentId >= TOTAL_QUESTIONS) {
        return null; // Interview complete
    }
    return currentId + 1;
}

// Get previous question ID
function getPreviousQuestionId(currentId) {
    if (currentId <= 1) {
        return null; // At start
    }
    return currentId - 1;
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        INTERVIEW_QUESTIONS,
        TOTAL_QUESTIONS,
        getQuestion,
        getNextQuestionId,
        getPreviousQuestionId
    };
}
