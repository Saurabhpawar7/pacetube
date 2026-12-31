import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clipboard,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Wand2,
  XCircle,
} from 'lucide-react';
import {
  buildAIPrompt,
  DEFAULT_NVIDIA_MODEL,
  generateQuizWithNvidia,
  generateSmartLocalQuiz,
  parseQuizJSON,
} from '../utils/quizGenerator';

export default function QuizPanel({
  courseTitle,
  day,
  notes,
  questions,
  lastScore,
  nvidiaApiKey,
  nvidiaModel,
  onSaveQuestions,
  onQuizCompleted,
  onToast,
  onOpenSettings,
}) {
  const [mode, setMode] = useState(questions?.length ? 'take' : 'generate');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  // Generator state
  const [qCount, setQCount] = useState(5);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');
  const [pasteJson, setPasteJson] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);

  // Manual builder state
  const [newQ, setNewQ] = useState('');
  const [newOpts, setNewOpts] = useState(['', '', '', '']);
  const [newCorrect, setNewCorrect] = useState(0);
  const [newExplanation, setNewExplanation] = useState('');

  const activeQuestions = questions || [];

  const handleSelectOption = (qIdx, optIdx) => {
    if (answers[qIdx] !== undefined) return; // lock after selecting for immediate feedback
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const resetQuiz = () => {
    setAnswers({});
    setCurrentIndex(0);
    setSubmitted(false);
    setMode('take');
  };

  const handleFinishQuiz = () => {
    const score = activeQuestions.reduce(
      (acc, q, idx) => acc + (answers[idx] === q.correctIndex ? 1 : 0),
      0
    );
    setSubmitted(true);
    if (onQuizCompleted) {
      onQuizCompleted({ score, total: activeQuestions.length });
    }
  };

  const handleRetryWrong = () => {
    const wrongQuestions = activeQuestions.filter((q, idx) => answers[idx] !== q.correctIndex);
    if (!wrongQuestions.length) {
      resetQuiz();
      return;
    }
    setAnswers({});
    setCurrentIndex(0);
    setSubmitted(false);
    onSaveQuestions(wrongQuestions);
    onToast?.('Practicing the questions you missed!');
  };

  const handleGenerateLocal = () => {
    setError('');
    const generated = generateSmartLocalQuiz({
      dayTitle: day.title,
      courseTitle,
      notes,
      questionCount: qCount,
    });
    onSaveQuestions(generated);
    setAnswers({});
    setCurrentIndex(0);
    setSubmitted(false);
    setMode('take');
    onToast?.(
      notes?.trim()
        ? `Generated ${generated.length} questions from your notes/transcript!`
        : `Generated ${generated.length} active-recall practice questions!`
    );
  };

  const handleGenerateNvidia = async () => {
    setError('');
    if (!nvidiaApiKey) {
      setError('Add an NVIDIA API key (nvapi-...) in Settings to generate AI questions directly.');
      onOpenSettings?.();
      return;
    }
    setAiLoading(true);
    try {
      const generated = await generateQuizWithNvidia({
        apiKey: nvidiaApiKey,
        model: nvidiaModel || DEFAULT_NVIDIA_MODEL,
        courseTitle,
        dayTitle: day.title,
        notes,
        questionCount: qCount,
      });
      onSaveQuestions(generated);
      setAnswers({});
      setCurrentIndex(0);
      setSubmitted(false);
      setMode('take');
      onToast?.(`NVIDIA AI created ${generated.length} tailored questions!`);
    } catch (err) {
      setError(err.message || 'Failed to generate AI quiz.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyPrompt = async () => {
    const prompt = buildAIPrompt({
      courseTitle,
      dayTitle: day.title,
      notes,
      questionCount: qCount,
    });
    try {
      await navigator.clipboard.writeText(prompt);
      onToast?.('Prompt copied! Paste it into ChatGPT/Gemini, then paste the JSON reply below.');
      setShowPasteBox(true);
    } catch {
      setShowPasteBox(true);
      setError('Clipboard unavailable — please copy manually from your browser settings.');
    }
  };

  const handleImportJson = () => {
    setError('');
    try {
      const parsed = parseQuizJSON(pasteJson);
      onSaveQuestions(parsed);
      setPasteJson('');
      setShowPasteBox(false);
      setAnswers({});
      setCurrentIndex(0);
      setSubmitted(false);
      setMode('take');
      onToast?.(`Imported ${parsed.length} practice questions!`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddManualQuestion = (e) => {
    e.preventDefault();
    const trimmedOpts = newOpts.map((o) => o.trim()).filter(Boolean);
    if (!newQ.trim() || trimmedOpts.length < 2) {
      setError('Enter a question and at least 2 answer options.');
      return;
    }
    setError('');
    const created = {
      id: `q-manual-${Date.now()}`,
      question: newQ.trim(),
      options: newOpts.map((o) => o.trim()).filter(Boolean),
      correctIndex: Math.min(newCorrect, trimmedOpts.length - 1),
      explanation: newExplanation.trim() || 'Custom practice question added by you.',
    };
    onSaveQuestions([...activeQuestions, created]);
    setNewQ('');
    setNewOpts(['', '', '', '']);
    setNewCorrect(0);
    setNewExplanation('');
    onToast?.('Question added!');
  };

  const handleDeleteQuestion = (idx) => {
    const updated = activeQuestions.filter((_, i) => i !== idx);
    onSaveQuestions(updated);
    if (currentIndex >= updated.length) setCurrentIndex(Math.max(0, updated.length - 1));
  };

  const answeredCount = Object.keys(answers).length;
  const correctCount = activeQuestions.reduce(
    (acc, q, idx) => acc + (answers[idx] === q.correctIndex ? 1 : 0),
    0
  );

  return (
    <div>
      <div className="row-between row-wrap mb-3">
        <div>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
            Practice Quiz — Day {day.dayNumber}
          </h3>
          <p className="muted text-xs" style={{ margin: '2px 0 0' }}>
            Test your understanding right after finishing today’s 30-minute lecture.
            {lastScore ? ` Best score: ${lastScore.bestPercent}%` : ''}
          </p>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'take' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setMode('take')}
          >
            Quiz ({activeQuestions.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'generate' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setMode('generate')}
          >
            <Sparkles size={13} /> Generate
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'manual' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setMode('manual')}
          >
            <Plus size={13} /> Add Custom
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>{error}</div>
        </div>
      )}

      {mode === 'take' && activeQuestions.length === 0 && (
        <div className="empty-state" style={{ padding: '36px 20px' }}>
          <Sparkles size={28} color="var(--accent)" />
          <h4 style={{ margin: '10px 0 6px' }}>No practice questions for Day {day.dayNumber} yet</h4>
          <p className="muted text-sm" style={{ maxWidth: 420, margin: '0 auto 18px' }}>
            Generate questions automatically from your lecture transcript/notes, use AI, or write your own.
          </p>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={handleGenerateLocal}>
              <Wand2 size={15} /> Instant Practice Quiz
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setMode('generate')}>
              More AI Options
            </button>
          </div>
        </div>
      )}

      {mode === 'take' && activeQuestions.length > 0 && submitted && (
        <div className="quiz-summary">
          {(() => {
            const pct = Math.round((correctCount / activeQuestions.length) * 100);
            const passed = pct >= 70;
            return (
              <>
                <div className={`score-circle ${passed ? 'high' : ''}`}>{pct}%</div>
                <div className="row" style={{ justifyContent: 'center', gap: 6, marginBottom: 6 }}>
                  <Trophy size={18} color={passed ? 'var(--success)' : 'var(--accent)'} />
                  <h3 style={{ margin: 0 }}>
                    {passed ? 'Awesome work! Day Complete' : 'Good effort! Keep practicing'}
                  </h3>
                </div>
                <p className="muted text-sm" style={{ marginBottom: 20 }}>
                  You answered <strong>{correctCount}</strong> out of{' '}
                  <strong>{activeQuestions.length}</strong> questions correctly.
                </p>
                <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-secondary" onClick={resetQuiz}>
                    <RotateCcw size={14} /> Retake Quiz
                  </button>
                  {correctCount < activeQuestions.length && (
                    <button type="button" className="btn btn-primary" onClick={handleRetryWrong}>
                      Practice Missed Questions ({activeQuestions.length - correctCount})
                    </button>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {mode === 'take' && activeQuestions.length > 0 && !submitted && (() => {
        const q = activeQuestions[currentIndex];
        const chosen = answers[currentIndex];
        const isAnswered = chosen !== undefined;
        const letters = ['A', 'B', 'C', 'D', 'E'];

        return (
          <div>
            <div className="row-between text-xs muted mb-2">
              <span>
                Question {currentIndex + 1} of {activeQuestions.length}
              </span>
              <span>
                Score so far: {correctCount}/{answeredCount}
              </span>
            </div>
            <div className="progress-bar" style={{ height: 6 }}>
              <div
                className="progress-fill"
                style={{ width: `${((currentIndex + 1) / activeQuestions.length) * 100}%` }}
              />
            </div>

            <div className="quiz-question-card">
              <div
                style={{
                  fontWeight: 600,
                  fontSize: '1rem',
                  marginBottom: 16,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {q.question}
              </div>

              <div>
                {q.options.map((opt, oIdx) => {
                  let cls = 'quiz-option';
                  if (isAnswered) {
                    if (oIdx === q.correctIndex) cls += ' correct';
                    else if (oIdx === chosen) cls += ' wrong';
                  }
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      className={cls}
                      disabled={isAnswered}
                      onClick={() => handleSelectOption(currentIndex, oIdx)}
                    >
                      <span className="option-letter">{letters[oIdx] || oIdx + 1}</span>
                      <span style={{ flex: 1 }}>{opt}</span>
                      {isAnswered && oIdx === q.correctIndex && (
                        <CheckCircle2 size={18} color="var(--success)" />
                      )}
                      {isAnswered && oIdx === chosen && oIdx !== q.correctIndex && (
                        <XCircle size={18} color="var(--danger)" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div className="quiz-explanation">
                  <strong style={{ display: 'block', marginBottom: 4 }}>
                    {chosen === q.correctIndex ? '✓ Correct!' : '✗ Not quite'}
                  </strong>
                  <span className="text-sm">{q.explanation}</span>
                </div>
              )}

              <div className="row-between mt-4">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  Previous
                </button>
                {currentIndex < activeQuestions.length - 1 ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!isAnswered}
                    onClick={() => setCurrentIndex((i) => i + 1)}
                  >
                    Next Question
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    disabled={!isAnswered}
                    onClick={handleFinishQuiz}
                  >
                    Finish & See Score
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {mode === 'generate' && (
        <div className="quiz-question-card">
          <div className="row-between row-wrap mb-3">
            <div>
              <strong>Generate Practice Questions</strong>
              <p className="helper-text" style={{ margin: 0 }}>
                {notes?.trim()
                  ? `Using ${notes.trim().length} characters from your Day ${day.dayNumber} notes/transcript.`
                  : 'Tip: Paste notes or load the YouTube transcript in the Notes tab for even sharper questions!'}
              </p>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <span className="text-xs muted">Questions:</span>
              <select
                className="select"
                style={{ width: 72, padding: '5px 8px' }}
                value={qCount}
                onChange={(e) => setQCount(Number(e.target.value))}
              >
                {[3, 5, 7, 10].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 12,
            }}
          >
            <div
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: 14,
              }}
            >
              <strong className="text-sm">1. Instant Local Quiz</strong>
              <p className="helper-text mb-3">
                Works offline with zero setup. Creates fill-in-the-blank & active-recall MCQs from your notes.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ width: '100%' }}
                onClick={handleGenerateLocal}
              >
                <Wand2 size={14} /> Generate Instantly
              </button>
            </div>

            <div
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: 14,
              }}
            >
              <strong className="text-sm">2. NVIDIA AI (Direct)</strong>
              <p className="helper-text mb-3">
                Uses your NVIDIA API key (<code>{(nvidiaModel || DEFAULT_NVIDIA_MODEL).split('/').pop()}</code>) for deep comprehension & coding questions.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: '100%' }}
                disabled={aiLoading}
                onClick={handleGenerateNvidia}
              >
                <Sparkles size={14} />{' '}
                {aiLoading
                  ? 'Generating…'
                  : nvidiaApiKey
                  ? 'Generate with NVIDIA AI'
                  : 'Set NVIDIA API Key'}
              </button>
            </div>

            <div
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: 14,
              }}
            >
              <strong className="text-sm">3. AI Prompt Bridge</strong>
              <p className="helper-text mb-3">
                Copy a ready-made prompt for ChatGPT, Gemini, or Claude, then paste back the JSON.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: '100%' }}
                onClick={handleCopyPrompt}
              >
                <Clipboard size={14} /> Copy Quiz Prompt
              </button>
            </div>
          </div>

          {(showPasteBox || pasteJson) && (
            <div className="mt-4">
              <label className="label">Paste AI JSON Response</label>
              <textarea
                className="textarea"
                placeholder='[{"question": "...", "options": ["A","B","C","D"], "correctIndex": 0, "explanation": "..."}]'
                value={pasteJson}
                onChange={(e) => setPasteJson(e.target.value)}
              />
              <div className="row mt-2" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowPasteBox(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleImportJson}
                >
                  Import Questions
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'manual' && (
        <div className="quiz-question-card">
          <form onSubmit={handleAddManualQuestion}>
            <div className="field">
              <label className="label">Question</label>
              <input
                className="input"
                placeholder="e.g. What is the difference between let and const?"
                value={newQ}
                onChange={(e) => setNewQ(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="label">Answer Options (pick the radio button for the correct one)</label>
              {newOpts.map((opt, idx) => (
                <div key={idx} className="row mb-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={newCorrect === idx}
                    onChange={() => setNewCorrect(idx)}
                  />
                  <input
                    className="input"
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => {
                      const next = [...newOpts];
                      next[idx] = e.target.value;
                      setNewOpts(next);
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="field">
              <label className="label">Explanation (optional)</label>
              <input
                className="input"
                placeholder="Why is this option correct?"
                value={newExplanation}
                onChange={(e) => setNewExplanation(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={14} /> Add Question to Day {day.dayNumber}
            </button>
          </form>

          {activeQuestions.length > 0 && (
            <div className="mt-4">
              <div className="label">Existing Questions ({activeQuestions.length})</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {activeQuestions.map((q, idx) => (
                  <div key={q.id || idx} className="preview-item" style={{ justifyContent: 'space-between' }}>
                    <div style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <strong>{idx + 1}.</strong> {q.question}
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-icon"
                      title="Delete question"
                      onClick={() => handleDeleteQuestion(idx)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
