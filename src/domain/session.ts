import {
  SENTENCE_ENTRIES,
  WORD_ENTRIES,
  getSentencesForGroup,
  getWordsForGroup,
  type GroupId,
  type SentenceEntry,
  type WordEntry,
} from '../data/content';
import { WORD_MNEMONICS } from '../data/mnemonics';

export type QuestionType =
  | 'ja-to-cn'
  | 'cn-to-ja'
  | 'kana'
  | 'sentence'
  | 'audio'
  | 'typing';

export interface QuestionChoice {
  id: string;
  label: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  promptReading?: string;
  audioText: string;
  hint: string;
  choices: QuestionChoice[];
  answerId: string;
  answerText?: string;
  acceptedAnswers?: string[];
  contentIds: number[];
  groupId: GroupId;
}

export interface DailySessionOptions {
  now: Date;
  seed: number;
  preferredGroupId: GroupId;
  dueContentIds: string[];
}

export interface MemoryCard {
  wordId: string;
  japanese: string;
  reading: string;
  chinese: string;
  mnemonic: string;
}

type Source = WordEntry | SentenceEntry;

const QUESTION_TYPES: QuestionType[] = [
  'ja-to-cn',
  'cn-to-ja',
  'kana',
  'sentence',
  'audio',
  'typing',
  'cn-to-ja',
  'kana',
];

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function isWord(source: Source): source is WordEntry {
  return 'number' in source;
}

function uniqueLabels(
  sources: Source[],
  labelFor: (source: Source) => string,
  answerLabel: string,
): string[] {
  const labels: string[] = [];
  for (const source of sources) {
    const label = labelFor(source);
    if (label !== answerLabel && !labels.includes(label)) {
      labels.push(label);
    }
    if (labels.length === 3) break;
  }
  return labels;
}

function buildChoices(
  answer: Source,
  type: QuestionType,
  random: () => number,
): QuestionChoice[] {
  const labelFor = (source: Source): string => {
    if (type === 'kana') return source.reading;
    if (type === 'cn-to-ja' || type === 'sentence') return source.japanese;
    return source.chinese;
  };

  const answerLabel = labelFor(answer);
  const allSources: Source[] =
    type === 'sentence' ? SENTENCE_ENTRIES : WORD_ENTRIES;
  const distractors = uniqueLabels(
    shuffle(allSources, random),
    labelFor,
    answerLabel,
  );

  return shuffle(
    [
      { id: answer.id, label: answerLabel },
      ...distractors.map((label, index) => ({
        id: `choice-${type}-${index}-${label}`,
        label,
      })),
    ],
    random,
  );
}

function hintFor(answer: Source, type: QuestionType): string {
  if (type === 'typing') {
    return `读音提示：${answer.reading}`;
  }
  if (type === 'kana') {
    return `听一听，再找带有“${answer.reading}”的选项。`;
  }
  if (type === 'sentence') {
    return `想一想句子里有没有“${answer.reading}”。`;
  }
  return `这个说法读作“${answer.reading}”，意思是“${answer.chinese}”。`;
}

function normalizeTyping(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[。．.！!？?、,，]/g, '');
}

function answerVariants(target: string): string[] {
  const variants = new Set([target]);
  const optionalMatch = target.match(/^（お）(.*)$/);
  if (optionalMatch) {
    variants.add(`お${optionalMatch[1]}`);
    variants.add(optionalMatch[1]);
  }
  if (target === '……さん') variants.add('さん');
  if (target === '……人') variants.add('人');

  const numberReadings: Record<string, string[]> = {
    四: ['し', 'よん'],
    七: ['しち', 'なな'],
    九: ['く', 'きゅう'],
  };
  for (const reading of numberReadings[target] ?? []) {
    variants.add(reading);
  }

  return [...variants];
}

function acceptedAnswersFor(source: Source): string[] {
  return [
    ...new Set([
      ...answerVariants(source.japanese),
      ...answerVariants(source.reading),
      ...source.reading.split('／'),
    ]),
  ];
}

export function isTypingAnswerCorrect(input: string, target: string): boolean {
  const normalizedInput = normalizeTyping(input);
  return answerVariants(target).some(
    (candidate) => normalizeTyping(candidate) === normalizedInput,
  );
}

