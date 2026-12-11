export type GroupId = 'introduction' | 'city' | 'weekend' | 'dates';

export interface WordEntry {
  id: string;
  number: number;
  japanese: string;
  reading: string;
  chinese: string;
  groupId: GroupId;
}

export interface SentenceEntry {
  id: string;
  chinese: string;
  japanese: string;
  reading: string;
  groupId: GroupId;
}

export interface RecipeGroup {
  id: GroupId;
  name: string;
  description: string;
  startNumber: number;
  endNumber: number;
  color: string;
}

export const RECIPE_GROUPS: RecipeGroup[] = [
  {
    id: 'introduction',
    name: '自我介绍饭团',
    description: '身份、国家、职业和第一次见面的问候。',
    startNumber: 1,
    endNumber: 18,
    color: '#C66B3D',
  },
  {
    id: 'city',
    name: '城市咖喱',
    description: '生日、爱好、地点和城市里的事物。',
    startNumber: 19,
    endNumber: 36,
    color: '#8B9D83',
  },
  {
    id: 'weekend',
    name: '周末松饼',
    description: '场所、交通、生活用品和食物。',
    startNumber: 37,
    endNumber: 52,
    color: '#C08E3A',
  },
  {
    id: 'dates',
    name: '日期寿司',
    description: '数字 1～10 和 1～10 日的特殊读法。',
    startNumber: 53,
    endNumber: 70,
    color: '#7B8E76',
  },
];

function groupFor(number: number): GroupId {
  if (number <= 18) return 'introduction';
  if (number <= 36) return 'city';
  if (number <= 52) return 'weekend';
  return 'dates';
}

interface WordSeed {
  japanese: string;
  reading: string;
  chinese: string;
}

const WORD_SEEDS: WordSeed[] = [
  { japanese: '私', reading: 'わたし', chinese: '我' },
  { japanese: '（お）名前', reading: 'なまえ', chinese: '姓名' },
  { japanese: '（お）国', reading: 'くに', chinese: '国籍、国家' },
  { japanese: '中国', reading: 'ちゅうごく', chinese: '中国' },
  { japanese: '日本', reading: 'にほん', chinese: '日本' },
  { japanese: 'アメリカ', reading: 'アメリカ', chinese: '美国' },
  { japanese: '高校', reading: 'こうこう', chinese: '高中' },
  { japanese: '大学', reading: 'だいがく', chinese: '大学' },
  { japanese: '（お）仕事', reading: 'しごと', chinese: '工作' },
  { japanese: '学生', reading: 'がくせい', chinese: '学生' },
  { japanese: '先生', reading: 'せんせい', chinese: '老师' },
  { japanese: '教師', reading: 'きょうし', chinese: '教师' },
  { japanese: '会社員', reading: 'かいしゃいん', chinese: '公司职员' },
  {
    japanese: '……さん',
    reading: 'さん',
    chinese: '……先生、……女士、老……、小……',
  },
  { japanese: '……人', reading: 'じん', chinese: '……人' },
  { japanese: 'はじめまして', reading: 'はじめまして', chinese: '初次见面' },
  { japanese: 'こちらこそ', reading: 'こちらこそ', chinese: '彼此彼此' },
  { japanese: 'すみません', reading: 'すみません', chinese: '对不起' },
  { japanese: 'はい', reading: 'はい', chinese: '是' },
  { japanese: 'いいえ', reading: 'いいえ', chinese: '不是' },
  { japanese: '誕生日', reading: 'たんじょうび', chinese: '生日' },
  { japanese: '……月', reading: 'がつ', chinese: '……月' },
  { japanese: '……歳', reading: 'さい', chinese: '……岁' },
  { japanese: 'いつ', reading: 'いつ', chinese: '什么时候' },
  { japanese: '趣味', reading: 'しゅみ', chinese: '爱好' },
  { japanese: 'スポーツ', reading: 'スポーツ', chinese: '运动' },
  { japanese: 'サッカー', reading: 'サッカー', chinese: '足球' },
  { japanese: 'テニス', reading: 'テニス', chinese: '网球' },
  { japanese: '水泳', reading: 'すいえい', chinese: '游泳' },
  { japanese: '映画', reading: 'えいが', chinese: '电影' },
  { japanese: '音楽', reading: 'おんがく', chinese: '音乐' },
  { japanese: '旅行', reading: 'りょこう', chinese: '旅行' },
  { japanese: '料理', reading: 'りょうり', chinese: '烹饪' },
  { japanese: 'ここ', reading: 'ここ', chinese: '这里/这边' },
  { japanese: 'そこ', reading: 'そこ', chinese: '那里/那边（比较近）' },
  { japanese: 'あそこ', reading: 'あそこ', chinese: '那里/那边（比较远）' },
  { japanese: 'どこ', reading: 'どこ', chinese: '哪里/哪边' },
  {
    japanese: 'エスカレーター',
    reading: 'エスカレーター',
    chinese: '电动扶梯',
  },
  { japanese: 'エレベーター', reading: 'エレベーター', chinese: '电梯' },
  { japanese: 'トイレ', reading: 'トイレ', chinese: '洗手间' },
  { japanese: 'スーパー', reading: 'スーパー', chinese: '超市' },
  { japanese: 'レストラン', reading: 'レストラン', chinese: '餐厅' },
  { japanese: 'カメラ', reading: 'カメラ', chinese: '照相机' },
  {
    japanese: '携帯電話',
    reading: 'けいたいでんわ',
    chinese: '手机',
  },
  { japanese: 'パソコン', reading: 'パソコン', chinese: '电脑' },
  { japanese: 'ペン', reading: 'ペン', chinese: '笔，钢笔' },
  { japanese: '本', reading: 'ほん', chinese: '书' },
  { japanese: 'ケーキ', reading: 'ケーキ', chinese: '蛋糕' },
  { japanese: 'パン', reading: 'パン', chinese: '面包' },
  { japanese: '水', reading: 'みず', chinese: '水' },
  { japanese: '一', reading: 'いち', chinese: '一' },
  { japanese: '二', reading: 'に', chinese: '二' },
  { japanese: '三', reading: 'さん', chinese: '三' },
  { japanese: '四', reading: 'し／よん', chinese: '四' },
  { japanese: '五', reading: 'ご', chinese: '五' },
  { japanese: '六', reading: 'ろく', chinese: '六' },
  { japanese: '七', reading: 'しち／なな', chinese: '七' },
  { japanese: '八', reading: 'はち', chinese: '八' },
  { japanese: '九', reading: 'く／きゅう', chinese: '九' },
  { japanese: '十', reading: 'じゅう', chinese: '十' },
  { japanese: '一日', reading: 'ついたち', chinese: '一号' },
  { japanese: '二日', reading: 'ふつか', chinese: '二号' },
  { japanese: '三日', reading: 'みっか', chinese: '三号' },
  { japanese: '四日', reading: 'よっか', chinese: '四号' },
  { japanese: '五日', reading: 'いつか', chinese: '五号' },
  { japanese: '六日', reading: 'むいか', chinese: '六号' },
  { japanese: '七日', reading: 'なのか', chinese: '七号' },
  { japanese: '八日', reading: 'ようか', chinese: '八号' },
  { japanese: '九日', reading: 'ここのか', chinese: '九号' },
  { japanese: '十日', reading: 'とおか', chinese: '十号' },
];

