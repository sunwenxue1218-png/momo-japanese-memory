# 一一の日语小厨房 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an offline, child-friendly Japanese vocabulary game covering all 70 words and 10 sentences in the supplied PDF.

**Architecture:** A Vite single-page TypeScript app bundles all content, logic, CSS and dependencies into one offline HTML file. Domain modules own content validation, question generation, FSRS scheduling and localStorage persistence; the UI module renders the kitchen, practice, cookbook and summary screens.

**Tech Stack:** Vite, TypeScript, Vitest, jsdom, `ts-fsrs` (MIT), inline SVG, Web Speech API, Playwright for browser acceptance.

**Spec:** `docs/superpowers/specs/2026-12-11-japanese-kitchen-adventure-design.md`

## Global Constraints

- Cover exactly 70 PDF word entries and 10 PDF sentence prompts.
- Normalize PDF entry 52 from `ニ` to `二`, preserving its ID and reading `に`.
- Grade 1 beginner content only; do not add vocabulary outside the PDF.
- No account, cloud sync, social, tracking, timer, hearts, streak punishment or ranking.
- Store learning progress only in `localStorage`.
- Use the Organic palette: sand `#E8DCC7`, sage `#8B9D83`, terracotta `#C66B3D`, ochre `#C08E3A`.
- Use rounded corners, subtle grain, gentle animation, inline SVG icons and local fonts.
- Support 390×844 and 1440×900 without horizontal overflow.
- Respect `prefers-reduced-motion` and provide keyboard-visible focus.
- Speech must degrade honestly when no Japanese voice is available.
- Production output must work without business network requests.

## Review Focus

- A learner has no Japanese speech voice: the app must say speech is unavailable and still show kana.
- A learner answers incorrectly twice: the app must give a hint and allow another attempt without failure language.
- A saved FSRS date reopens after reload as a string: it must be revived before scheduling or progress must remain stable.
- A question has duplicate Chinese labels or readings: choices must remain unambiguous.
- A tiny mobile viewport or keyboard-only user: the main flow must remain operable.

## File Structure

- `src/data/content.ts`: PDF word/sentence content, recipe groups and content validation helpers.
- `src/domain/session.ts`: deterministic daily session and mixed question generation.
- `src/domain/progress.ts`: FSRS card adapters, local progress model, group unlock rules.
- `src/domain/storage.ts`: safe JSON localStorage read/write.
- `src/domain/speech.ts`: Japanese speech availability and playback.
- `src/ui/app.ts`: screens, event handling and state transitions.
- `src/styles.css`: Organic visual system and responsive layout.
- `src/main.ts`: application entry point.
- `tests/content.test.ts`, `tests/session.test.ts`, `tests/progress.test.ts`, `tests/e2e.test.ts`: automated behavior checks.
- `vite.config.ts`, `index.html`, `package.json`, `tsconfig.json`: build configuration.

---

