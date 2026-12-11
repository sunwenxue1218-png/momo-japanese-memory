import {
  RECIPE_GROUPS,
  SENTENCE_ENTRIES,
  WORD_ENTRIES,
  getWordsForGroup,
  type GroupId,
} from '../data/content';
import {
  getDueContentKeys,
  getGroupProgress,
  rateContent,
  recordSession,
  resetProgress,
  type ProgressState,
} from '../domain/progress';
import {
  createDailySession,
  createTypingSession,
  isTypingAnswerCorrect,
  type Question,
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

type Screen = 'home' | 'practice' | 'cookbook' | 'summary';
type PracticeMode = 'daily' | 'typing';

interface AppState {
  screen: Screen;
  progress: ProgressState;
  questions: Question[];
  questionIndex: number;
  phase: 'question' | 'correct';
  typingValue: string;
  hadMistake: boolean;
  disabledChoiceIds: string[];
  correctFirstTry: number;
  mode: PracticeMode;
  sessionGroupId: GroupId;
  newlyUnlockedGroup?: GroupId;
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

function potIllustration(filled = 0, total = 8): string {
  const ingredients = Array.from({ length: total }, (_, index) => {
    const x = 74 + (index % 4) * 24;
    const y = 119 + Math.floor(index / 4) * 17;
    return `<circle class="pot-ingredient ${index < filled ? 'is-filled' : ''}" cx="${x}" cy="${y}" r="7" />`;
  }).join('');

  return `
    <svg class="pot-illustration" viewBox="0 0 210 180" role="img" aria-label="小锅里有 ${filled} / ${total} 份食材">
      <path class="steam steam-one" d="M74 68c-13-17 12-24 1-42" />
      <path class="steam steam-two" d="M103 61c-13-17 12-24 1-42" />
      <path class="steam steam-three" d="M132 68c-13-17 12-24 1-42" />
      <path class="pot-rim" d="M35 91h140v16c0 43-29 61-70 61S35 150 35 107V91Z" />
      <path class="pot-body" d="M47 106h116v5c0 32-23 45-58 45s-58-13-58-45v-5Z" />
      <path class="pot-handle" d="M35 103H21c-10 0-10 22 0 22h17M175 103h14c10 0 10 22 0 22h-17" />
      ${ingredients}
      <path class="pot-smile" d="M91 137c9 3 19 3 28 0" />
    </svg>`;
}

function defaultStorage(): StorageLike {
  return window.localStorage;
}

function renderChoiceQuestion(
  question: Question,
  disabledChoiceIds: string[],
): string {
  return `
    <div class="question-card" data-question-type="${question.type}">
      <p class="eyebrow">${question.type === 'audio' ? '听一听' : question.type === 'sentence' ? '把句子对上号' : '选出正确答案'}</p>
      ${
        question.type === 'audio'
          ? `
            <button class="listen-button" type="button" data-action="speak">
              ${speakerIcon()}
              <span>播放日语</span>
            </button>
          `
          : ''
      }
      <p class="question-prompt">${escapeHtml(question.prompt)}</p>
      ${
        question.promptReading
          ? `<p class="question-reading">${escapeHtml(question.promptReading)}</p>`
          : ''
      }
      ${
        question.type === 'ja-to-cn'
          ? `<p class="prompt-note">中文意思是什么？</p>`
          : ''
      }
    </div>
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
            </button>
          `,
        )
        .join('')}
    </div>`;
}

function renderTypingQuestion(question: Question, value: string): string {
  return `
    <div class="question-card typing-card" data-question-type="typing">
      <p class="eyebrow">看中文，写出日语</p>
      <p class="question-prompt">${escapeHtml(question.prompt)}</p>
      <label class="typing-label" for="typing-answer">在下面写下日语</label>
      <input
        id="typing-answer"
        class="typing-input"
        data-content-key="${escapeHtml(question.answerId)}"
        type="text"
        lang="ja"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="在这里输入"
        value="${escapeHtml(value)}"
      />
      <button class="check-button" type="button" data-action="check-typing">
        检查我的答案
      </button>
      <p class="input-help">可以写汉字或假名；句末标点和空格不会影响判断。</p>
    </div>`;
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

  const firstOpenGroup =
    RECIPE_GROUPS.find(
      (group) =>
        !getGroupProgress(
          loadProgress(storage, STORAGE_KEY),
          group.id,
          now(),
        ).unlocked,
    )?.id ?? RECIPE_GROUPS[0].id;

  const state: AppState = {
    screen: 'home',
    progress: loadProgress(storage, STORAGE_KEY),
    questions: [],
    questionIndex: 0,
    phase: 'question',
    typingValue: '',
    hadMistake: false,
    disabledChoiceIds: [],
    correctFirstTry: 0,
    mode: 'daily',
    sessionGroupId: firstOpenGroup,
    speechNotice: false,
  };

  function persist(): void {
    try {
      saveProgress(storage, STORAGE_KEY, state.progress);
    } catch {
      // The app remains usable when storage is unavailable.
    }
  }

  function currentGroup(): GroupId {
    const openGroup = RECIPE_GROUPS.find(
      (group) =>
        !getGroupProgress(state.progress, group.id, now()).unlocked,
    );
    if (openGroup) return openGroup.id;
    return [...RECIPE_GROUPS].sort(
      (left, right) =>
        state.progress.groupSessions[left.id] -
        state.progress.groupSessions[right.id],
    )[0].id;
  }

  function startPractice(mode: PracticeMode): void {
    sessionOrdinal += 1;
    const questionSeed = seed() + sessionOrdinal;
    const dueContentIds = getDueContentKeys(state.progress, now());
    state.sessionGroupId = currentGroup();
    state.questions =
      mode === 'daily'
        ? createDailySession({
            now: now(),
            seed: questionSeed,
            preferredGroupId: state.sessionGroupId,
            dueContentIds,
          })
        : createTypingSession({
            now: now(),
            seed: questionSeed,
            dueContentIds,
          });
    state.mode = mode;
    state.screen = 'practice';
    state.questionIndex = 0;
    state.phase = 'question';
    state.typingValue = '';
    state.hadMistake = false;
    state.disabledChoiceIds = [];
    state.correctFirstTry = 0;
    state.newlyUnlockedGroup = undefined;
    state.speechNotice = false;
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
    const groupBefore = getGroupProgress(
      state.progress,
      state.sessionGroupId,
      now(),
    ).unlocked;
    state.progress = recordSession(
      state.progress,
      state.sessionGroupId,
      Array.from(new Set(state.questions.map((question) => question.type))),
      now(),
    );
    const groupAfter = getGroupProgress(
      state.progress,
      state.sessionGroupId,
      now(),
    ).unlocked;
    state.newlyUnlockedGroup =
      !groupBefore && groupAfter ? state.sessionGroupId : undefined;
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
    state.phase = 'question';
    state.typingValue = '';
    state.hadMistake = false;
    state.disabledChoiceIds = [];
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

  function handleSpeak(): void {
    const question = state.questions[state.questionIndex];
    if (!question) return;
    if (!speech.speak(question.audioText)) {
      state.speechNotice = true;
      render();
    }
  }

  function renderHome(): string {
    const dueKeys = getDueContentKeys(state.progress, now());
    const practicedWords = WORD_ENTRIES.filter(
      (word) => state.progress.cards[word.id]?.reps > 0,
    ).length;
    const unlocked = RECIPE_GROUPS.filter(
      (group) => getGroupProgress(state.progress, group.id, now()).unlocked,
    ).length;
    const today = new Intl.DateTimeFormat('zh-CN', {
      month: 'long',
      day: 'numeric',
    }).format(now());

    return `
      <div class="app-shell" data-screen="home">
        <header class="topbar">
          <div>
            <p class="brand">一一の日语小厨房</p>
            <p class="date-line">${today} · 学一点，做一道</p>
          </div>
          <button class="icon-text-button" type="button" data-action="open-cookbook">
            ${bookIcon()}
            <span>食谱册</span>
          </button>
        </header>

        <main>
          <section class="hero-grid">
            <div class="hero-copy">
              <p class="eyebrow">今日小锅</p>
              <h1>把今天的日语，<br>煮成一道新菜。</h1>
              <p class="lede">
                8 道小任务，混合听、读、配对和中译日。答错不扣分，再试一次就好。
              </p>
              <div class="hero-actions">
                <button class="primary-button" type="button" data-action="start-daily">
                  <span>开始今天的小任务</span>
                  ${arrowIcon()}
                </button>
                <button class="secondary-button" type="button" data-action="start-typing">
                  ${pencilIcon()}
                  <span>练习中译日</span>
                </button>
              </div>
              <div class="status-row" aria-label="学习概况">
                <span><strong>${practicedWords}</strong> / 70 个词已见面</span>
                <span><strong>${dueKeys.length}</strong> 个等待复习</span>
                <span><strong>${unlocked}</strong> / 4 张食谱</span>
              </div>
            </div>
            <div class="pot-stage">
              ${potIllustration(Math.min(4, practicedWords % 9))}
              <div class="speech-bubble">
                <strong>${practicedWords === 0 ? '先给自己盛第一勺吧。' : '小锅一直温着呢。'}</strong>
                <span>${dueKeys.length ? `有 ${dueKeys.length} 个词在等你。` : '今天没有到期词，先认识新朋友。'}</span>
              </div>
            </div>
          </section>

          <section class="recipe-section" aria-labelledby="recipe-heading">
            <div class="section-heading">
              <div>
                <p class="eyebrow">料理图鉴</p>
                <h2 id="recipe-heading">今天想翻开哪一页？</h2>
              </div>
              <p>每组完成两次练习，就能把食谱收进册子。</p>
            </div>
            <div class="recipe-grid">
              ${RECIPE_GROUPS.map((group, index) => {
                const progress = getGroupProgress(
                  state.progress,
                  group.id,
                  now(),
                );
                const groupWords = getWordsForGroup(group.id);
                return `
                  <article class="recipe-preview recipe-tilt-${index % 3}" style="--recipe-color: ${group.color}">
                    <div class="recipe-tape"></div>
                    <p class="recipe-number">食谱 ${String(index + 1).padStart(2, '0')}</p>
                    <h3>${group.name}</h3>
                    <p>${group.description}</p>
                    <div class="mini-progress">
                      <span style="width:${Math.round((progress.practicedWords / groupWords.length) * 100)}%"></span>
                    </div>
                    <footer>
                      <span>${progress.unlocked ? '已收集' : `${progress.sessions} / 2 次练习`}</span>
                      <span>${progress.practicedWords} / ${groupWords.length}</span>
                    </footer>
                  </article>`;
              }).join('')}
            </div>
          </section>

          <section class="quiet-panel">
            <div>
              <p class="eyebrow">本机存档</p>
              <h2>学习进度只留在这台设备里。</h2>
              <p>不会上传姓名、录音或学习记录。需要重新开始时，可以从这里清空。</p>
            </div>
            <button class="text-button danger-text" type="button" data-action="reset-progress">
              清空本机进度
            </button>
          </section>
        </main>
      </div>`;
  }

  function renderPractice(): string {
    const question = state.questions[state.questionIndex];
    if (!question) return renderHome();
    const group = RECIPE_GROUPS.find(
      (entry) => entry.id === state.sessionGroupId,
    );
    const progressPercent =
      ((state.questionIndex + (state.phase === 'correct' ? 1 : 0)) /
        state.questions.length) *
      100;
    const answeredWrong =
      state.hadMistake && state.phase === 'question'
        ? `<div class="feedback feedback-wrong" role="status">
            <strong>再看一眼</strong>
            <span>${escapeHtml(question.hint)}</span>
          </div>`
        : '';
    const correctFeedback =
      state.phase === 'correct'
        ? `<div class="feedback feedback-correct" role="status">
            <strong>${question.type === 'typing' ? '写对了' : '答对了'}</strong>
            <span>${escapeHtml(question.answerText ?? question.audioText)}</span>
            ${
              question.promptReading
                ? `<small>${escapeHtml(question.promptReading)}</small>`
                : ''
            }
            <button class="primary-button continue-button" type="button" data-action="continue">
              <span>继续</span>
              ${arrowIcon()}
            </button>
          </div>`
        : '';

    return `
      <div class="practice-shell" data-screen="practice">
        <header class="practice-topbar">
          <button class="icon-text-button" type="button" data-action="go-home">退出</button>
          <div class="practice-progress" aria-label="练习进度">
            <span>${state.questionIndex + 1} / ${state.questions.length}</span>
            <div><i style="width:${progressPercent}%"></i></div>
          </div>
          <span class="group-chip">${group?.name ?? '中译日练习'}</span>
        </header>

        <main class="practice-main">
          <p class="practice-kicker">${state.mode === 'typing' ? '中译日专项' : '今日小任务'}</p>
          ${
            state.speechNotice || !speech.canSpeak()
              ? `<p class="speech-fallback">当前设备没有找到日语语音。可以看着假名读音继续练习。</p>`
              : ''
          }
          <section class="practice-card">
            ${
              question.type === 'typing'
                ? renderTypingQuestion(question, state.typingValue)
                : renderChoiceQuestion(question, state.disabledChoiceIds)
            }
            ${answeredWrong}
            ${correctFeedback}
          </section>
        </main>
      </div>`;
  }

  function renderCookbook(): string {
    return `
      <div class="app-shell cookbook-shell" data-screen="cookbook">
        <header class="topbar">
          <div>
            <p class="brand">一一の食谱册</p>
            <p class="date-line">全部内容来自本次第 1～2 课范围表</p>
          </div>
          <button class="icon-text-button" type="button" data-action="go-home">回到小厨房</button>
        </header>
        <main class="cookbook-main">
          <div class="section-heading cookbook-heading">
            <div>
              <p class="eyebrow">70 个词 · 10 句话</p>
              <h1>把生词放回灶台边。</h1>
            </div>
            <p>点开一页就能看日语、假名和中文。带着“待复习”标记的词，会优先回到今日小锅。</p>
          </div>
          <div class="cookbook-list">
            ${RECIPE_GROUPS.map((group, index) => {
              const groupWords = getWordsForGroup(group.id);
              const groupProgress = getGroupProgress(
                state.progress,
                group.id,
                now(),
              );
              return `
                <details class="cookbook-recipe" style="--recipe-color:${group.color}">
                  <summary>
                    <span class="cookbook-index">${String(index + 1).padStart(2, '0')}</span>
                    <span>
                      <strong>${group.name}</strong>
                      <small>${groupProgress.practicedWords} / ${groupWords.length} 个词已见面</small>
                    </span>
                    <span class="recipe-status ${groupProgress.unlocked ? 'is-unlocked' : ''}">
                      ${groupProgress.unlocked ? '已收集' : '收集中'}
                    </span>
                  </summary>
                  <div class="word-list">
                    ${groupWords
                      .map((word) => {
                        const card = state.progress.cards[word.id];
                        const due =
                          card && new Date(card.due).getTime() <= now().getTime();
                        return `
                          <article class="word-row ${card ? 'has-met' : ''}">
                            <span class="word-number">${word.number}</span>
                            <span class="word-japanese">
                              <strong>${escapeHtml(word.japanese)}</strong>
                              <small>${escapeHtml(word.reading)}</small>
                            </span>
                            <span class="word-chinese">${escapeHtml(word.chinese)}</span>
                            ${due ? '<span class="due-badge">待复习</span>' : ''}
                          </article>`;
                      })
                      .join('')}
                  </div>
                  <div class="sentence-list">
                    ${SENTENCE_ENTRIES.filter(
                      (sentence) => sentence.groupId === group.id,
                    )
                      .map(
                        (sentence) => `
                          <p>
                            <span>${escapeHtml(sentence.chinese)}</span>
                            <strong>${escapeHtml(sentence.japanese)}</strong>
                            <small>${escapeHtml(sentence.reading)}</small>
                          </p>`,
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
    const unlockedGroup = state.newlyUnlockedGroup
      ? RECIPE_GROUPS.find((group) => group.id === state.newlyUnlockedGroup)
      : undefined;

    return `
      <div class="summary-shell" data-screen="summary">
        <main class="summary-card">
          ${potIllustration(8, 8)}
          <p class="eyebrow">今天的小厨房开饭了</p>
          <h1>${unlockedGroup ? `收下「${unlockedGroup.name}」！` : '这锅越煮越香了。'}</h1>
          <p class="summary-lede">
            你完成了 ${state.questions.length} 道题，其中 ${state.correctFirstTry} 道一次答对。需要再见面的词已经排进下次复习。
          </p>
          <div class="summary-stats">
            <div><strong>${state.questions.length}</strong><span>完成题目</span></div>
            <div><strong>${state.correctFirstTry}</strong><span>一次答对</span></div>
            <div><strong>${dueKeys.length}</strong><span>之后复习</span></div>
          </div>
          <div class="summary-actions">
            <button class="primary-button" type="button" data-action="go-home">
              <span>回小厨房</span>
              ${arrowIcon()}
            </button>
            <button class="secondary-button" type="button" data-action="${
              state.mode === 'typing' ? 'start-typing' : 'start-daily'
            }">
              再做一${state.mode === 'typing' ? '组' : '锅'}
            </button>
          </div>
        </main>
      </div>`;
  }

  function render(): void {
    if (state.screen === 'home') root.innerHTML = renderHome();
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

  function onClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const actionElement = target?.closest<HTMLElement>('[data-action]');
    if (!actionElement) return;
    const action = actionElement.dataset.action;

    if (action === 'start-daily') startPractice('daily');
    else if (action === 'start-typing') startPractice('typing');
    else if (action === 'open-cookbook') {
      state.screen = 'cookbook';
      render();
    } else if (action === 'go-home') {
      state.screen = 'home';
      render();
    } else if (action === 'continue') continuePractice();
    else if (action === 'speak') handleSpeak();
    else if (action === 'check-typing') handleTypingCheck();
    else if (action === 'answer') {
      const choiceId = actionElement.dataset.choiceId;
      if (choiceId) handleChoice(choiceId);
    } else if (action === 'reset-progress') {
      if (window.confirm('要清空这台设备上的全部学习进度吗？')) {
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
