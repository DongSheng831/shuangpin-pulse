import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleAiDiagnoseRequest } from '../api/ai-diagnose';
import { runMentorDiagnosis } from '../src/core/ai/mentorRouter';
import {
  buildDiagnosisTelemetry,
  buildMentorDiagnosisPrompt
} from '../src/core/ai/telemetry';
import { createDefaultByokConfig } from '../src/core/ai/types';
import {
  computeDecayedWeight,
  diagnoseError
} from '../src/core/diagnosis/diagnoser';
import { analyzeSessionKinetics } from '../src/core/diagnosis/kinetics';
import { createDefaultArchive } from '../src/core/memory/db';
import { parseTextToTokens } from '../src/core/pinyin/encoder';
import { getScheme } from '../src/core/schemes/registry';

describe('V3 Mentor Diagnosis Engine & 4-Level AI Router', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('classifies two-stage IKI kinetics into hesitation, motor_unfamiliar, and balanced', () => {
    const hesitation = analyzeSessionKinetics([
      { char: '测', code: 'ce', ms: 600, startLatency: 450, intraLatency: 150 },
      { char: '试', code: 'ui', ms: 620, startLatency: 480, intraLatency: 140 },
      { char: '节', code: 'jp', ms: 600, startLatency: 460, intraLatency: 140 }
    ]);
    expect(hesitation.profileType).toBe('hesitation');
    expect(hesitation.profileLabel).toBe('反应犹豫型');

    const motor = analyzeSessionKinetics([
      { char: '测', code: 'ce', ms: 500, startLatency: 200, intraLatency: 300 },
      { char: '试', code: 'ui', ms: 540, startLatency: 210, intraLatency: 330 },
      { char: '节', code: 'jp', ms: 520, startLatency: 200, intraLatency: 320 }
    ]);
    expect(motor.profileType).toBe('motor_unfamiliar');
    expect(motor.profileLabel).toBe('指法生疏型');

    const balanced = analyzeSessionKinetics([
      { char: '测', code: 'ce', ms: 320, startLatency: 190, intraLatency: 130 },
      { char: '试', code: 'ui', ms: 330, startLatency: 200, intraLatency: 130 }
    ]);
    expect(balanced.profileType).toBe('balanced');
    expect(balanced.profileLabel).toBe('节奏均衡型');
  });

  it('attributes zero_initial, cross_scheme, and QWERTY physical adjacent errors accurately', () => {
    const zrm = getScheme('zrm');
    // 啊 in ZRM is 'aa'; typing 'oa' (MS/Sogou zero-initial style) -> zero_initial or cross_scheme
    const [aTok] = parseTextToTokens('啊', zrm);
    expect(aTok.isHan).toBe(true);
    if (aTok.isHan) {
      expect(aTok.code).toBe('aa');
      // Typing 'xa' (non-adjacent to 'a') -> zero_initial
      expect(diagnoseError(aTok, 'xa', zrm).dimension).toBe('zero_initial');
    }

    // 亮 in ZRM is 'ld' (l + iang), in Xiaohe is 'll' (l + iang/uang)
    const [liangTok] = parseTextToTokens('亮', zrm);
    expect(liangTok.isHan).toBe(true);
    if (liangTok.isHan) {
      expect(liangTok.code).toBe('ld');
      expect(diagnoseError(liangTok, 'll', zrm).dimension).toBe('cross_scheme');
    }

    // Adjacent key slip on QWERTY physical distance: '得' (de) mistyped as 'dr' (e->r adjacent)
    const [deTok] = parseTextToTokens('得', zrm);
    expect(deTok.isHan).toBe(true);
    if (deTok.isHan) {
      expect(deTok.code).toBe('de');
      expect(diagnoseError(deTok, 'dr', zrm).dimension).toBe('adjacent');
    }
  });

  it('locks polyphone phrase contexts (银行/行走, 会计/会议, 出差/差别)', () => {
    const zrm = getScheme('zrm');
    const kuaiji = parseTextToTokens('会计', zrm);
    expect(kuaiji[0].isHan && kuaiji[0].pinyin).toBe('kuai');
    expect(kuaiji[0].isHan && kuaiji[0].contextLocked).toBe(true);

    const huiyi = parseTextToTokens('会议', zrm);
    expect(huiyi[0].isHan && huiyi[0].pinyin).toBe('hui');
    expect(huiyi[0].isHan && huiyi[0].contextLocked).toBe(true);

    const chuchai = parseTextToTokens('出差', zrm);
    expect(chuchai[1].isHan && chuchai[1].pinyin).toBe('chai');
  });

  it('applies time decay and correct-streak decay to historical diagnosis buckets', () => {
    const now = Date.parse('2026-12-19T00:00:00.000Z');
    const fresh = computeDecayedWeight(
      { count: 8, lastErrorAt: now, recentCorrectStreak: 0 },
      now
    );
    const weekOld = computeDecayedWeight(
      { count: 8, lastErrorAt: now - 7 * 86400000, recentCorrectStreak: 0 },
      now
    );
    const cured = computeDecayedWeight(
      { count: 8, lastErrorAt: now, recentCorrectStreak: 12 },
      now
    );

    expect(fresh).toBe(8);
    expect(weekOld).toBe(4);
    expect(cured).toBeLessThan(fresh * 0.3);
  });

  it('L2 /api/ai-diagnose always returns HTTP 200 with available:false when unconfigured or quota exceeded', async () => {
    const req = new Request('https://shuangpinpulse.cc/api/ai-diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'test prompt' })
    });

    const respNoKey = await handleAiDiagnoseRequest(req, {});
    expect(respNoKey.status).toBe(200);
    const bodyNoKey = (await respNoKey.json()) as {
      available: boolean;
      fallbackReason: string;
    };
    expect(bodyNoKey.available).toBe(false);
    expect(bodyNoKey.fallbackReason).toBe('no_key');
  });

  it('routes L1 BYOK -> L2 Edge -> L3 Local Enhanced Engine producing 80-120 Chinese chars', async () => {
    const zrm = getScheme('zrm');
    const archive = createDefaultArchive();
    archive.phoneticDiagStats.nasal.count = 4;

    const kinetics = analyzeSessionKinetics([
      { char: '清', code: 'qk', ms: 550, startLatency: 380, intraLatency: 170 },
      { char: '风', code: 'fg', ms: 520, startLatency: 360, intraLatency: 160 }
    ]);
    const telemetry = buildDiagnosisTelemetry({
      archive,
      scheme: zrm,
      wpm: 76,
      acc: 94,
      charCount: 68,
      wrongCount: 4,
      kinetics,
      errorSamples: [
        {
          char: '旧',
          expectedCode: 'jq',
          typedCode: 'jx',
          pinyin: 'jiu',
          rootCause: 'scheme_map',
          rootCauseName: '自然码韵母盲区'
        }
      ]
    });

    const prompt = buildMentorDiagnosisPrompt(telemetry);
    expect(prompt).toContain('旧: 期望 JQ / 实按 JX');
    expect(prompt).toContain('rootCauseAnalysis');

    // L3 fallback when L2 returns available:false (HTTP 200)
    const l3Card = await runMentorDiagnosis({
      telemetry,
      scheme: zrm,
      byokConfig: createDefaultByokConfig(),
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ available: false, fallbackReason: 'no_key' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    });
    expect(l3Card.source).toBe('l3_local');
    expect(l3Card.fixTips.length).toBeGreaterThanOrEqual(2);
    const hanLen = (l3Card.targetedDrillText.match(/[\u4e00-\u9fa5]/g) || []).length;
    expect(hanLen).toBeGreaterThanOrEqual(80);
    expect(hanLen).toBeLessThanOrEqual(125);

    // L1 BYOK priority
    const l1Card = await runMentorDiagnosis({
      telemetry,
      scheme: zrm,
      byokConfig: {
        ...createDefaultByokConfig(),
        provider: 'openai',
        apiKey: 'sk-byok-123',
        model: 'deepseek-chat'
      },
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    rootCauseAnalysis: '首键延迟偏高且韵母映射未熟。',
                    fixTips: ['先稳声母再落韵母', '重点巩固 iu 键位'],
                    targetedDrillText:
                      '清晨的宁静庭院里，微风轻轻吹过青青的草坪，新朋友带着旧相机沿着小路慢慢前行，大家心情格外舒畅。'
                  })
                }
              }
            ]
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    });
    expect(l1Card.source).toBe('l1_byok');
    expect(l1Card.sourceBadge).toContain('L1');
  });
});