### Task 1: Project scaffold and content integrity

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/data/content.ts`
- Test: `tests/content.test.ts`

**Interfaces:**
- Produces: `WORD_ENTRIES: WordEntry[]`
- Produces: `SENTENCE_ENTRIES: SentenceEntry[]`
- Produces: `RECIPE_GROUPS: RecipeGroup[]`
- Produces: `getWordsForGroup(groupId: GroupId): WordEntry[]`
- Produces: `getSentencesForGroup(groupId: GroupId): SentenceEntry[]`
- `WordEntry` has `id`, `number`, `japanese`, `reading`, `chinese`, `groupId`.
- `SentenceEntry` has `id`, `chinese`, `japanese`, `reading`, `groupId`.
- `RecipeGroup` has `id`, `name`, `description`, `startNumber`, `endNumber`, `color`.

- [ ] **Step 1: Write failing content tests**

Assert length 70, sequential IDs 1–70, unique content IDs, length 10 for sentences, no missing Japanese/reading/Chinese fields, entry 52 is `二`/`に`, and the four recipe groups cover all numbers 1–70 exactly once.

- [ ] **Step 2: Run tests and verify missing-module failure**

Run: `npm.cmd test -- --run tests/content.test.ts`

Expected: FAIL because `src/data/content.ts` does not exist.

- [ ] **Step 3: Implement content model and full PDF data**

Encode the extracted PDF words and sentences verbatim, including all alternative number readings and special date readings. Define four groups: 1–18, 19–36, 37–52, 53–70.

- [ ] **Step 4: Run content tests**

Run: `npm.cmd test -- --run tests/content.test.ts`

Expected: PASS.

### Task 2: Mixed question and daily-session engine

**Files:**
- Create: `src/domain/session.ts`
- Test: `tests/session.test.ts`

**Interfaces:**
- Consumes: content arrays and group helpers from Task 1.
- Produces: `QuestionType = 'ja-to-cn' | 'cn-to-ja' | 'kana' | 'sentence' | 'audio' | 'typing'`
- Produces: `QuestionChoice { id: string; label: string }`
- Produces: `Question { id: string; type: QuestionType; prompt: string; promptReading?: string; audioText: string; hint: string; choices: QuestionChoice[]; answerId: string; answerText?: string; acceptedAnswers?: string[]; contentIds: number[]; groupId: GroupId }`
- Produces: `createDailySession(options): Question[]`
- Produces: `createTypingSession(options): Question[]`
- Produces: `options` accepts `now`, `seed`, `preferredGroupId`, `dueContentIds`.

- [ ] **Step 1: Write failing session tests**

Assert eight questions, at least three types, at least one typing question, no duplicate word IDs within a session, exactly one choice matching `answerId` for choice questions, no duplicate choice labels, deterministic output for the same seed, and inclusion of a due preferred-group word. Typing sessions have six Chinese prompts and equivalent Japanese answer alternatives.

- [ ] **Step 2: Run tests and verify missing-module failure**

Run: `npm.cmd test -- --run tests/session.test.ts`

Expected: FAIL because `src/domain/session.ts` does not exist.

- [ ] **Step 3: Implement deterministic seeded selection and five question builders**

Use a small seeded PRNG, prioritize preferred/due content, cycle through question types, include one Chinese-to-Japanese typing question, and fall back to another label when a distractor duplicates an existing option. Accept PDF optional `お`, Japanese punctuation variants and number reading alternatives.

- [ ] **Step 4: Run session tests**

Run: `npm.cmd test -- --run tests/session.test.ts`

Expected: PASS.

### Task 3: FSRS progress, persistence and recipe unlocks

**Files:**
- Create: `src/domain/progress.ts`
- Create: `src/domain/storage.ts`
- Test: `tests/progress.test.ts`

**Interfaces:**
- Consumes: content IDs and recipe groups.
- Produces: `ProgressState { version, cards: Record<string, StoredCard>, groupSessions: Record<GroupId, number>, groupTypes: Record<GroupId, QuestionType[]>, totalReviews, lastPlayedAt? }`
- Produces: `createInitialProgress(): ProgressState`
- Produces: `rateContent(state, contentKey, result, now): ProgressState`
- Produces: `recordSession(state, groupId, types, now): ProgressState`
- Produces: `getDueContentKeys(state, now): string[]`
- Produces: `getGroupProgress(state, groupId): { sessions: number; unlocked: boolean; practicedWords: number; dueWords: number }`
- Produces: `StorageLike` and `loadProgress(storage, key)`, `saveProgress(storage, key, state)`.

- [ ] **Step 1: Write failing progress tests**

Assert correct first try uses `Good`, wrong result uses `Again`, due date is in the future/past as expected, serialized dates revive correctly, two sessions with distinct question types unlock a group, corrupted storage falls back safely, and reset produces initial state.

- [ ] **Step 2: Run tests and verify missing-module failure**

Run: `npm.cmd test -- --run tests/progress.test.ts`

Expected: FAIL because progress modules do not exist.

- [ ] **Step 3: Implement `ts-fsrs` adapter and safe storage**

Serialize `Date` values as ISO strings and revive them before calling FSRS. Unlock a group after at least two recorded sessions with at least two distinct question types.

- [ ] **Step 4: Run progress tests**

Run: `npm.cmd test -- --run tests/progress.test.ts`

Expected: PASS.

### Task 4: Kitchen UI and browser flow

**Files:**
- Create: `src/ui/app.ts`
- Create: `src/domain/speech.ts`
- Create: `src/styles.css`
- Create: `src/main.ts`
- Create: `tests/e2e.test.ts`

**Interfaces:**
- Consumes: session generation, progress state, content groups and speech helpers.
- Produces: `createApp(root: HTMLElement, dependencies?: AppDependencies): AppController`
- `AppDependencies` allows tests to inject storage and speech functions.
- Screens: `home`, `practice`, `cookbook`, `summary`.

- [ ] **Step 1: Write failing browser-flow test**

Assert the home screen shows the daily mission and a separate writing mission, a choice question has four choices, a typing question shows Chinese plus an input, a wrong answer shows a hint without ending the session, a correct answer exposes Continue, finishing eight questions opens the summary, and malformed stored JSON does not blank the app.

- [ ] **Step 2: Run the test and verify UI-not-found failure**

Run: `npm.cmd test -- --run tests/e2e.test.ts`

Expected: FAIL because the application root and screens are absent.

- [ ] **Step 3: Implement the Organic kitchen interface**

Build the CSS pot progress motif, recipe cards, mobile-first practice screen, accessible buttons, reduced-motion rules and the four screen transitions. Provide a visible speech fallback message when no Japanese voice exists.

- [ ] **Step 4: Run all tests**

Run: `npm.cmd test -- --run`

Expected: all tests PASS with no warnings.

### Task 5: Offline build and full acceptance

**Files:**
- Modify: `vite.config.ts`
- Create: `README.md`
- Test: `tests/e2e.test.ts`

- [ ] **Step 1: Build the app and verify one-file offline output**

Run: `npm.cmd run build`

Expected: build succeeds and `dist/index.html` contains bundled script/style; no external business requests are required.

- [ ] **Step 2: Run Playwright acceptance at desktop and mobile sizes**

Verify home, practice, wrong-answer retry, summary, cookbook, localStorage persistence and 390×844/1440×900 no-horizontal-overflow checks.

- [ ] **Step 3: Run the final suite**

Run: `npm.cmd test -- --run`

Expected: all tests PASS.

- [ ] **Step 4: Document usage and content scope in `README.md`**

Include how to open the built file, run checks, reset progress safely, and the exact PDF coverage.

### Task 6: Final review and cleanup

- [ ] **Step 1: Review the implementation against every Review Focus line**
- [ ] **Step 2: Run the complete test and build commands again**
- [ ] **Step 3: Record any deferred minor issue instead of silently ignoring it**
