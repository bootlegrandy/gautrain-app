/**
 * Simple RAG (Retrieval-Augmented Generation) System for Alfred
 * 
 * This module provides a minimal RAG implementation with:
 * - Graceful degradation when external APIs are unavailable
 * - Mock responses for development/demo mode
 * - Simple document storage and retrieval
 */

require('dotenv').config();

class SimpleRAGSystem {
    constructor() {
        this.initialized = false;
        this.vectorStore = null;
        this.llm = null;
        
        // Check for required API keys
        this.hasGeminiKey = !!process.env.GEMINI_API_KEY;
        this.hasGroqKey = !!process.env.GROQ_API_KEY;
    }

    async initialize() {
        if (this.initialized) {
            console.log('RAG system already initialized');
            return;
        }

        console.log('🔄 Initializing RAG system...');

        try {
            if (this.hasGeminiKey || this.hasGroqKey) {
                // Full initialization with external LLM
                await this.initializeWithLLM();
                console.log('✅ RAG system initialized with external LLM');
            } else {
                // Mock mode for development/demo
                await this.initializeMockMode();
                console.log('⚠️ RAG system initialized in mock mode (missing API keys)');
            }
            
            this.initialized = true;
        } catch (error) {
            console.error('❌ RAG initialization failed:', error);
            await this.initializeMockMode();
        }
    }

    async initializeMockMode() {
        // Mock implementation that simulates RAG behavior
        this.vectorStore = new MockVectorStore();
        this.llm = new MockLLM();
        
        // Pre-populate with some sample knowledge
        await this.prepopulateKnowledge();
    }

    async initializeWithLLM() {
        try {
            // Try to use LangChain with Gemini or Groq
            if (this.hasGeminiKey) {
                const { ChatGoogleGenerativeAI } = require('@langchain/google-genai');
                this.llm = new ChatGoogleGenerativeAI({
                    apiKey: process.env.GEMINI_API_KEY,
                    model: "gemini-pro",
                    temperature: 0.7
                });
            } else if (this.hasGroqKey) {
                const { ChatGroq } = require('@langchain/groq');
                this.llm = new ChatGroq({
                    apiKey: process.env.GROQ_API_KEY,
                    model: "mixtral-8x7b-32768"
                });
            }
            
            // Initialize mock vector store for now
            this.vectorStore = new MockVectorStore();
            await this.prepopulateKnowledge();
            
        } catch (error) {
            console.warn('⚠️ Failed to initialize external LLM, falling back to mock mode:', error.message);
            await this.initializeMockMode();
        }
    }

    async prepopulateKnowledge() {
        const fs = require('fs');
        const path = require('path');
        
        // Load knowledge from markdown files
        const knowledgeDir = path.join(__dirname, '../knowledge');
        
        try {
            await this.loadKnowledgeFromDirectory(knowledgeDir);
            console.log(`✅ Loaded knowledge base from ${knowledgeDir}`);
        } catch (error) {
            console.warn('⚠️ Could not load knowledge files, using fallback:', error.message);
            await this.loadFallbackKnowledge();
        }
    }

    async loadKnowledgeFromDirectory(dir) {
        const fs = require('fs');
        const path = require('path');
        
        if (!fs.existsSync(dir)) {
            throw new Error(`Knowledge directory not found: ${dir}`);
        }
        
        const loadFiles = (directory, category = '') => {
            const items = fs.readdirSync(directory);
            
            for (const item of items) {
                const fullPath = path.join(directory, item);
                const stat = fs.statSync(fullPath);
                
                if (stat.isDirectory()) {
                    // Recursively load subdirectories
                    loadFiles(fullPath, item);
                } else if (item.endsWith('.md')) {
                    // Load markdown file
                    const content = fs.readFileSync(fullPath, 'utf-8');
                    const filename = path.basename(item, '.md');
                    
                    // Split content into sections for better retrieval
                    const sections = this.splitIntoSections(content);
                    
                    for (const section of sections) {
                        this.vectorStore.addDocuments([{
                            content: section.content,
                            metadata: {
                                type: category,
                                topic: filename,
                                section: section.title,
                                source: fullPath
                            }
                        }]);
                    }
                }
            }
        };
        
        loadFiles(dir);
    }

