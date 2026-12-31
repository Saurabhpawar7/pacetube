export const SAMPLE_COURSES = [
  {
    id: 'course-sample-python',
    title: 'Python for Beginners (30m/Day Plan)',
    sourceType: 'video',
    sourceUrl: 'https://www.youtube.com/watch?v=_uQrJ0TkZlc',
    dailyMinutes: 30,
    createdAt: '2026-12-28T09:00:00Z',
    videos: [
      {
        id: '_uQrJ0TkZlc',
        title: 'Python Full Course for Beginners',
        durationSeconds: 10800, // 3 hours -> auto-split into 6 daily 30-min sessions!
        thumbnail: 'https://i.ytimg.com/vi/_uQrJ0TkZlc/hqdefault.jpg',
      },
    ],
    completedDayIds: [],
    notesByDay: {
      'day-1':
        'Python uses clean indentation instead of curly braces to define code blocks. Variables store values dynamically without explicit type declarations. The input() function always returns a string, so wrap it with int() or float() when doing arithmetic. Strings support indexing, slicing, and formatted f-strings for readable output.',
    },
    quizzesByDay: {
      'day-1': [
        {
          id: 'py-d1-q1',
          question: 'What data type does Python’s input() function always return?',
          options: ['str (string)', 'int (integer)', 'float', 'bool'],
          correctIndex: 0,
          explanation:
            'input() always returns a string, so convert it with int() or float() before performing numeric math.',
        },
        {
          id: 'py-d1-q2',
          question: 'Which Python feature is used to define code blocks inside if-statements and loops?',
          options: ['Consistent indentation', 'Curly braces { }', 'Semicolons ;', 'begin / end keywords'],
          correctIndex: 0,
          explanation: 'Python relies on indentation (typically 4 spaces) to group statements into blocks.',
        },
        {
          id: 'py-d1-q3',
          question: 'Which syntax creates a formatted string literal (f-string) in modern Python?',
          options: ['f"Hello, {name}!"', 'format("Hello, {name}!")', '$"Hello, ${name}!"', '"Hello, " + {name}'],
          correctIndex: 0,
          explanation: 'Prefixing a string with f lets you embed expressions directly inside curly braces {}.',
        },
        {
          id: 'py-d1-q4',
          question: 'What happens if you try to evaluate "Age: " + 25 directly in Python?',
          options: [
            'TypeError because you cannot concatenate str and int',
            'It prints "Age: 25" automatically',
            'It returns 25',
            'SyntaxError before running',
          ],
          correctIndex: 0,
          explanation: 'Python is strongly typed, so convert 25 with str(25) or use an f-string: f"Age: {25}".',
        },
      ],
      'day-2': [
        {
          id: 'py-d2-q1',
          question: 'Which operator checks equality between two values in Python?',
          options: ['==', '=', '===', 'eq'],
          correctIndex: 0,
          explanation: '= assigns a value to a variable, whereas == compares two values for equality.',
        },
        {
          id: 'py-d2-q2',
          question: 'What does a while loop need to avoid running forever?',
          options: [
            'A condition that eventually becomes False (or a break statement)',
            'A return statement on line 1',
            'At least three elif branches',
            'A global variable',
          ],
          correctIndex: 0,
          explanation: 'Update the loop variable inside the loop body or exit with break when the goal is met.',
        },
        {
          id: 'py-d2-q3',
          question: 'What does range(5) generate in a for loop?',
          options: ['0, 1, 2, 3, 4', '1, 2, 3, 4, 5', '0, 1, 2, 3, 4, 5', '1, 2, 3, 4'],
          correctIndex: 0,
          explanation: 'range(n) starts at 0 and stops right before n (exclusive upper bound).',
        },
      ],
    },
    quizScoresByDay: {},
  },
  {
    id: 'course-sample-webdev',
    title: 'Modern Web Dev Basics',
    sourceType: 'playlist',
    sourceUrl: 'https://www.youtube.com/playlist?list=PL4cUxeGkcC9ivBf_eKCPIAYXWzLlPAm6G',
    dailyMinutes: 30,
    createdAt: '2026-12-29T10:00:00Z',
    videos: [
      {
        id: 'UB1O30fR-EE',
        title: 'HTML Crash Course For Absolute Beginners',
        durationSeconds: 3600,
        thumbnail: 'https://i.ytimg.com/vi/UB1O30fR-EE/hqdefault.jpg',
      },
      {
        id: 'yfoY53QXEnI',
        title: 'CSS Crash Course For Absolute Beginners',
        durationSeconds: 5100,
        thumbnail: 'https://i.ytimg.com/vi/yfoY53QXEnI/hqdefault.jpg',
      },
      {
        id: 'hdI2bqOjy3c',
        title: 'JavaScript Crash Course For Beginners',
        durationSeconds: 5400,
        thumbnail: 'https://i.ytimg.com/vi/hdI2bqOjy3c/hqdefault.jpg',
      },
    ],
    completedDayIds: ['day-1'],
    notesByDay: {},
    quizzesByDay: {
      'day-1': [
        {
          id: 'wd-d1-q1',
          question: 'Which HTML element is best for the primary navigation links of a site?',
          options: ['<nav>', '<div class="top">', '<span>', '<head>'],
          correctIndex: 0,
          explanation: 'Semantic <nav> improves accessibility for screen readers and search engines.',
        },
        {
          id: 'wd-d1-q2',
          question: 'Why should every informative <img> tag include an alt attribute?',
          options: [
            'It provides descriptive text for screen readers and broken images',
            'It compresses the image file size automatically',
            'It centers the image horizontally',
            'It makes the image clickable as a link',
          ],
          correctIndex: 0,
          explanation: 'alt text is essential for accessibility and fallback rendering.',
        },
      ],
    },
    quizScoresByDay: {
      'day-1': { score: 2, total: 2, bestPercent: 100, completedAt: '2026-12-30T14:20:00Z' },
    },
  },
];
