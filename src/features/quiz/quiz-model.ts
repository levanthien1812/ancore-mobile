import type { Quiz, QuizAnswer, WordChange } from './quiz-contract';

export function matchValues(value: string | null) {
  try {
    const parsed: unknown = JSON.parse(value ?? 'null');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
    }
  } catch {}
  return {};
}

export function retryAnswers(quiz: Quiz) {
  return quiz.quizAnswers.filter((answer) => answer.isWrong || answer.isSkipped);
}

export function outcome(answer: QuizAnswer, retry = false) {
  if (retry) return answer.userAnswerRetry === null ? 'Skipped' : answer.isCorrectAfterRetry ? 'Correct' : 'Incorrect';
  return answer.isUnreached !== false ? 'Unreached' : answer.isSkipped ? 'Skipped' : answer.isCorrect ? 'Correct' : 'Incorrect';
}

export function proficiency(quiz: Quiz) {
  const changes = new Map<string, WordChange>();
  const saved = quiz.quizAnswers.filter((answer) => answer.isUnreached === false);
  const snapshots = saved.flatMap(({ proficiencyResults }) => proficiencyResults ? [proficiencyResults] : [])
    .sort((left, right) => left.recordedAt.localeCompare(right.recordedAt));
  for (const snapshot of snapshots) {
    for (const change of snapshot.results) {
      const before = changes.get(change.id)?.before ?? change.before;
      changes.set(change.id, { ...change, before });
    }
  }
  return { words: [...changes.values()], partial: snapshots.length < saved.length };
}

export function parseSelection(value?: string) {
  if (!value) return undefined;
  try {
    const words: unknown = JSON.parse(value);
    if (Array.isArray(words) && words.every((word) => typeof word === 'string')) return words.length ? words : undefined;
  } catch {}
  return value.split(',').map((word) => word.trim()).filter(Boolean);
}
