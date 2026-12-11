import {
  RECIPE_GROUPS,
  SENTENCE_ENTRIES,
  WORD_ENTRIES,
  getWordsForGroup,
  type GroupId,
  type WordEntry,
} from '../data/content';
import { WORD_MNEMONICS } from '../data/mnemonics';
import {
  getDueContentKeys,
  getGroupProgress,
  getNextLearningIndex,
  rateContent,
  recordSession,
  resetProgress,
  type ProgressState,
} from '../domain/progress';
import {
  createLearningSequence,
  createMemoryCards,
  createSentenceMemoryCards,
  createSentenceSequence,
  createTypingSession,
  isTypingAnswerCorrect,
  type MemoryCard,
  type Question,
  type SentenceMemoryCard,
} from '../domain/session';
import type { SpeechService } from '../domain/speech';
import {
  loadProgress,
  saveProgress,
  type StorageLike,
} from '../domain/storage';

export interface AppDependencies {
  storage?: StorageLike;
  speech?: SpeechService;
  now?: () => Date;
  seed?: () => number;
}

export interface AppController {
  destroy(): void;
}

type Screen = 'home' | 'study' | 'practice' | 'cookbook' | 'summary';
type PracticeMode = 'sequence' | 'topic' | 'sentence' | 'typing';

interface AppState {
  screen: Screen;
  progress: ProgressState;
  questions: Question[];
  memoryCards: Array<MemoryCard | SentenceMemoryCard>;
  memoryIndex: number;
  questionIndex: number;
  phase: 'question' | 'correct';
  typingValue: string;
  hadMistake: boolean;
  disabledChoiceIds: string[];
  correctFirstTry: number;
  mode: PracticeMode;
  sessionGroupId: GroupId;
  speechNotice: boolean;
}

const STORAGE_KEY = 'ichiichi-progress-v1';
const CHOICE_LETTERS = ['A', 'B', 'C', 'D'];

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function speakerIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 10v4h4l5 4V6l-5 4H4Z" />
      <path d="M16 9c1.2 1.7 1.2 4.3 0 6M18.5 6.5c2.8 3 2.8 8 0 11" />
    </svg>`;
}

function arrowIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h13M13 7l5 5-5 5" />
    </svg>`;
}

function bookIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 4.5h7a3 3 0 0 1 3 3v12H8a3 3 0 0 0-3 3v-18Z" />
      <path d="M19 4.5h-4a3 3 0 0 0-3 3v12h4a3 3 0 0 1 3 3v-18Z" />
    </svg>`;
}

function pencilIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 16-1 4 4-1L19 8l-3-3L5 16Z" />
      <path d="m14 7 3 3M5 16l3 3" />
    </svg>`;
}

function starIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 3 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4 6.8 19l1-5.8-4.3-4.1 5.9-.8L12 3Z" />
    </svg>`;
}

function mascotIllustration(): string {
  return `
    <svg class="mascot" viewBox="0 0 240 220" role="img" aria-label="桃子猫拿着铅笔">
      <path class="mascot-tail" d="M189 168c35-7 35-43 11-46-11-2-18 6-16 16" />
      <path class="mascot-ear" d="m55 74 3-47 42 32M185 74l-4-47-41 32" />
      <path class="mascot-ear-inner" d="m65 58 2-22 20 18M174 58l-2-22-20 18" />
      <path class="mascot-head" d="M42 99c0-44 34-69 78-69s78 25 78 69v30c0 43-35 69-78 69s-78-26-78-69v-30Z" />
      <path class="mascot-eye" d="M91 112c3 5 8 5 11 0M139 112c3 5 8 5 11 0" />
      <path class="mascot-mouth" d="M115 124c3 4 8 4 11 0M120 121v5" />
      <circle class="mascot-blush" cx="78" cy="128" r="9" />
      <circle class="mascot-blush" cx="162" cy="128" r="9" />
      <path class="mascot-whisker" d="M57 116h24M159 116h24M58 129l22 4M182 129l-22 4" />
      <path class="mascot-bow" d="M164 69c14-17 35-5 22 13 17 2 17 24-2 23 3 16-20 19-24 3-14 12-31-4-19-18-10-13 10-28 23-21Z" />
      <circle class="mascot-bow-knot" cx="164" cy="87" r="9" />
      <path class="mascot-pencil" d="m61 184 77-63 10 12-77 63-18 7 8-19Z" />
      <path class="mascot-pencil-tip" d="m53 203 8-19 10 12-18 7Z" />
    </svg>`;
}

function miniMascot(): string {
  return `
    <svg class="mini-mascot" viewBox="0 0 120 100" aria-hidden="true">
      <path class="mini-ear" d="m26 37 2-25 21 17M95 37l-3-25-21 17" />
      <path class="mini-head" d="M16 49c0-23 18-36 44-36s44 13 44 36v17c0 23-19 34-44 34S16 89 16 66V49Z" />
      <path class="mini-face" d="M47 55c2 3 5 3 7 0M68 55c2 3 5 3 7 0M56 64c3 3 5 3 8 0M60 62v4" />
      <path class="mini-bow" d="M80 32c8-9 19-3 12 7 9 1 9 13-1 12 2 9-11 10-13 2-8 6-17-2-10-10-5-7 5-15 12-11Z" />
    </svg>`;
}

function defaultStorage(): StorageLike {
  return window.localStorage;
}

function questionTypeLabel(type: Question['type']): string {
  return {
    'ja-to-cn': '日语 → 中文',
    'cn-to-ja': '中文 → 日语',
    kana: '找假名',
    sentence: '句子理解',
    audio: '听音选义',
    typing: '中译日默写',
  }[type];
}

function wordForQuestion(question: Question) {
  return WORD_ENTRIES.find((word) => word.id === question.answerId);
}

function sentenceForQuestion(question: Question) {
  return SENTENCE_ENTRIES.find(
    (sentence) => sentence.id === question.answerId,
  );
}

function renderAudioButton(contentId: string, label = '听发音'): string {
  return `
    <button
      class="audio-button"
      type="button"
      data-action="speak"
      data-content-id="${escapeHtml(contentId)}"
      aria-label="${escapeHtml(label)}"
    >
      ${speakerIcon()}
      <span>${escapeHtml(label)}</span>
    </button>`;
}

export function createApp(
  root: HTMLElement,
  dependencies: AppDependencies = {},
): AppController {
  const storage = dependencies.storage ?? defaultStorage();
  const speech = dependencies.speech ?? {
    canSpeak: () => false,
    speak: () => false,
  };
  const now = dependencies.now ?? (() => new Date());
  const seed = dependencies.seed ?? (() => Math.floor(Date.now() / 1000));
  let sessionOrdinal = 0;

  const state: AppState = {
    screen: 'home',
    progress: loadProgress(storage, STORAGE_KEY),
    questions: [],
    memoryCards: [],
    memoryIndex: 0,
    questionIndex: 0,
    phase: 'question',
    typingValue: '',
    hadMistake: false,
    disabledChoiceIds: [],
    correctFirstTry: 0,
    mode: 'sequence',
    sessionGroupId: RECIPE_GROUPS[0].id,
    speechNotice: false,
  };

  function persist(): void {
    try {
      saveProgress(storage, STORAGE_KEY, state.progress);
    } catch {
      // Keep practising even when browser storage is unavailable.
    }
  }

  function suggestedWords(limit = 3) {
    const nextIndex = getNextLearningIndex(state.progress);
    const start = nextIndex >= 0 ? nextIndex : 0;
    return WORD_ENTRIES.slice(start, start + limit);
  }

  function startLearning(
    mode: PracticeMode,
    topicId?: GroupId,
  ): void {
    sessionOrdinal += 1;
    const questionSeed = seed() + sessionOrdinal;
    const dueContentIds = getDueContentKeys(state.progress, now());

    if (mode === 'typing') {
      state.questions = createTypingSession({
        now: now(),
        seed: questionSeed,
        dueContentIds,
      });
      state.memoryCards = [];
    } else if (mode === 'sentence') {
      state.questions = createSentenceSequence({ seed: questionSeed });
      state.memoryCards = createSentenceMemoryCards(state.questions);
    } else {
      let words: WordEntry[];
      if (mode === 'topic' && topicId) {
        const topicWords = getWordsForGroup(topicId);
        const unmastered = topicWords.filter(
          (word) =>
            (state.progress.cards[word.id]?.correctReviews ?? 0) < 1,
        );
        words = unmastered.length > 0 ? unmastered : topicWords;
      } else {
        const nextIndex = getNextLearningIndex(state.progress);
        const remaining =
          nextIndex >= 0 ? WORD_ENTRIES.slice(nextIndex) : [];
        const dueIds = new Set(dueContentIds);
        words =
          remaining.length > 0
            ? remaining
            : WORD_ENTRIES.filter((word) => dueIds.has(word.id));
        if (words.length === 0) words = WORD_ENTRIES;
      }
      state.questions = createLearningSequence({
        seed: questionSeed,
        words,
      });
      state.memoryCards = createMemoryCards(
        state.questions,
        state.questions.length,
      );
    }

    state.sessionGroupId =
      topicId ?? state.questions[0]?.groupId ?? RECIPE_GROUPS[0].id;
    state.memoryIndex = 0;
    state.mode = mode;
    state.questionIndex = 0;
    state.phase = 'question';
    state.typingValue = '';
    state.hadMistake = false;
    state.disabledChoiceIds = [];
    state.correctFirstTry = 0;
    state.speechNotice = false;
    state.screen = mode === 'typing' ? 'practice' : 'study';
    render();
  }

  function nextMemoryCard(): void {
    state.screen = 'practice';
    render();
  }

  function recordCorrectAnswer(): void {
    const question = state.questions[state.questionIndex];
    if (state.phase === 'correct' || !question) return;
    state.progress = rateContent(
      state.progress,
      question.answerId,
      { firstAttemptCorrect: !state.hadMistake },
      now(),
    );
    if (!state.hadMistake) state.correctFirstTry += 1;
    state.phase = 'correct';
    persist();
    render();
  }

  function finishPractice(): void {
    const typesByGroup = new Map<GroupId, Set<Question['type']>>();
    for (const question of state.questions) {
      const types = typesByGroup.get(question.groupId) ?? new Set();
      types.add(question.type);
      typesByGroup.set(question.groupId, types);
    }
    for (const [groupId, types] of typesByGroup) {
      state.progress = recordSession(
        state.progress,
        groupId,
        [...types],
        now(),
      );
    }
    persist();
    state.screen = 'summary';
    render();
  }

  function continuePractice(): void {
    if (state.phase !== 'correct') return;
    if (state.questionIndex >= state.questions.length - 1) {
      finishPractice();
      return;
    }
    state.questionIndex += 1;
    state.memoryIndex += 1;
    state.phase = 'question';
    state.typingValue = '';
    state.hadMistake = false;
    state.disabledChoiceIds = [];
    state.screen = state.mode === 'typing' ? 'practice' : 'study';
    render();
  }

  function repeatCurrentWord(): void {
    state.phase = 'question';
    state.hadMistake = false;
    state.disabledChoiceIds = [];
    state.typingValue = '';
    state.screen = state.mode === 'typing' ? 'practice' : 'study';
    render();
  }

  function handleChoice(choiceId: string): void {
    const question = state.questions[state.questionIndex];
    if (!question || state.phase === 'correct') return;
    if (choiceId === question.answerId) {
      recordCorrectAnswer();
      return;
    }
    if (!state.disabledChoiceIds.includes(choiceId)) {
      state.disabledChoiceIds.push(choiceId);
    }
    state.hadMistake = true;
    render();
  }

  function handleTypingCheck(): void {
    const question = state.questions[state.questionIndex];
    if (!question?.acceptedAnswers || state.phase === 'correct') return;
    const correct = question.acceptedAnswers.some((target) =>
      isTypingAnswerCorrect(state.typingValue, target),
    );
    if (correct) {
      recordCorrectAnswer();
      return;
    }
    state.hadMistake = true;
    render();
  }

  function handleSpeak(contentId: string): void {
    if (!speech.speak(contentId)) {
      state.speechNotice = true;
      render();
    }
  }

  function renderHome(): string {
    const dueKeys = getDueContentKeys(state.progress, now());
    const masteredWords = WORD_ENTRIES.filter(
      (word) =>
        (state.progress.cards[word.id]?.correctReviews ?? 0) >= 1,
    ).length;
    const nextIndex = getNextLearningIndex(state.progress);
    const nextWord = nextIndex >= 0 ? WORD_ENTRIES[nextIndex] : WORD_ENTRIES[0];
    const previewWords = suggestedWords(3);
    const today = new Intl.DateTimeFormat('zh-CN', {
      month: 'long',
      day: 'numeric',
    }).format(now());

    return `
      <div class="home-page" data-screen="home">
        <header class="site-header">
          <a class="wordmark" href="#" data-action="go-home" aria-label="MOMO 日语记忆所首页">
            <span class="wordmark-mark">M</span>
            <span>MOMO 日语记忆所</span>
          </a>
          <div class="header-actions">
            <span class="today-label">${today}</span>
            <button class="ghost-button" type="button" data-action="open-cookbook">
              ${bookIcon()}
              <span>记忆册</span>
            </button>
          </div>
        </header>

        <main class="home-main">
          <section class="home-hero">
            <div class="hero-copy">
              <span class="eyebrow-sticker">按顺序学习 · 不限时间 · 不限数量</span>
              <h1>
                <span>学会一个，</span>
                <span class="pink-title">就继续下一个。</span>
              </h1>
              <p class="hero-description">
                默认从第 1 个词开始按顺序学，答对就自动前进。也可以随时选一个主题，先学自己最想记的词。
              </p>
              <div class="hero-actions">
                <button class="primary-button" type="button" data-action="start-sequence">
                  <span>按顺序学习 · ${nextIndex >= 0 ? `第 ${nextWord.number} 个` : '从头复习'}</span>
                  ${arrowIcon()}
                </button>
                <button class="secondary-button sentence-button" type="button" data-action="start-sentence">
                  <span>学习 10 个短句</span>
                </button>
                <button class="secondary-button" type="button" data-action="start-typing">
                  ${pencilIcon()}
                  <span>练习中译日</span>
                </button>
              </div>
              <div class="topic-picker" aria-label="选择主要学习的主题">
                <span>我想先学：</span>
                ${RECIPE_GROUPS.map((group) => {
                  const progress = getGroupProgress(
                    state.progress,
                    group.id,
                    now(),
                  );
                  return `
                    <button
                      class="topic-button"
                      type="button"
                      data-action="start-topic"
                      data-topic-id="${group.id}"
                    >
                      <span>${group.name}</span>
                      <small>${progress.masteredWords}/${progress.totalWords}</small>
                    </button>`;
                }).join('')}
              </div>
              <ol class="method-strip" aria-label="学习步骤">
                <li><b>01</b><span>看卡听音</span></li>
                <li><b>02</b><span>合上答案</span></li>
                <li><b>03</b><span>错题再见</span></li>
              </ol>
            </div>

            <div class="hero-collage" aria-label="本组建议记忆的词汇">
              <div class="mascot-scene">
                ${mascotIllustration()}
                <div class="mascot-bubble">
                  <strong>先用声音抓住它</strong>
                  <span>听到熟，再开口，再来回忆。</span>
                </div>
              </div>
              <div class="word-stickers">
                ${previewWords
                  .map(
                    (word, index) => `
                      <article class="word-sticker word-sticker-${index + 1}">
                        <span class="sticker-index">${String(word.number).padStart(2, '0')}</span>
                        <div>
                          <strong>${escapeHtml(word.japanese)}</strong>
                          <small>${escapeHtml(word.reading)}</small>
                          <span>${escapeHtml(word.chinese)}</span>
                        </div>
                        ${renderAudioButton(word.id, '听')}
                      </article>`,
                  )
                  .join('')}
              </div>
            </div>
          </section>

          <section class="home-dashboard" aria-label="学习概况">
            <div class="dashboard-stat">
              <span>已经学会</span>
              <strong>${masteredWords}<small> / 70</small></strong>
            </div>
            <div class="dashboard-stat">
              <span>待复习</span>
              <strong>${dueKeys.length}</strong>
            </div>
            <div class="dashboard-stat">
              <span>下一个</span>
              <strong>${nextIndex >= 0 ? nextWord.number : '复习'}</strong>
            </div>
            <div class="dashboard-note">
              <span>按词条顺序学习</span>
              <span>学会即可继续</span>
              <span>主题可自由选择</span>
            </div>
            <button class="ink-link" type="button" data-action="reset-progress">清空本机进度</button>
          </section>
        </main>
      </div>`;
  }

  function renderStudy(): string {
    const card = state.memoryCards[state.memoryIndex];
    if (!card) return renderPractice();
    const currentQuestion = state.questions[state.questionIndex];
    const group = RECIPE_GROUPS.find(
      (entry) => entry.id === currentQuestion?.groupId,
    );
    const isSentenceCard = 'sentenceId' in card;
    const audioId = isSentenceCard ? card.sentenceId : card.wordId;

    return `
      <div class="task-page study-page" data-screen="study">
        <header class="task-header">
          <button class="ghost-button" type="button" data-action="go-home">退出</button>
          <div class="step-counter">
            <span>${isSentenceCard ? '短句热身' : '记忆热身'}</span>
            <div class="stamp-dots" aria-label="记忆卡进度">
              ${state.memoryCards
                .map(
                  (_, index) =>
                    `<i class="${index <= state.memoryIndex ? 'is-filled' : ''}"></i>`,
                )
                .join('')}
            </div>
            <strong>${state.memoryIndex + 1} / ${state.memoryCards.length}</strong>
          </div>
          <span class="header-note">${isSentenceCard ? '短句学习' : group?.name ?? '顺序学习'}</span>
        </header>

        <main class="memory-stage">
          ${
            state.speechNotice
              ? '<p class="audio-error" role="status">这一段发音暂时无法播放，请先按假名读一遍。</p>'
              : ''
          }
          <div class="mascot-corner">
            ${miniMascot()}
            <p>先造一条只有你懂的记忆小路。</p>
          </div>
          <article class="memory-card ${isSentenceCard ? 'sentence-memory-card' : ''}">
            <span class="paper-tape">记 忆 卡</span>
            <span class="memory-number">${String(state.memoryIndex + 1).padStart(2, '0')}</span>
            ${isSentenceCard ? '<span class="memory-context">整句 · 先听再跟读</span>' : ''}
            <p class="memory-japanese">${escapeHtml(card.japanese)}</p>
            <p class="memory-reading">${escapeHtml(card.reading)}</p>
            <p class="memory-chinese">${escapeHtml(card.chinese)}</p>
            ${renderAudioButton(audioId, '听日语女声')}
            ${
              isSentenceCard
                ? `<div class="mnemonic-box sentence-guide">
                    <span class="mnemonic-label">句子记忆法</span>
                    <p>先听完整句，再按假名分成小段跟读两遍。最后只看中文，试着把整句说出来。</p>
                  </div>`
                : `<div class="mnemonic-box">
                    <span class="mnemonic-label">记忆钩子</span>
                    <p>${escapeHtml(card.mnemonic)}</p>
                  </div>`
            }
          </article>
          <div class="study-actions">
            <button class="primary-button wide-button" type="button" data-action="next-study">
              <span>开始回忆</span>
              ${arrowIcon()}
            </button>
            <p>看一眼 → 想画面 → 听一遍，然后马上接受挑战。</p>
          </div>
        </main>
      </div>`;
  }

  function renderChoiceQuestion(
    question: Question,
    disabledChoiceIds: string[],
  ): string {
    return `
      <div class="question-block">
        <div class="question-meta">
          <span>${questionTypeLabel(question.type)}</span>
          ${renderAudioButton(question.answerId, '听发音')}
        </div>
        <p class="question-prompt">${escapeHtml(question.prompt)}</p>
        ${
          question.promptReading
            ? `<p class="question-reading">${escapeHtml(question.promptReading)}</p>`
            : ''
        }
        <div class="choice-grid" role="group" aria-label="选项">
          ${question.choices
            .map(
              (choice, index) => `
                <button
                  class="choice-button"
                  type="button"
                  data-action="answer"
                  data-choice-id="${escapeHtml(choice.id)}"
                  ${disabledChoiceIds.includes(choice.id) ? 'disabled' : ''}
                >
                  <span class="choice-letter">${CHOICE_LETTERS[index]}</span>
                  <span>${escapeHtml(choice.label)}</span>
                </button>`,
            )
            .join('')}
        </div>
      </div>`;
  }

  function renderTypingQuestion(
    question: Question,
    value: string,
    completed: boolean,
  ): string {
    return `
      <div class="question-block typing-question">
        <div class="question-meta">
          <span>${questionTypeLabel(question.type)}</span>
          <span class="typing-tip">输入日语汉字或假名</span>
        </div>
        <p class="question-prompt">${escapeHtml(question.prompt)}</p>
        <label class="typing-label" for="typing-answer">写出对应的日语</label>
        <input
          id="typing-answer"
          class="typing-input"
          data-content-key="${escapeHtml(question.answerId)}"
          type="text"
          lang="ja"
          inputmode="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="在这里写"
          value="${escapeHtml(value)}"
          ${completed ? 'disabled' : ''}
        />
        ${
          completed
            ? ''
            : `<button class="check-button" type="button" data-action="check-typing">
                检查答案
              </button>`
        }
        <p class="input-help">汉字或假名都可以；空格和句末标点不影响判断。</p>
      </div>`;
  }

  function renderPractice(): string {
    const question = state.questions[state.questionIndex];
    if (!question) return renderHome();
    const isLastQuestion = state.questionIndex >= state.questions.length - 1;
    const group = RECIPE_GROUPS.find(
      (entry) => entry.id === question.groupId,
    );
    const word = wordForQuestion(question);
    const sentence = sentenceForQuestion(question);
    const progressPercent =
      ((state.questionIndex + (state.phase === 'correct' ? 1 : 0)) /
        state.questions.length) *
      100;
    const wrongFeedback =
      state.hadMistake && state.phase === 'question'
        ? `<div class="feedback feedback-wrong" role="status">
            <strong>差一点，再看这里</strong>
            <span>${escapeHtml(question.hint)}</span>
          </div>`
        : '';
    const correctFeedback =
      state.phase === 'correct'
        ? `<div class="feedback feedback-correct" role="status">
            <span class="stamp-badge">${starIcon()} 记忆贴纸 +1</span>
            <strong>${question.type === 'typing' ? '写对了！' : '答对了！'}</strong>
            <p>${escapeHtml(
              word?.chinese ??
                sentence?.chinese ??
                question.promptReading ??
                '',
            )}</p>
            ${
              word
                ? `<p class="correct-mnemonic">${escapeHtml(
                    WORD_MNEMONICS[word.id],
                  )}</p>`
                : ''
            }
            ${renderAudioButton(question.answerId, '再听一遍')}
            ${
              state.hadMistake
                ? `<button class="secondary-button retry-button" type="button" data-action="retry-current">
                    ${state.mode === 'sentence' ? '再学一次这句' : '再学一次这个词'}
                  </button>`
                : ''
            }
            <button class="primary-button continue-button" type="button" data-action="continue">
              <span>${
                isLastQuestion
                  ? '完成本轮'
                  : state.mode === 'typing'
                    ? '继续'
                    : state.mode === 'sentence'
                      ? '继续下一句'
                      : '继续下一个词'
              }</span>
              ${arrowIcon()}
            </button>
          </div>`
        : '';

    return `
      <div class="task-page practice-page" data-screen="practice">
        <header class="task-header">
          <button class="ghost-button" type="button" data-action="go-home">退出</button>
          <div class="quiz-progress">
            <span>${state.mode === 'typing' ? '中译日专项' : state.mode === 'sentence' ? '短句学习' : group?.name}</span>
            <div class="progress-track"><i style="width:${progressPercent}%"></i></div>
          </div>
          <strong>${state.questionIndex + 1} / ${state.questions.length}</strong>
        </header>

        <main class="quiz-stage">
          ${
            state.speechNotice
              ? '<p class="audio-error" role="status">这一段发音暂时无法播放，请先按假名读一遍。</p>'
              : ''
          }
          <div class="quiz-topline">
            <span class="sticker-count">${starIcon()} 本轮 ${state.questionIndex + (state.phase === 'correct' ? 1 : 0)}</span>
            <span>${state.mode === 'typing' ? '看中文，写日语' : state.mode === 'sentence' ? '整句理解与默写' : '先回忆，再看答案'}</span>
          </div>
          <section class="quiz-card">
            ${
              question.type === 'typing'
                ? renderTypingQuestion(
                    question,
                    state.typingValue,
                    state.phase === 'correct',
                  )
                : renderChoiceQuestion(question, state.disabledChoiceIds)
            }
            ${wrongFeedback}
            ${correctFeedback}
          </section>
        </main>
      </div>`;
  }

  function renderCookbook(): string {
    const dueIds = new Set(getDueContentKeys(state.progress, now()));
    return `
      <div class="notebook-page" data-screen="cookbook">
        <header class="site-header">
          <div class="wordmark">
            <span class="wordmark-mark">M</span>
            <span>MOMO 的日语记忆册</span>
          </div>
          <button class="ghost-button" type="button" data-action="go-home">回到首页</button>
        </header>
        <main class="notebook-main">
          <div class="notebook-title">
            <span class="eyebrow-sticker">70 个词 · 10 句话</span>
            <h1>把难记的词，贴上声音和画面。</h1>
            <p>每个主题都能点开听发音。带粉色“待复习”贴纸的词，会优先回到下次任务。</p>
          </div>
          <div class="binder-list">
            ${RECIPE_GROUPS.map((group, index) => {
              const words = getWordsForGroup(group.id);
              const progress = getGroupProgress(
                state.progress,
                group.id,
                now(),
              );
              return `
                <details class="binder-card" style="--group-color:${group.color}">
                  <summary>
                    <span class="binder-number">${String(index + 1).padStart(2, '0')}</span>
                    <span class="binder-title">
                      <strong>${group.name}</strong>
                      <small>${group.description}</small>
                    </span>
                    <span class="binder-progress">${progress.practicedWords}/${words.length}</span>
                  </summary>
                  <div class="word-grid">
                    ${words
                      .map(
                        (word) => `
                          <article class="word-row ${dueIds.has(word.id) ? 'is-due' : ''}">
                            <span class="word-row-number">${word.number}</span>
                            <div>
                              <strong>${escapeHtml(word.japanese)}</strong>
                              <small>${escapeHtml(word.reading)}</small>
                              <p>${escapeHtml(word.chinese)}</p>
                            </div>
                            ${renderAudioButton(word.id, '听')}
                          </article>`,
                      )
                      .join('')}
                  </div>
                </details>`;
            }).join('')}
          </div>
        </main>
      </div>`;
  }

  function renderSummary(): string {
    const dueKeys = getDueContentKeys(state.progress, now());
    const masteredWords = WORD_ENTRIES.filter(
      (word) =>
        (state.progress.cards[word.id]?.correctReviews ?? 0) >= 1,
    ).length;
    const nextIndex = getNextLearningIndex(state.progress);
    const nextWord = nextIndex >= 0 ? WORD_ENTRIES[nextIndex] : undefined;
    const masteredSentences = SENTENCE_ENTRIES.filter(
      (sentence) =>
        (state.progress.cards[sentence.id]?.correctReviews ?? 0) >= 1,
    ).length;
    const summaryHeading =
      state.mode === 'sentence'
        ? '短句学习完成'
        : nextWord
          ? '可以继续往下学了'
          : '70 个词都见过啦';
    const actionLabel =
      state.mode === 'typing'
        ? '再写一组'
        : state.mode === 'sentence'
          ? '复习全部短句'
        : nextWord
          ? `继续按顺序学 · 第 ${nextWord.number} 个`
          : '再复习一轮';

    return `
      <div class="summary-page" data-screen="summary">
        <main class="summary-sheet">
          <span class="paper-tape">LEARNING STICKERS</span>
          <div class="summary-mascot">${miniMascot()}</div>
          <p class="eyebrow-sticker">${state.mode === 'sentence' ? '10 句完成' : '本轮完成'}</p>
          <h1>${summaryHeading}</h1>
          <p class="summary-copy">
            ${
              state.mode === 'sentence'
                ? `你完整练了 ${state.questions.length} 个 PDF 短句，其中 ${state.correctFirstTry} 句首次答对。`
                : `你练习了 ${state.questions.length} 个词，其中 ${state.correctFirstTry} 个首次答对。`
            }
            已经学会的内容会进入间隔复习，没有一次答对的会继续出现。
          </p>
          <div class="summary-stamps">
            <div><strong>${state.mode === 'sentence' ? masteredSentences : masteredWords}</strong><span>${state.mode === 'sentence' ? '已学短句' : '累计学会'}</span></div>
            <div><strong>${state.correctFirstTry}</strong><span>一次答对</span></div>
            <div><strong>${dueKeys.length}</strong><span>待再见</span></div>
          </div>
          <div class="summary-actions">
            <button class="primary-button" type="button" data-action="go-home">
              <span>回到记忆所</span>
              ${arrowIcon()}
            </button>
            <button class="secondary-button" type="button" data-action="${
              state.mode === 'typing'
                ? 'start-typing'
                : state.mode === 'sentence'
                  ? 'start-sentence'
                  : 'start-sequence'
            }">
              ${actionLabel}
            </button>
          </div>
        </main>
      </div>`;
  }

  function render(): void {
    if (state.screen === 'home') root.innerHTML = renderHome();
    else if (state.screen === 'study') root.innerHTML = renderStudy();
    else if (state.screen === 'practice') root.innerHTML = renderPractice();
    else if (state.screen === 'cookbook') root.innerHTML = renderCookbook();
    else root.innerHTML = renderSummary();

    if (
      state.screen === 'practice' &&
      state.phase === 'question' &&
      state.questions[state.questionIndex]?.type === 'typing'
    ) {
      root.querySelector<HTMLInputElement>('.typing-input')?.focus();
    }
  }

  function speakFromElement(element: HTMLElement): void {
    const contentId = element.dataset.contentId;
    if (contentId) handleSpeak(contentId);
  }

  function onClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const actionElement = target?.closest<HTMLElement>('[data-action]');
    if (!actionElement) return;
    const action = actionElement.dataset.action;

    if (action === 'start-sequence') startLearning('sequence');
    else if (action === 'start-sentence') startLearning('sentence');
    else if (action === 'start-topic') {
      const topicId = actionElement.dataset.topicId as GroupId | undefined;
      if (topicId) startLearning('topic', topicId);
    } else if (action === 'start-typing') startLearning('typing');
    else if (action === 'next-study') nextMemoryCard();
    else if (action === 'open-cookbook') {
      state.screen = 'cookbook';
      render();
    } else if (action === 'go-home') {
      state.screen = 'home';
      render();
    } else if (action === 'continue') continuePractice();
    else if (action === 'retry-current') repeatCurrentWord();
    else if (action === 'speak') speakFromElement(actionElement);
    else if (action === 'check-typing') handleTypingCheck();
    else if (action === 'answer') {
      const choiceId = actionElement.dataset.choiceId;
      if (choiceId) handleChoice(choiceId);
    } else if (action === 'reset-progress') {
      if (window.confirm('要清空这台设备上的全部记忆进度吗？')) {
        state.progress = resetProgress();
        persist();
        render();
      }
    }
  }

  function onInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    if (target?.classList.contains('typing-input')) {
      state.typingValue = target.value;
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.isComposing || event.key !== 'Enter') return;
    const target = event.target as HTMLInputElement | null;
    if (target?.classList.contains('typing-input')) {
      event.preventDefault();
      handleTypingCheck();
    }
  }

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('keydown', onKeyDown);
  render();

  return {
    destroy() {
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      root.removeEventListener('keydown', onKeyDown);
    },
  };
}
