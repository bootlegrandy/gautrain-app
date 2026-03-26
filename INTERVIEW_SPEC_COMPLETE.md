# Interview Onboarding Flow - Spec Complete ✅

## What Was Created

I've created a complete specification for transforming the interview page into a proper onboarding experience that:

1. **Collects user data** through structured questions
2. **Builds psychographic profiles** for personalization
3. **Enables user matching** to connect similar people
4. **Transforms into an encyclopedia** about art, fashion, film, and culture

## Spec Location

`.kiro/specs/interview-onboarding-flow/`

### Files Created:
- `requirements.md` - User stories and acceptance criteria
- `design.md` - Architecture, algorithms, and technical design
- `tasks.md` - 18 tasks with 80+ subtasks for implementation
- `.config.kiro` - Spec configuration

## Key Features

### 1. Structured Interview (9 Questions)
**Phase 1: Welcome**
- Alfred introduces GOODTV and interview purpose

**Phase 2: Content Preferences (3 questions)**
- Content types (films, docs, experimental)
- Genres (drama, thriller, art-house, etc.)
- Moods (contemplative, energetic, melancholic)

**Phase 3: Discovery & Habits (2 questions)**
- Discovery style (curated, explore, social)
- Viewing preference (solo, with others, both)

**Phase 4: Aesthetic & Culture (3 questions)**
- Visual style (minimalist, maximalist, stylized)
- Cultural interests (music, art, fashion, subcultures)
- Inspiration (free text about what changed their perspective)

**Phase 5: Completion**
- Profile summary
- Taste matches with other users
- Suggested vibe rooms
- Transition to encyclopedia mode

### 2. Psychographic Profile
Stores user preferences in database:
- Content types and genres
- Moods and viewing habits
- Visual aesthetic preferences
- Cultural interests
- Taste vector (for matching algorithm)

### 3. User Matching Algorithm
- Computes similarity scores (0-100%)
- Finds users with similar taste
- Shows match percentage
- Suggests connections
- Recommends vibe rooms

**Matching Weights:**
- Content type overlap: 30%
- Genre overlap: 25%
- Mood/vibe overlap: 20%
- Visual style overlap: 15%
- Cultural interests overlap: 10%

### 4. Encyclopedia Mode (Post-Interview)
After completing interview, page transforms into knowledge base:

**Categories:**
- **Film**: Movements, directors, terminology, history
- **Art**: Movements, artists, techniques, exhibitions
- **Fashion**: Designers, movements, subcultures
- **Culture**: Music scenes, subcultures, social movements

**Features:**
- Search by keyword or topic
- Browse by category
- Ask Alfred questions
- Rich media content
- Cross-references
- Curated reading lists

## Database Schema

### user_profiles
- Stores psychographic data
- Content preferences, genres, moods
- Discovery style, viewing preference
- Visual style, cultural interests
- Taste vector for matching

### interview_responses
- Raw question/answer pairs
- Timestamp for each response
- Linked to user ID

### user_matches
- Computed similarity scores
- Shared interests
- Match percentage (0-100)

## API Endpoints

### Interview
- `POST /api/interview/response` - Save single response
- `POST /api/interview/complete` - Complete and build profile
- `GET /api/profile/:userId` - Get user profile
- `GET /api/matches/:userId` - Get taste matches

### Encyclopedia
- `GET /api/encyclopedia/search` - Search topics
- `GET /api/encyclopedia/:category/:topic` - Get content
- `GET /api/encyclopedia/categories` - List categories
- `GET /api/encyclopedia/recent` - Recent topics

## Implementation Tasks

### 18 Main Tasks, 80+ Subtasks:

**Phase 1: Database & Backend (Tasks 1-4)**
- Database schema
- Profile service
- Matching service
- API endpoints

**Phase 2: Interview Flow (Tasks 5-8)**
- Question configuration
- Interview controller
- UI components
- Profile summary

**Phase 3: Encyclopedia (Tasks 9-12)**
- Content creation (40+ articles)
- Encyclopedia service
- API endpoints
- UI interface

**Phase 4: Integration (Tasks 13-15)**
- Mode management
- RAG integration
- User matching display

**Phase 5: Testing & Polish (Tasks 16-18)**
- Complete flow testing
- UX improvements
- Documentation

## Estimated Timeline
- **Phase 1**: 2-3 days (Backend setup)
- **Phase 2**: 3-4 days (Interview flow)
- **Phase 3**: 4-5 days (Encyclopedia)
- **Phase 4**: 2-3 days (Integration)
- **Phase 5**: 2-3 days (Polish)

**Total: 13-18 days**

## Next Steps

### To Begin Implementation:

1. **Open the tasks file**:
   ```
   .kiro/specs/interview-onboarding-flow/tasks.md
   ```

2. **Start with Phase 1** (Database & Backend):
   - Task 1: Create database schema
   - Task 2: Build Profile Service
   - Task 3: Build Matching Service
   - Task 4: Add API endpoints

3. **Then Phase 2** (Interview Flow):
   - Task 5: Configure questions
   - Task 6: Build interview controller
   - Task 7: Create UI components
   - Task 8: Add completion flow

4. **Continue through remaining phases**

## Key Design Decisions

### Why This Approach?

1. **Structured Questions**: More reliable data than free-form chat
2. **Psychographic Profiling**: Better matching than demographic data
3. **Dual Mode**: Interview for onboarding, encyclopedia for retention
4. **User Matching**: Builds community through taste similarity
5. **Cultural Encyclopedia**: Positions GOODTV as educational platform

### Technical Highlights

- **Taste Vector**: Numerical representation for fast matching
- **Cosine Similarity**: Industry-standard matching algorithm
- **Progressive Enhancement**: Works without JavaScript
- **Incremental Saving**: Responses not lost on refresh
- **Mode Persistence**: Remembers completion status

## Success Metrics

- Interview completion rate > 80%
- Average completion time: 5-10 minutes
- User satisfaction with matches > 75%
- Encyclopedia usage after interview > 60%
- Return visits to encyclopedia > 40%

## The Spec is Complete!

You now have a comprehensive plan to transform the interview page into:
1. A structured onboarding experience
2. A psychographic profiling system
3. A user matching platform
4. A cultural encyclopedia

**Ready to implement? Open the tasks.md file and start with Phase 1!**