    splitIntoSections(markdown) {
        // Split markdown by headers
        const lines = markdown.split('\n');
        const sections = [];
        let currentSection = { title: 'Introduction', content: '' };
        
        for (const line of lines) {
            if (line.startsWith('## ')) {
                // New section
                if (currentSection.content.trim()) {
                    sections.push(currentSection);
                }
                currentSection = {
                    title: line.replace('## ', '').trim(),
                    content: ''
                };
            } else if (line.startsWith('### ')) {
                // Subsection - include in content
                currentSection.content += line + '\n';
            } else {
                currentSection.content += line + '\n';
            }
        }
        
        // Add last section
        if (currentSection.content.trim()) {
            sections.push(currentSection);
        }
        
        return sections;
    }

    async loadFallbackKnowledge() {
        // Fallback knowledge if files can't be loaded
        const sampleDocs = [
            {
                content: "GOODTV is a voice-curated content discovery platform focused on independent films, documentaries, and underground culture. Unlike mainstream streaming services, GOODTV emphasizes curated discovery through conversation with Alfred, community vibes where you connect with others, personal spaces with moodboards, and quality over quantity with carefully selected content.",
                metadata: { type: 'platform', topic: 'overview' }
            },
            {
                content: "Alfred is your AI curator on GOODTV who learns your preferences through conversation, recommends content based on your taste, answers questions about films and culture, helps you navigate the platform, and connects you with like-minded viewers.",
                metadata: { type: 'platform', topic: 'alfred' }
            },
            {
                content: "My Vibe is your personal space on GOODTV where you can create visual moodboards with images and videos, chat with Alfred about your preferences, get personalized recommendations, and watch content in your own space.",
                metadata: { type: 'platform', topic: 'my-vibe' }
            },
            {
                content: "Vibe Rooms are social spaces on GOODTV where you can hang out with others who share your taste, listen to curated music together, chat about films and culture, and discover new content through others.",
                metadata: { type: 'community', topic: 'vibe-rooms' }
            },
            {
                content: "Watch Room is a cinema-style synchronized viewing experience where you watch content together in real-time with synchronized playback, live chat during screenings, and a community viewing experience.",
                metadata: { type: 'platform', topic: 'watch-room' }
            },
            {
                content: "Independent films are motion pictures produced outside major studios, characterized by artistic vision, unconventional narratives, character-driven stories, and unique perspectives. Examples include Past Lives, Aftersun, and Parasite.",
                metadata: { type: 'content', topic: 'indie-films' }
            },
            {
                content: "Documentaries are non-fictional films exploring real topics. Styles include observational (fly-on-the-wall), participatory (filmmaker engages), expository (narration and interviews), and poetic (artistic and experimental).",
                metadata: { type: 'content', topic: 'documentaries' }
            }
        ];

        for (const doc of sampleDocs) {
            await this.vectorStore.addDocuments([doc]);
        }
    }

    async query(userMessage, conversationHistory = []) {
        if (!this.initialized) {
            await this.initialize();
        }

        try {
            // Retrieve relevant documents
            const relevantDocs = await this.vectorStore.similaritySearch(userMessage, 3);
            
            // Build context from retrieved documents
            const context = relevantDocs.map(doc => doc.content).join('\n\n');
            
            // Generate response with context
            const response = await this.llm.invoke([
                { role: "system", content: `You are Alfred, a helpful AI assistant for GOODTV. Use the following context to answer the user's question. Be conversational and culturally aware.\n\nContext:\n${context}` },
                ...conversationHistory.map(msg => ({ 
                    role: msg.role === 'user' ? 'user' : 'assistant', 
                    content: msg.content 
                })),
                { role: "user", content: userMessage }
            ]);

            return {
                response: response.content || response,
                sources: relevantDocs.map(doc => doc.metadata),
                mode: this.hasGeminiKey || this.hasGroqKey ? 'llm' : 'mock'
            };
        } catch (error) {
            console.error('RAG query error:', error);
            return this.mockQuery(userMessage, conversationHistory);
        }
    }