export const WORD_ENTRIES: WordEntry[] = WORD_SEEDS.map((entry, index) => {
  const number = index + 1;
  return {
    id: `word-${number}`,
    number,
    ...entry,
    groupId: groupFor(number),
  };
});

const SENTENCE_SEEDS: Omit<SentenceEntry, 'id'>[] = [
  {
    chinese: '我是パク。',
    japanese: '私はパクです。',
    reading: 'わたしはパクです。',
    groupId: 'introduction',
  },
  {
    chinese: '彼此彼此，请多关照。',
    japanese: 'こちらこそよろしくおねがいします。',
    reading: 'こちらこそよろしくおねがいします。',
    groupId: 'introduction',
  },
  {
    chinese: '你的名字是？',
    japanese: 'お名前は？',
    reading: 'おなまえは？',
    groupId: 'introduction',
  },
  {
    chinese: '我是中国人。',
    japanese: '私は中国人です。',
    reading: 'わたしはちゅうごくじんです。',
    groupId: 'introduction',
  },
  {
    chinese: '初次见面。',
    japanese: 'はじめまして。',
    reading: 'はじめまして。',
    groupId: 'introduction',
  },
  {
    chinese: '谢谢。',
    japanese: 'ありがとうございます。',
    reading: 'ありがとうございます。',
    groupId: 'weekend',
  },
  {
    chinese: '我的爱好是烹饪。',
    japanese: '私の趣味は料理です。',
    reading: 'わたしのしゅみはりょうりです。',
    groupId: 'weekend',
  },
  {
    chinese: '您来自哪个国家？',
    japanese: 'お国はどちらですか。',
    reading: 'おくにはどちらですか。',
    groupId: 'city',
  },
  {
    chinese: '对不起，请问……。',
    japanese: 'あのう、すみません。',
    reading: 'あのう、すみません。',
    groupId: 'city',
  },
  {
    chinese: '再见。',
    japanese: 'さようなら。',
    reading: 'さようなら。',
    groupId: 'dates',
  },
];

export const SENTENCE_ENTRIES: SentenceEntry[] = SENTENCE_SEEDS.map(
  (entry, index) => ({
    ...entry,
    id: `sentence-${index + 1}`,
  }),
);

export function getWordsForGroup(groupId: GroupId): WordEntry[] {
  return WORD_ENTRIES.filter((entry) => entry.groupId === groupId);
}

export function getSentencesForGroup(groupId: GroupId): SentenceEntry[] {
  return SENTENCE_ENTRIES.filter((entry) => entry.groupId === groupId);
}