function createQuestion(
  type: QuestionType,
  source: Source,
  random: () => number,
  seed: number,
  index: number,
): Question {
  let prompt = source.japanese;
  if (type === 'cn-to-ja' || type === 'sentence' || type === 'typing') {
    prompt = source.chinese;
  } else if (type === 'audio') {
    prompt = '听一听，选出对应的中文意思';
  }

  return {
    id: `${seed}-${index}-${type}-${source.id}`,
    type,
    prompt,
    promptReading:
      type === 'ja-to-cn' || type === 'audio' ? source.reading : undefined,
    audioText: source.japanese,
    hint: hintFor(source, type),
    choices: type === 'typing' ? [] : buildChoices(source, type, random),
    answerId: source.id,
    answerText: type === 'typing' ? source.japanese : undefined,
    acceptedAnswers: type === 'typing' ? acceptedAnswersFor(source) : undefined,
    contentIds: isWord(source) ? [source.number] : [],
    groupId: source.groupId,
  };
}

export function createTypingSession(options: {
  now: Date;
  seed: number;
  dueContentIds: string[];
}): Question[] {
  const random = mulberry32(options.seed);
  const dueIds = new Set(options.dueContentIds);
  const dueWords = WORD_ENTRIES.filter((word) => dueIds.has(word.id));
  const otherWords = WORD_ENTRIES.filter((word) => !dueIds.has(word.id));
  const dueSentences = SENTENCE_ENTRIES.filter((sentence) =>
    dueIds.has(sentence.id),
  );
  const otherSentences = SENTENCE_ENTRIES.filter(
    (sentence) => !dueIds.has(sentence.id),
  );
  const words = [...dueWords, ...shuffle(otherWords, random)].slice(0, 4);
  const sentences = [...dueSentences, ...shuffle(otherSentences, random)].slice(
    0,
    2,
  );

  return [...words, ...sentences].map((source, index) =>
    createQuestion('typing', source, random, options.seed, index),
  );
}

export function createMemoryCards(
  questions: Question[],
  limit = 3,
): MemoryCard[] {
  const wordNumbers = Array.from(
    new Set(questions.flatMap((question) => question.contentIds)),
  ).slice(0, limit);

  return wordNumbers.map((number) => {
    const word = WORD_ENTRIES[number - 1];
    return {
      wordId: word.id,
      japanese: word.japanese,
      reading: word.reading,
      chinese: word.chinese,
      mnemonic: WORD_MNEMONICS[word.id],
    };
  });
}

export function createDailySession(options: DailySessionOptions): Question[] {
  const random = mulberry32(options.seed);
  const dueIds = new Set(options.dueContentIds);
  const preferredWords = getWordsForGroup(options.preferredGroupId);
  const preferredSentences = getSentencesForGroup(options.preferredGroupId);

  const duePreferred = preferredWords.filter((word) => dueIds.has(word.id));
  const dueOther = WORD_ENTRIES.filter(
    (word) => dueIds.has(word.id) && word.groupId !== options.preferredGroupId,
  );
  const preferredRemaining = preferredWords.filter(
    (word) => !dueIds.has(word.id),
  );
  const globalRemaining = WORD_ENTRIES.filter(
    (word) =>
      word.groupId !== options.preferredGroupId && !dueIds.has(word.id),
  );

  const wordQueue = [
    ...duePreferred,
    ...dueOther,
    ...shuffle(preferredRemaining, random),
    ...shuffle(globalRemaining, random),
  ].filter(
    (word, index, words) =>
      words.findIndex((candidate) => candidate.id === word.id) === index,
  );

  const sentenceQueue = [
    ...shuffle(preferredSentences, random),
    ...shuffle(
      SENTENCE_ENTRIES.filter(
        (sentence) => sentence.groupId !== options.preferredGroupId,
      ),
      random,
    ),
  ];

  let wordIndex = 0;
  let sentenceIndex = 0;

  return QUESTION_TYPES.map((type, index) => {
    if (type === 'sentence') {
      const sentence = sentenceQueue[sentenceIndex];
      sentenceIndex += 1;
      return createQuestion(type, sentence, random, options.seed, index);
    }

    const word = wordQueue[wordIndex];
    wordIndex += 1;
    return createQuestion(type, word, random, options.seed, index);
  });
}