    mockQuery(userMessage, conversationHistory = []) {
        // Enhanced mock responses with better context awareness
        const lowerMessage = userMessage.toLowerCase();
        let response;

        // Interview-specific responses
        if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('hey')) {
            response = "Hello! I'm Alfred, your GOODTV Voice Curator. I'm here to help you discover incredible independent films, documentaries, and underground culture content. GOODTV is all about curated discovery - finding amazing content through conversation rather than endless scrolling. What brings you here today?";
        }
        else if (lowerMessage.includes('what is goodtv') || lowerMessage.includes('what\'s goodtv') || lowerMessage.includes('tell me about goodtv')) {
            response = "GOODTV is a voice-curated platform for discovering independent films, documentaries, and underground culture. Unlike Netflix or other mainstream services, we focus on quality over quantity - carefully selected content that offers unique perspectives. You can explore through conversation with me, join vibe rooms to connect with others who share your taste, create your own personal vibe space with moodboards, and watch content together in synchronized viewing rooms. Think of it as a curated film club meets social discovery platform.";
        }
        else if (lowerMessage.includes('how does') || lowerMessage.includes('how do i') || lowerMessage.includes('navigate')) {
            response = "GOODTV has five main sections: 'My Vibe' is your personal space where you can create moodboards and chat with me. 'Vibes' lets you discover other users' rooms and see what they're watching. 'Watch Room' is for synchronized viewing - watch films together in real-time. 'Vibe Room' is a social hangout space with music and chat. And 'Home' shows curated recommendations. You can navigate between them using the top menu bar. Where would you like to start?";
        }
        else if (lowerMessage.includes('film') || lowerMessage.includes('movie') || lowerMessage.includes('watch')) {
            response = "I'd love to help you discover films! GOODTV specializes in independent cinema - art-house films, international works, experimental pieces, and hidden gems you won't find on mainstream platforms. We have everything from contemplative slow cinema to energetic indie dramas. What kind of mood are you in? Are you looking for something thought-provoking, emotionally moving, visually stunning, or maybe something completely unexpected?";
        }
        else if (lowerMessage.includes('documentary') || lowerMessage.includes('documentaries')) {
            response = "Our documentary collection is fantastic! We feature observational docs (fly-on-the-wall style), participatory films where the filmmaker engages directly, expository documentaries with narration, and poetic visual essays. Topics range from music and art to cultural movements and social issues. Are you interested in learning about a specific topic, or would you like me to suggest some compelling documentaries based on your interests?";
        }
        else if (lowerMessage.includes('recommend') || lowerMessage.includes('suggestion') || lowerMessage.includes('what should')) {
            response = "I'd be happy to recommend something! To give you the best suggestions, tell me a bit about your taste. Do you prefer character-driven stories or plot-driven narratives? Are you drawn to realistic films or more stylized, artistic works? What's the last film that really moved you or stuck with you? Understanding your preferences helps me curate the perfect recommendations.";
        }
        else if (lowerMessage.includes('vibe room') || lowerMessage.includes('social') || lowerMessage.includes('community')) {
            response = "Vibe rooms are social spaces where you can hang out with others who share your taste in films and culture. You can listen to curated music together, chat about what you're watching, and discover content through the community. Every user has their own vibe room that they can make public or keep private. You can also browse and join other public vibe rooms to meet like-minded people. It's like having a film club that's always open!";
        }
        else if (lowerMessage.includes('my vibe') || lowerMessage.includes('moodboard') || lowerMessage.includes('personal')) {
            response = "My Vibe is your personal space on GOODTV! You can create a visual moodboard by uploading images and videos that represent your aesthetic and taste. This helps me understand your style better. You can also chat with me here for personalized recommendations, and watch content in your own private space. Think of it as your curated corner of GOODTV that reflects who you are.";
        }
        else if (lowerMessage.includes('watch together') || lowerMessage.includes('watch room') || lowerMessage.includes('synchronized')) {
            response = "The Watch Room is our synchronized viewing experience - like a virtual cinema! When you join a watch room, everyone watches the same content at the same time with synchronized playback. You can chat live during the screening, see how many people are watching with you, and share the experience. It's perfect for film club nights or discovering new content with others who appreciate independent cinema.";
        }
        else if (lowerMessage.includes('alfred') || lowerMessage.includes('who are you') || lowerMessage.includes('what can you do')) {
            response = "I'm Alfred, your AI curator for GOODTV! I'm here to help you discover amazing content through conversation. I learn your preferences, recommend films and documentaries that match your taste, answer questions about cinema and culture, and help you navigate the platform. Think of me as your knowledgeable friend who's always excited to talk about films and help you find your next favorite discovery. What would you like to explore?";
        }
        else if (lowerMessage.includes('genre') || lowerMessage.includes('type of') || lowerMessage.includes('kind of')) {
            response = "GOODTV features several genres of independent content: Art-house cinema with unconventional narratives and visual experimentation, indie dramas with intimate character studies, experimental films that push boundaries, international cinema from around the world, and various documentary styles. We also have content organized by mood - contemplative, energetic, melancholic, or surreal. What speaks to you?";
        }
        else if (lowerMessage.includes('start') || lowerMessage.includes('begin') || lowerMessage.includes('first')) {
            response = "Great question! I'd suggest starting by exploring 'My Vibe' to set up your personal space and tell me about your taste. Upload some images that represent your aesthetic, and we can chat about what kind of content you're drawn to. Then check out the 'Vibes' section to see what others are watching and maybe join a vibe room that interests you. Or if you're ready to dive in, head to 'Home' for curated recommendations. What sounds most appealing?";
        }
        else {
            // Generic helpful response
            response = "That's an interesting question! I'm here to help you discover amazing independent films, documentaries, and underground culture on GOODTV. You can ask me about specific types of content, how to use the platform, recommendations based on your taste, or anything related to cinema and culture. What would you like to know more about?";
        }

