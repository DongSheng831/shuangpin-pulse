import React, { useMemo, useState } from 'react';
import { teacherAudio } from '../core/audio/speechEngine';
import {
  getClassroomSection,
  getQuizPool,
  type ClassroomTab,
  type QuizQuestion
} from '../core/corpus/classroom';
import { PHONETIC_FAMILIES } from '../core/diagnosis/phoneticFamilies';
import type { ShuangpinScheme } from '../core/schemes/types';

interface ClassroomModalProps {
  open: boolean;
  scheme: ShuangpinScheme;
  onClose: () => void;
}

export const ClassroomModal: React.FC<ClassroomModalProps> = ({
  open,
  scheme,
  onClose
}) => {
  const [tab, setTab] = useState<ClassroomTab>('nasal');
  const [slowMode, setSlowMode] = useState(false);

  const quizPool = useMemo(() => getQuizPool(scheme), [scheme]);
  const [quizState, setQuizState] = useState<{
    q: QuizQuestion;
    answerIdx: number;
    pickedIdx: number | null;
  }>(() => ({
    q: quizPool[0],
    answerIdx: 0,
    pickedIdx: null
  }));

  if (!open) return null;

  const startNextQuiz = () => {
    const q = quizPool[Math.floor(Math.random() * quizPool.length)];
    const answerIdx = Math.random() < 0.5 ? 0 : 1;
    setQuizState({ q, answerIdx, pickedIdx: null });
    teacherAudio.speakTwiceImmediate(q.opts[answerIdx].char);
  };

  const handleTabChange = (next: ClassroomTab) => {
    setTab(next);
    if (next === 'quiz') {
      startNextQuiz();
    }
  };

  const toggleSpeed = () => {
    const nextSlow = !slowMode;
    setSlowMode(nextSlow);
    teacherAudio.setSlowMode(nextSlow);
  };

  const section =
    tab === 'nasal' || tab === 'retroflex' || tab === 'nlfh'
      ? getClassroomSection(tab, scheme)
      : null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="小学语文老师 · 标准发音课堂"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-head">
          <div className="modal-title">小学语文老师 · 标准发音课堂 ({scheme.name})</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn-mag"
              style={{ height: 30, padding: '0 10px', fontSize: 12 }}
              onClick={toggleSpeed}
            >
              {slowMode ? '语速：慢速 0.72x' : '语速：标准 0.9x'}
            </button>
            <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
              ✕
            </button>
          </div>
        </div>

        <div className="modal-body">
          <div className="class-tabs">
            <button
              type="button"
              className={`class-tab ${tab === 'nasal' ? 'active' : ''}`}
              onClick={() => handleTabChange('nasal')}
            >
              前后鼻音 (-n / -ng)
            </button>
            <button
              type="button"
              className={`class-tab ${tab === 'retroflex' ? 'active' : ''}`}
              onClick={() => handleTabChange('retroflex')}
            >
              平翘舌 (z/c/s vs zh/ch/sh)
            </button>
            <button
              type="button"
              className={`class-tab ${tab === 'nlfh' ? 'active' : ''}`}
              onClick={() => handleTabChange('nlfh')}
            >
              鼻边音与唇齿音 (n/l &amp; f/h)
            </button>
            <button
              type="button"
              className={`class-tab ${tab === 'families' ? 'active' : ''}`}
              onClick={() => handleTabChange('families')}
            >
              声旁家族速记
            </button>
            <button
              type="button"
              className={`class-tab ${tab === 'quiz' ? 'active' : ''}`}
              onClick={() => handleTabChange('quiz')}
            >
              听音辨别小测验
            </button>
          </div>

          {section && (
            <>
              <div
                style={{
                  padding: '12px 14px',
                  border: '1px solid var(--line-hair)',
                  background: 'var(--bg-surface)',
                  fontSize: 13
                }}
              >
                {section.rule}（点击任意字卡，老师立即标准朗读两遍）
              </div>
              <div className="pair-grid">
                {section.pairs.map((p, idx) => (
                  <div key={idx} className="pair-card">
                    <div
                      style={{
                        fontSize: 11,
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--ink-muted)'
                      }}
                    >
                      {p.tip}
                    </div>
                    <div className="pair-btns">
                      <button
                        type="button"
                        className="phoneme-btn"
                        onClick={() => teacherAudio.speakTwiceImmediate(p.a.char)}
                      >
                        <span className="phoneme-char">{p.a.char}</span>
                        <span className="phoneme-py">
                          {p.a.tonePy} · {p.a.code}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="phoneme-btn"
                        onClick={() => teacherAudio.speakTwiceImmediate(p.b.char)}
                      >
                        <span className="phoneme-char">{p.b.char}</span>
                        <span className="phoneme-py">
                          {p.b.tonePy} · {p.b.code}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'families' && (
            <div className="diag-grid">
              {PHONETIC_FAMILIES.slice(0, 12).map((fam) => (
                <div key={fam.familyChar} className="family-card">
                  <div className="family-head">
                    <span>声旁「{fam.familyChar}」</span>
                    <span
                      className={`family-tag ${
                        fam.group === 'back_nasal' ? 'back' : 'front'
                      }`}
                    >
                      {fam.group === 'back_nasal' ? '后鼻音' : '前鼻音'}{' '}
                      {fam.pinyinHint}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    {fam.tip}
                  </div>
                  <div className="chip-wrap" style={{ marginTop: 4 }}>
                    {fam.chars.slice(0, 6).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        className="word-chip"
                        onClick={() => teacherAudio.speakTwiceImmediate(ch)}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'quiz' && (
            <div className="quiz-box">
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                仔细听老师朗读的字音，选出你听到的正确汉字
              </div>
              <button
                type="button"
                className="btn-mag primary"
                onClick={() =>
                  teacherAudio.speakTwiceImmediate(
                    quizState.q.opts[quizState.answerIdx].char
                  )
                }
              >
                🔊 朗读题目（两遍）
              </button>
              <div className="quiz-options">
                {quizState.q.opts.map((o, idx) => {
                  let cls = 'quiz-opt';
                  if (quizState.pickedIdx !== null) {
                    if (idx === quizState.answerIdx) cls += ' correct';
                    else if (idx === quizState.pickedIdx) cls += ' wrong';
                  }
                  return (
                    <button
                      key={o.char}
                      type="button"
                      className={cls}
                      onClick={() => {
                        if (quizState.pickedIdx !== null) return;
                        setQuizState((prev) => ({ ...prev, pickedIdx: idx }));
                      }}
                    >
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 26 }}>
                        {o.char}
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 12,
                          color: 'var(--ink-muted)',
                          marginTop: 4
                        }}
                      >
                        {o.tonePy} · {o.code}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div
                style={{
                  minHeight: 22,
                  fontSize: 13,
                  fontWeight: 600,
                  color:
                    quizState.pickedIdx === quizState.answerIdx
                      ? 'var(--pine)'
                      : 'var(--vermilion)'
                }}
              >
                {quizState.pickedIdx !== null &&
                  (quizState.pickedIdx === quizState.answerIdx
                    ? `✓ 听辨准确！正是「${quizState.q.opts[quizState.answerIdx].char}（${quizState.q.opts[quizState.answerIdx].tonePy} · ${quizState.q.opts[quizState.answerIdx].code}）」`
                    : `✗ 听混了，正确答案是「${quizState.q.opts[quizState.answerIdx].char}（${quizState.q.opts[quizState.answerIdx].tonePy} · ${quizState.q.opts[quizState.answerIdx].code}）」`)}
              </div>
              <button type="button" className="btn-mag" onClick={startNextQuiz}>
                下一题 →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
