import { formatTime } from './youtube';

/**
 * Splits a list of videos into daily sessions targeting `dailyMinutes` per day.
 * - Single videos longer than the target are automatically split into timestamped segments.
 * - Shorter playlist videos are grouped together into a day up to the target budget.
 */
export function buildDailyPlan(videos, dailyMinutes = 30) {
  const targetSec = Math.max(5, Number(dailyMinutes) || 30) * 60;
  const graceSec = Math.min(300, Math.round(targetSec * 0.2)); // allow slight overflow for short clips
  const days = [];

  let currentSegments = [];
  let currentDuration = 0;

  const flushDay = () => {
    if (!currentSegments.length) return;
    const dayNumber = days.length + 1;
    const first = currentSegments[0];
    const title =
      currentSegments.length === 1
        ? first.partLabel
          ? `${first.videoTitle} (${first.partLabel})`
          : first.videoTitle
        : `${first.videoTitle} + ${currentSegments.length - 1} more`;

    days.push({
      id: `day-${dayNumber}`,
      dayNumber,
      title,
      totalSeconds: currentDuration,
      segments: currentSegments,
    });
    currentSegments = [];
    currentDuration = 0;
  };

  for (const video of videos) {
    const dur = video.durationSeconds > 0 ? video.durationSeconds : targetSec;
    let offset = 0;
    const totalParts = dur > targetSec + graceSec ? Math.ceil(dur / targetSec) : 1;
    let partIndex = 1;

    while (offset < dur) {
      const remainingVideo = dur - offset;
      const remainingDay = targetSec - currentDuration;

      // If current day already has content and this remaining piece doesn't fit nicely, start a new day
      if (currentSegments.length > 0 && remainingDay < 120) {
        flushDay();
        continue;
      }

      let chunk;
      if (totalParts === 1 && currentSegments.length === 0) {
        chunk = remainingVideo;
      } else if (totalParts === 1 && remainingVideo <= remainingDay + graceSec) {
        chunk = remainingVideo;
      } else if (currentSegments.length > 0 && remainingVideo > remainingDay + graceSec) {
        // Better to keep the video intact or start fresh on next day if it's a normal-sized clip
        if (remainingVideo <= targetSec + graceSec) {
          flushDay();
          continue;
        }
        chunk = remainingDay;
      } else {
        // Split a long video into ~targetSec segments
        chunk = Math.min(remainingVideo, remainingDay > 0 ? remainingDay : targetSec);
        // Avoid leaving a tiny <3min orphan chunk at the very end
        if (remainingVideo - chunk > 0 && remainingVideo - chunk < 180) {
          chunk = remainingVideo;
        }
      }

      const startSeconds = offset;
      const endSeconds = offset + chunk;
      const isSplit = startSeconds > 0 || endSeconds < dur;
      const partLabel = isSplit
        ? `Part ${partIndex} · ${formatTime(startSeconds)}–${formatTime(endSeconds)}`
        : null;

      currentSegments.push({
        segmentId: `${video.id}-${startSeconds}-${endSeconds}`,
        videoId: video.id,
        videoTitle: video.title,
        thumbnail: video.thumbnail || `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
        startSeconds,
        endSeconds,
        durationSeconds: chunk,
        fullDurationSeconds: dur,
        partLabel,
      });

      currentDuration += chunk;
      offset = endSeconds;
      partIndex++;

      if (currentDuration >= targetSec - 60) {
        flushDay();
      }
    }
  }

  flushDay();
  return days;
}

export function getCourseProgress(course) {
  const days = buildDailyPlan(course.videos || [], course.dailyMinutes || 30);
  const completedIds = new Set(course.completedDayIds || []);
  const completedCount = days.filter((d) => completedIds.has(d.id)).length;
  const totalSeconds = days.reduce((acc, d) => acc + d.totalSeconds, 0);
  const completedSeconds = days
    .filter((d) => completedIds.has(d.id))
    .reduce((acc, d) => acc + d.totalSeconds, 0);
  const nextDay = days.find((d) => !completedIds.has(d.id)) || days[days.length - 1] || null;
  const percent = days.length ? Math.round((completedCount / days.length) * 100) : 0;

  return {
    days,
    totalDays: days.length,
    completedCount,
    totalSeconds,
    completedSeconds,
    nextDay,
    percent,
    isFinished: days.length > 0 && completedCount === days.length,
  };
}

export function computeStreak(studyLogDates = []) {
  if (!studyLogDates.length) return 0;
  const unique = Array.from(new Set(studyLogDates)).sort().reverse();
  const today = toDateKey(new Date());
  const yesterday = toDateKey(new Date(Date.now() - 86400000));

  if (unique[0] !== today && unique[0] !== yesterday) return 0;

  let streak = 0;
  let cursor = unique[0] === today ? new Date() : new Date(Date.now() - 86400000);
  const set = new Set(unique);

  while (set.has(toDateKey(cursor))) {
    streak++;
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return streak;
}

export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
