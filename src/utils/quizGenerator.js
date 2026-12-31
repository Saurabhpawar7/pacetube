const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'about', 'have', 'will',
  'into', 'when', 'what', 'which', 'their', 'there', 'they', 'been', 'were', 'also',
  'more', 'some', 'such', 'than', 'then', 'them', 'only', 'just', 'like', 'make',
  'using', 'used', 'very', 'over', 'most', 'each', 'many', 'well', 'does', 'here',
  'where', 'while', 'after', 'before', 'because', 'these', 'those', 'could', 'would',
  'should', 'being', 'between', 'under', 'above', 'through', 'during', 'without',
  'video', 'course', 'tutorial', 'learn', 'today', 'going', 'really', 'thing', 'things',
  'actually', 'pretty', 'right', 'first', 'second', 'third', 'next', 'last', 'every',
]);

function pickKeywords(text, count = 12) {
  const words = (text || '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w.toLowerCase()));
  const freq = {};
  for (const w of words) {
    const key = w.toLowerCase();
    freq[key] = (freq[key] || 0) + 1;
  }
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([w]) => w);
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates practice MCQ questions locally from lecture transcript/notes,
 * falling back to thoughtful reflection & recall questions when notes are sparse.
 */
export function generateSmartLocalQuiz({ dayTitle, courseTitle, notes = '', questionCount = 5 }) {
  const cleanNotes = (notes || '').trim();
  const sentences = cleanNotes
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 35 && s.length <= 220);

  const keywords = pickKeywords(`${cleanNotes} ${dayTitle}`, 20);
  const questions = [];

  if (sentences.length >= 2 && keywords.length >= 4) {
    const usedSentences = new Set();
    for (const sentence of shuffle(sentences)) {
      if (questions.length >= questionCount) break;
      if (usedSentences.has(sentence)) continue;

      const candidate = keywords.find(
        (kw) =>
          kw.length >= 4 &&
          new RegExp(`\\b${kw}\\b`, 'i').test(sentence)
      );
      if (!candidate) continue;

      const regex = new RegExp(`\\b(${candidate})\\b`, 'i');
      const match = sentence.match(regex);
      if (!match) continue;
      const actualWord = match[1];
      const blanked = sentence.replace(regex, '________');

      const distractors = shuffle(
        keywords.filter((kw) => kw.toLowerCase() !== candidate.toLowerCase())
      ).slice(0, 3);
      if (distractors.length < 3) continue;

      const options = shuffle([actualWord, ...distractors]);
      const correctIndex = options.indexOf(actualWord);

      questions.push({
        id: `q-local-${Date.now()}-${questions.length}`,
        question: `Complete the key takeaway from today's lecture:\n"${blanked}"`,
        options,
        correctIndex,
        explanation: `From your lecture notes/transcript: "${sentence}"`,
      });
      usedSentences.add(sentence);
    }
  }

  // Fill remaining slots with active-recall / metacognitive questions tailored to the lecture topic
  const topicLabel = dayTitle || courseTitle || "today's lecture";
  const fallbackTemplates = [
    {
      question: `Which study strategy best reinforces what you just learned in "${topicLabel}"?`,
      options: [
        'Summarizing the core concept in your own words without looking at the video',
        'Re-watching the same clip passively at 2x speed without taking notes',
        'Skipping practice and jumping straight to unrelated topics',
        'Copying timestamps without testing your understanding',
      ],
      correctIndex: 0,
      explanation:
        'Active recall—explaining concepts from memory and testing yourself—dramatically improves long-term retention compared to passive re-watching.',
    },
    {
      question: `When applying ideas from "${topicLabel}" to a real project, what should you verify first?`,
      options: [
        'The underlying inputs, edge cases, and expected outputs',
        'Only the exact variable names the instructor typed',
        'Whether the video thumbnail matches the lesson',
        'Nothing—memorizing the syntax alone is always enough',
      ],
      correctIndex: 0,
      explanation:
        'Focusing on inputs, edge cases, and expected outcomes helps you transfer lecture concepts to real-world problems.',
    },
    {
      question: `What is the best next step if a concept in "${topicLabel}" still feels fuzzy?`,
      options: [
        'Revisit that exact timestamp segment, jot a quick example, and retry a practice question',
        'Abandon the entire course and start a brand-new playlist',
        'Ignore it and hope later modules never depend on it',
        'Watch 3 extra hours tonight to rush ahead',
      ],
      correctIndex: 0,
      explanation:
        'Targeted review of a single confusing timestamp followed by one concrete example beats cramming.',
    },
    {
      question: `Before starting tomorrow's 30-minute session after "${topicLabel}", how can you lock in today's progress?`,
      options: [
        'Spend 2 minutes reviewing today’s missed questions or key notes',
        'Delete all your notes immediately after finishing',
        'Skip the quiz and mark the day complete anyway',
        'Change the course daily target to 5 hours',
      ],
      correctIndex: 0,
      explanation:
        'A brief spaced-repetition recap before the next session builds strong connections between daily lectures.',
    },
    {
      question: `Which habit makes a 30-minute daily YouTube course most effective?`,
      options: [
        'Consistent daily sessions paired with immediate practice questions',
        'Only studying once a month in a 10-hour marathon',
        'Multitasking on social media while the lecture plays',
        'Collecting playlists without scheduling daily chunks',
      ],
      correctIndex: 0,
      explanation:
        'Consistency plus immediate testing turns passive video watching into structured, lasting mastery.',
    },
  ];

  let idx = 0;
  while (questions.length < questionCount && idx < fallbackTemplates.length) {
    questions.push({
      id: `q-fallback-${Date.now()}-${idx}`,
      ...fallbackTemplates[idx],
    });
    idx++;
  }

  return questions.slice(0, questionCount);
}

