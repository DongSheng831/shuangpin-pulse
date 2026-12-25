import { getDimensionMeta, type DiagDimensionKey } from '../diagnosis/diagnoser';
import { getCombinedDiagStats } from '../memory/db';
import { getDueReviewChars } from '../memory/srs';
import type { UserArchive } from '../memory/types';
import type { ShuangpinScheme } from '../schemes/types';

export function buildWeaknessPrompt(
  archive: UserArchive,
  scheme: ShuangpinScheme,
  now = Date.now()
): string {
  const combined = getCombinedDiagStats(archive, scheme.id);
  const meta = getDimensionMeta(scheme);

  const diagSummary = (Object.keys(combined) as DiagDimensionKey[])
    .filter((k) => (combined[k]?.count || 0) > 0)
    .sort((a, b) => (combined[b]?.count || 0) - (combined[a]?.count || 0))
    .map(
      (k) =>
        `${meta[k].name}(${combined[k].count}次${
          combined[k].examples.length
            ? `，如${combined[k].examples.slice(0, 3).join('、')}`
            : ''
        })`
    )
    .join('；');

  const dueChars = getDueReviewChars(archive.charMemory, now, 8)
    .map((d) => d.char)
    .join('、');

  const custom = (archive.customMistakes || []).slice(0, 8).join('、');

  return `我是一名「${scheme.name}」双拼练习者。我的最新 9 维病根诊断数据如下：
- 病根统计：${diagSummary || '暂无明显错题，请综合考察前后鼻音、平翘舌和常用复合韵母'}
- 顽固及待复习错字：${dueChars || '无'}
- 平时易错词：${custom || '无'}

请作为我的私人双拼教练，为我生成一段 65~95 字的自然流畅中文短文（生活随笔、职场或故事感，不要生硬堆砌），在里面高密度自然地融入我容易混淆的字词，并给出 1 句针对性点评和 2 条简短记忆口诀。
【严格要求】必须严格返回合法 JSON，不要附带 Markdown 代码块或前后解释文字；严禁输出任何拼音字母、声调或双拼编码，且 text 字段内只包含一段纯中文自然短文，不要包含换行符、Markdown 标记或未转义的双引号，格式如下：
{"title":"短文标题","focus":"本篇重点训练目标","comment":"1句私人教练点评","tips":["口诀1","口诀2"],"text":"65到95字纯中文短文"}`;
}
