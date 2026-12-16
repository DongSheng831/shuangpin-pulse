export interface PhoneticFamily {
  familyChar: string;
  group: 'front_nasal' | 'back_nasal';
  pinyinHint: string;
  tip: string;
  chars: string[];
}

export const PHONETIC_FAMILIES: PhoneticFamily[] = [
  {
    familyChar: '青',
    group: 'back_nasal',
    pinyinHint: '-ing / -ang',
    tip: '「青」声旁多为后鼻音 ing（清、情、晴、请、精、静）',
    chars: ['青', '清', '情', '晴', '请', '精', '静', '靖', '睛', '蜻']
  },
  {
    familyChar: '正',
    group: 'back_nasal',
    pinyinHint: '-eng',
    tip: '「正」声旁均为后鼻音 eng（正、整、政、证、症）',
    chars: ['正', '整', '政', '证', '症', '征', '怔']
  },
  {
    familyChar: '成',
    group: 'back_nasal',
    pinyinHint: '-eng',
    tip: '「成」声旁多为后鼻音 eng（成、城、诚、盛）',
    chars: ['成', '城', '诚', '盛', '晟']
  },
  {
    familyChar: '丁',
    group: 'back_nasal',
    pinyinHint: '-ing',
    tip: '「丁」声旁多为后鼻音 ing（丁、顶、订、钉、盯、亭、停）',
    chars: ['丁', '顶', '订', '钉', '盯', '叮', '亭', '停', '婷']
  },
  {
    familyChar: '令',
    group: 'back_nasal',
    pinyinHint: '-ing',
    tip: '「令」声旁多为后鼻音 ing（令、领、岭、零、龄、铃、冷）',
    chars: ['令', '领', '岭', '零', '龄', '铃', '玲', '冷']
  },
  {
    familyChar: '京',
    group: 'back_nasal',
    pinyinHint: '-ing',
    tip: '「京」声旁多为后鼻音 ing（京、景、惊、影、凉、亮）',
    chars: ['京', '景', '惊', '影', '鲸', '凉', '亮']
  },
  {
    familyChar: '方',
    group: 'back_nasal',
    pinyinHint: '-ang',
    tip: '「方」声旁均为后鼻音 ang（方、放、房、防、访、仿、芳）',
    chars: ['方', '放', '房', '防', '访', '仿', '芳', '坊', '妨']
  },
  {
    familyChar: '良',
    group: 'back_nasal',
    pinyinHint: '-ang',
    tip: '「良」声旁多为后鼻音 ang（良、浪、朗、狼、郎、廊）',
    chars: ['良', '浪', '朗', '狼', '郎', '廊', '粮']
  },
  {
    familyChar: '平',
    group: 'back_nasal',
    pinyinHint: '-ing',
    tip: '「平」声旁均为后鼻音 ing（平、评、苹、坪、萍）',
    chars: ['平', '评', '苹', '坪', '萍', '坪']
  },
  {
    familyChar: '明',
    group: 'back_nasal',
    pinyinHint: '-ing',
    tip: '「明 / 名」声旁均为后鼻音 ing（明、名、铭、茗、鸣）',
    chars: ['明', '名', '铭', '茗', '鸣', '盟']
  },
  {
    familyChar: '分',
    group: 'front_nasal',
    pinyinHint: '-en / -in',
    tip: '「分」声旁均为前鼻音 en（分、份、粉、纷、芬、氛、奋）',
    chars: ['分', '份', '粉', '纷', '芬', '氛', '奋', '盼']
  },
  {
    familyChar: '今',
    group: 'front_nasal',
    pinyinHint: '-in',
    tip: '「今」声旁多为前鼻音 in（今、琴、阴、念、贪、含）',
    chars: ['今', '琴', '阴', '吟', '矜']
  },
  {
    familyChar: '林',
    group: 'front_nasal',
    pinyinHint: '-in',
    tip: '「林」声旁多为前鼻音 in（林、淋、琳、森、禁）',
    chars: ['林', '淋', '琳', '森', '禁', '霖']
  },
  {
    familyChar: '亲',
    group: 'front_nasal',
    pinyinHint: '-in',
    tip: '「亲 / 辛」声旁多为前鼻音 in（亲、新、薪、辛、幸除外）',
    chars: ['亲', '新', '薪', '辛', '锌']
  },
  {
    familyChar: '申',
    group: 'front_nasal',
    pinyinHint: '-en',
    tip: '「申」声旁均为前鼻音 en（申、伸、神、审、绅、呻）',
    chars: ['申', '伸', '神', '审', '绅', '呻']
  },
  {
    familyChar: '真',
    group: 'front_nasal',
    pinyinHint: '-en',
    tip: '「真」声旁均为前鼻音 en（真、镇、慎、填、颠）',
    chars: ['真', '镇', '慎', '填', '颠']
  },
  {
    familyChar: '反',
    group: 'front_nasal',
    pinyinHint: '-an',
    tip: '「反」声旁均为前鼻音 an（反、饭、返、板、版、贩、叛）',
    chars: ['反', '饭', '返', '板', '版', '贩', '叛']
  },
  {
    familyChar: '民',
    group: 'front_nasal',
    pinyinHint: '-in',
    tip: '「民」声旁均为前鼻音 in（民、敏、眠、悯）',
    chars: ['民', '敏', '眠', '悯']
  },
  {
    familyChar: '心',
    group: 'front_nasal',
    pinyinHint: '-in',
    tip: '「心」声旁字多为前鼻音 in（心、沁、芯）',
    chars: ['心', '沁', '芯']
  },
  {
    familyChar: '文',
    group: 'front_nasal',
    pinyinHint: '-en',
    tip: '「文」声旁多为前鼻音 en（文、纹、闻、蚊、紊）',
    chars: ['文', '纹', '闻', '蚊', '紊']
  }
];

const CHAR_TO_FAMILY = new Map<string, PhoneticFamily>();
for (const fam of PHONETIC_FAMILIES) {
  for (const ch of fam.chars) {
    if (!CHAR_TO_FAMILY.has(ch)) {
      CHAR_TO_FAMILY.set(ch, fam);
    }
  }
}

export function findPhoneticFamily(char: string): PhoneticFamily | null {
  return CHAR_TO_FAMILY.get(char) || null;
}

export interface GroupedPhoneticFamily {
  family: PhoneticFamily;
  matchedChars: string[];
}

export function groupCharsByPhoneticFamily(chars: string[]): GroupedPhoneticFamily[] {
  const map = new Map<string, GroupedPhoneticFamily>();
  for (const ch of chars) {
    const fam = findPhoneticFamily(ch);
    if (!fam) continue;
    const existing = map.get(fam.familyChar);
    if (existing) {
      if (!existing.matchedChars.includes(ch)) {
        existing.matchedChars.push(ch);
      }
    } else {
      map.set(fam.familyChar, { family: fam, matchedChars: [ch] });
    }
  }
  return Array.from(map.values());
}
