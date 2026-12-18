export interface PolyphoneContextOverride {
  plain: string;
  tone: string;
  phrase: string;
}

interface PhraseRule {
  phrase: string;
  readings: Array<{ offset: number; plain: string; tone: string }>;
}

const POLYPHONE_PHRASE_RULES: PhraseRule[] = [
  // 行 xíng / háng
  { phrase: '银行', readings: [{ offset: 1, plain: 'hang', tone: 'háng' }] },
  { phrase: '行业', readings: [{ offset: 0, plain: 'hang', tone: 'háng' }] },
  { phrase: '同行', readings: [{ offset: 1, plain: 'hang', tone: 'háng' }] },
  { phrase: '行走', readings: [{ offset: 0, plain: 'xing', tone: 'xíng' }] },
  { phrase: '行动', readings: [{ offset: 0, plain: 'xing', tone: 'xíng' }] },
  { phrase: '行为', readings: [{ offset: 0, plain: 'xing', tone: 'xíng' }] },
  { phrase: '运行', readings: [{ offset: 1, plain: 'xing', tone: 'xíng' }] },
  // 重 zhòng / chóng
  { phrase: '重量', readings: [{ offset: 0, plain: 'zhong', tone: 'zhòng' }] },
  { phrase: '重要', readings: [{ offset: 0, plain: 'zhong', tone: 'zhòng' }] },
  { phrase: '重力', readings: [{ offset: 0, plain: 'zhong', tone: 'zhòng' }] },
  { phrase: '严重', readings: [{ offset: 1, plain: 'zhong', tone: 'zhòng' }] },
  { phrase: '重复', readings: [{ offset: 0, plain: 'chong', tone: 'chóng' }] },
  { phrase: '重新', readings: [{ offset: 0, plain: 'chong', tone: 'chóng' }] },
  { phrase: '重叠', readings: [{ offset: 0, plain: 'chong', tone: 'chóng' }] },
  // 长 cháng / zhǎng
  { phrase: '成长', readings: [{ offset: 1, plain: 'zhang', tone: 'zhǎng' }] },
  { phrase: '长大', readings: [{ offset: 0, plain: 'zhang', tone: 'zhǎng' }] },
  { phrase: '长度', readings: [{ offset: 0, plain: 'chang', tone: 'cháng' }] },
  { phrase: '长久', readings: [{ offset: 0, plain: 'chang', tone: 'cháng' }] },
  { phrase: '长期', readings: [{ offset: 0, plain: 'chang', tone: 'cháng' }] },
  // 乐 yuè / lè
  { phrase: '音乐', readings: [{ offset: 1, plain: 'yue', tone: 'yuè' }] },
  { phrase: '乐器', readings: [{ offset: 0, plain: 'yue', tone: 'yuè' }] },
  { phrase: '快乐', readings: [{ offset: 1, plain: 'le', tone: 'lè' }] },
  { phrase: '乐观', readings: [{ offset: 0, plain: 'le', tone: 'lè' }] },
  // 会 kuài / huì
  { phrase: '会计', readings: [{ offset: 0, plain: 'kuai', tone: 'kuài' }] },
  { phrase: '会议', readings: [{ offset: 0, plain: 'hui', tone: 'huì' }] },
  { phrase: '学会', readings: [{ offset: 1, plain: 'hui', tone: 'huì' }] },
  // 差 chāi / chà / chā
  { phrase: '出差', readings: [{ offset: 1, plain: 'chai', tone: 'chāi' }] },
  { phrase: '差别', readings: [{ offset: 0, plain: 'cha', tone: 'chā' }] },
  { phrase: '差不多', readings: [{ offset: 0, plain: 'cha', tone: 'chà' }] },
  // 便 pián / biàn
  { phrase: '便宜', readings: [{ offset: 0, plain: 'pian', tone: 'pián' }] },
  { phrase: '方便', readings: [{ offset: 1, plain: 'bian', tone: 'biàn' }] },
  // 调 tiáo / diào
  { phrase: '调整', readings: [{ offset: 0, plain: 'tiao', tone: 'tiáo' }] },
  { phrase: '协调', readings: [{ offset: 1, plain: 'tiao', tone: 'tiáo' }] },
  { phrase: '调试', readings: [{ offset: 0, plain: 'tiao', tone: 'tiáo' }] },
  { phrase: '空调', readings: [{ offset: 1, plain: 'tiao', tone: 'tiáo' }] },
  { phrase: '调查', readings: [{ offset: 0, plain: 'diao', tone: 'diào' }] },
  // 处 chǔ / chù
  { phrase: '处理', readings: [{ offset: 0, plain: 'chu', tone: 'chǔ' }] },
  { phrase: '相处', readings: [{ offset: 1, plain: 'chu', tone: 'chǔ' }] },
  // 觉 jiào / jué
  { phrase: '睡觉', readings: [{ offset: 1, plain: 'jiao', tone: 'jiào' }] },
  { phrase: '感觉', readings: [{ offset: 1, plain: 'jue', tone: 'jué' }] },
  { phrase: '觉得', readings: [{ offset: 0, plain: 'jue', tone: 'jué' }] },
  // 还 huán / hái
  { phrase: '归还', readings: [{ offset: 1, plain: 'huan', tone: 'huán' }] },
  { phrase: '还是', readings: [{ offset: 0, plain: 'hai', tone: 'hái' }] },
  { phrase: '还有', readings: [{ offset: 0, plain: 'hai', tone: 'hái' }] },
  // 参 cān / shēn
  { phrase: '参与', readings: [{ offset: 0, plain: 'can', tone: 'cān' }] },
  { phrase: '参加', readings: [{ offset: 0, plain: 'can', tone: 'cān' }] },
  { phrase: '人参', readings: [{ offset: 1, plain: 'shen', tone: 'shēn' }] },
  // 朝 zhāo / cháo
  { phrase: '朝阳', readings: [{ offset: 0, plain: 'zhao', tone: 'zhāo' }] },
  { phrase: '朝向', readings: [{ offset: 0, plain: 'chao', tone: 'cháo' }] },
  // 率 lǜ / shuài
  { phrase: '效率', readings: [{ offset: 1, plain: 'lv', tone: 'lǜ' }] },
  { phrase: '准确率', readings: [{ offset: 2, plain: 'lv', tone: 'lǜ' }] },
  { phrase: '率领', readings: [{ offset: 0, plain: 'shuai', tone: 'shuài' }] }
];

/**
 * Resolves high-frequency polyphone phrase contexts to deterministic primary readings
 * so phrase-locked words never misclassify primary pinyin while single-char tolerance stays intact.
 */
export function resolvePolyphoneContextOverrides(
  text: string
): Map<number, PolyphoneContextOverride> {
  const overrides = new Map<number, PolyphoneContextOverride>();
  if (!text) return overrides;

  for (const rule of POLYPHONE_PHRASE_RULES) {
    let fromIdx = 0;
    while (fromIdx < text.length) {
      const idx = text.indexOf(rule.phrase, fromIdx);
      if (idx === -1) break;
      for (const item of rule.readings) {
        const targetIdx = idx + item.offset;
        if (targetIdx >= 0 && targetIdx < text.length && !overrides.has(targetIdx)) {
          overrides.set(targetIdx, {
            plain: item.plain,
            tone: item.tone,
            phrase: rule.phrase
          });
        }
      }
      fromIdx = idx + rule.phrase.length;
    }
  }

  return overrides;
}