        return {
            response,
            sources: [],
            mode: 'mock'
        };
    }

    async ingestDocument(content, metadata = {}) {
        if (!this.initialized) {
            await this.initialize();
        }

        if (this.vectorStore) {
            await this.vectorStore.addDocuments([{ content, metadata }]);
            return { success: true, message: 'Document ingested successfully' };
        }

        return { success: false, message: 'Vector store not available' };
    }

    getStats() {
        return {
            initialized: this.initialized,
            mode: this.vectorStore?.constructor?.name || 'unknown',
            documentCount: this.vectorStore?.documentCount || 0,
            hasGeminiKey: this.hasGeminiKey,
            hasGroqKey: this.hasGroqKey
        };
    }
}

// Mock implementations for development
class MockVectorStore {
    constructor() {
        this.documents = [];
    }

    async similaritySearch(query, k = 3) {
        // Simple keyword-based search for mock mode
        const queryWords = query.toLowerCase().split(/\s+/);
        
        const scoredDocs = this.documents.map(doc => {
            const contentWords = doc.content.toLowerCase().split(/\s+/);
            let score = 0;
            
            for (const queryWord of queryWords) {
                if (contentWords.includes(queryWord)) {
                    score++;
                }
                // Also check metadata
                if (doc.metadata.topic && queryWords.some(w => doc.metadata.topic.includes(w))) {
                    score += 2;
                }
            }
            
            return { doc, score };
        });

        // Sort by score and return top k
        scoredDocs.sort((a, b) => b.score - a.score);
        return scoredDocs.slice(0, k).map(item => item.doc).filter(doc => doc.score > 0);
    }

    async addDocuments(docs) {
        this.documents.push(...docs);
    }

    get documentCount() {
        return this.documents.length;
    }
}

class MockLLM {
    async invoke(messages) {
        // Extract the user's last message
        const lastUserMessage = messages.filter(m => m.role === 'user').pop();
        const userContent = lastUserMessage?.content || '';
        
        // Simple keyword-based responses
        const lowerContent = userContent.toLowerCase();
        
        if (lowerContent.includes('recommend') || lowerContent.includes('suggest')) {
            return "Based on your interests, I'd suggest exploring our 'Hidden Gems' collection. We have some fantastic indie films that offer unique perspectives. What genres appeal to you most?";
        } else if (lowerContent.includes('film') || lowerContent.includes('movie')) {
            return "Our indie film collection features some remarkable works from independent filmmakers. From intimate character studies to bold experimental pieces, there's something for every curious viewer. Would you like specific recommendations?";
        } else if (lowerContent.includes('documentary')) {
            return "Documentaries can be incredibly powerful. Our collection includes films that explore art, culture, music, and society. Is there a particular topic you're passionate about?";
        } else {
            return "I'm Alfred, your GOODTV assistant. I'm here to help you discover amazing independent content through conversation. What would you like to explore today?";
        }
    }
}

// Singleton instance
const ragSystem = new SimpleRAGSystem();

module.exports = {
    initialize: () => ragSystem.initialize(),
    query: (message, history) => ragSystem.query(message, history),
    ingest: (content, metadata) => ragSystem.ingestDocument(content, metadata),
    getStats: () => ragSystem.getStats()
};