/**
 * Builds a copy-paste prompt the user can send to ChatGPT, Gemini, or Claude
 * when they don't have an API key configured.
 */
export function buildAIPrompt({ courseTitle, dayTitle, notes = '', questionCount = 5 }) {
  const context = notes.trim()
    ? `\n\nLecture Transcript / Notes:\n"""\n${notes.trim().slice(0, 8000)}\n"""`
    : `\n\n(Base the questions on the topic and title above.)`;

  return `You are a course instructor creating a practice quiz for a student who just finished a 30-minute video lecture.

Course: ${courseTitle}
Today's Lesson: ${dayTitle}${context}

Generate ${questionCount} multiple-choice practice questions testing comprehension and practical application.
Return ONLY a valid JSON array with no markdown code fences or extra text, matching this exact format:
[
  {
    "question": "Clear question text?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Short explanation of why the correct option is right."
  }
]`;
}

/**
 * Parses and validates a JSON quiz array pasted by the user or returned by NVIDIA AI.
 */
export function parseQuizJSON(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Paste a valid JSON array of quiz questions.');
  }
  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Could not find a JSON array [ ... ] in the text.');
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('The JSON array must contain at least one question.');
  }

  return parsed.map((q, idx) => {
    if (!q.question || !Array.isArray(q.options) || q.options.length < 2) {
      throw new Error(`Question ${idx + 1} is missing question text or options array.`);
    }
    const correctIndex = Number.isInteger(q.correctIndex) ? q.correctIndex : 0;
    return {
      id: `q-ai-${Date.now()}-${idx}`,
      question: String(q.question).trim(),
      options: q.options.map((o) => String(o).trim()),
      correctIndex: Math.max(0, Math.min(q.options.length - 1, correctIndex)),
      explanation: q.explanation ? String(q.explanation).trim() : 'Review this concept in the lecture segment.',
    };
  });
}

export const NVIDIA_MODELS = [
  { id: 'nvidia/nemotron-3.5-lightning-30b-a3b', label: 'NVIDIA Nemotron 3.5 Lightning 30B (Recommended)' },
  { id: 'nvidia/nemotron-3.5-super-vl-120b-a12b', label: 'NVIDIA Nemotron 3.5 Super 120B' },
  { id: 'qwen/qwen3-coder-480b-a35b-instruct', label: 'Qwen 3 Coder 480B Instruct' },
  { id: 'meta/llama-3.1-8b-instruct', label: 'Llama 3.1 8B Instruct (Fast)' },
  { id: 'mistralai/mixtral-8x22b-instruct-v0.1', label: 'Mixtral 8x22B Instruct' },
];

export const DEFAULT_NVIDIA_MODEL = NVIDIA_MODELS[0].id;

/**
 * Fetches the live list of active model IDs from the user's NVIDIA account.
 */
export async function fetchLiveNvidiaModels(apiKey) {
  if (!apiKey) {
    throw new Error('Enter your NVIDIA API key first.');
  }
  const res = await fetch('/api/nvidia/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    throw new Error(`Could not fetch models (${res.status}).`);
  }
  const data = await res.json();
  const list = Array.isArray(data?.data) ? data.data : [];
  return list
    .map((m) => m.id)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Calls NVIDIA NIM (OpenAI-compatible) via local Vite proxy (/api/nvidia/chat)
 * using the user's own locally-stored nvapi-... key.
 */
export async function generateQuizWithNvidia({
  apiKey,
  model = DEFAULT_NVIDIA_MODEL,
  courseTitle,
  dayTitle,
  notes = '',
  questionCount = 5,
}) {
  if (!apiKey) {
    throw new Error('Add your NVIDIA API key in Settings first.');
  }
  const prompt = buildAIPrompt({ courseTitle, dayTitle, notes, questionCount });

  const res = await fetch('/api/nvidia/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || DEFAULT_NVIDIA_MODEL,
      messages: [
        {
          role: 'system',
          content:
            'You are an expert course instructor. Respond ONLY with a valid JSON array of multiple-choice questions. No markdown fences, no commentary.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 2048,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    let detail = errText.slice(0, 200);
    try {
      const parsed = JSON.parse(errText);
      detail = parsed?.error?.message || parsed?.detail || parsed?.error || detail;
    } catch {
      // keep raw text snippet
    }
    throw new Error(`NVIDIA API error (${res.status}): ${detail}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return parseQuizJSON(text);
}
