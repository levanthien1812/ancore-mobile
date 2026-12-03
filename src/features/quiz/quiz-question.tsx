import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';

import { pronounce } from '@/features/review/review-audio';
import { ReviewWordAnswer } from '@/features/review/review-card';
import { reviewSurface } from '@/features/review/review-setup';
import { WordChoices, WordIconButton, WordSheet } from '@/features/words/word-controls';
import { displayWordText } from '@/features/words/word-list-model';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import type { QuizAnswer } from './quiz-contract';
import { ChoiceAnswer, MatchingAnswer, TypingAnswer } from './quiz-inputs';
import { matchValues, outcome } from './quiz-model';

export function AnswerResult({ answer, retry = false, openWordDetails }: {
  answer: QuizAnswer; retry?: boolean; openWordDetails?: () => void;
}) {
  const result = outcome(answer, retry);
  const submitted = retry ? answer.userAnswerRetry : answer.userAnswer;
  const solution = answer.quizQuestion.answer;
  const matching = answer.quizQuestion.type === 'Matching';
  return (
    <View className="gap-1 rounded-xl border border-light-border bg-light-background p-3 dark:border-dark-border dark:bg-dark-background">
      <AppText accessibilityLiveRegion="polite" className={`font-bold ${result === 'Correct'
        ? 'text-green-800 dark:text-green-300' : result === 'Incorrect' ? 'text-light-danger dark:text-dark-danger' : ''}`}>
        {result}
      </AppText>
      {submitted && (matching ? Object.entries(matchValues(submitted)).map(([word, definition]) => (
        <AppText key={word} className="text-sm">{word} → {displayWordText(definition)}</AppText>
      )) : <AppText className="text-sm">Your answer: {displayWordText(submitted)}</AppText>)}
      {solution && (matching ? (
        <>
          <AppText className="text-sm font-semibold">Correct matches</AppText>
          {Object.entries(matchValues(solution)).map(([word, definition]) => (
            <AppText key={word} className="text-sm">{word} → {displayWordText(definition)}</AppText>
          ))}
        </>
      ) : <AppText className="text-sm">Correct answer: {displayWordText(solution)}</AppText>)}
      {openWordDetails && (
        <Button label="View word details" variant="secondary" onPress={openWordDetails} className="mt-2 self-start" />
      )}
    </View>
  );
}

export function QuizQuestion({ answer, index, total, limit, retry, revealed, busy, finalStep, feedback, showIpa, includeAudioQuestions,
  submit, next, selectionSound, keySound }: {
  answer: QuizAnswer; index: number; total: number; limit: number; retry: boolean; revealed: boolean;
  busy: boolean; finalStep: boolean; feedback: boolean; showIpa: boolean; includeAudioQuestions: boolean;
  submit: (value: string | null, timedOut: boolean) => void; next: () => void;
  selectionSound: () => void; keySound: () => void;
}) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const [value, choose] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(limit);
  const [details, setDetails] = useState(false);
  const [selectedWord, selectWord] = useState<string>();
  const expired = useRef(false);
  const question = answer.quizQuestion;
  const word = question.words.find((item) => item.id === selectedWord) ?? question.words[0];
  useEffect(() => {
    const change = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => change.remove();
  }, []);
  useEffect(() => {
    if (!limit || revealed || busy || !foreground || !focused) return;
    const tick = setInterval(() => setSeconds((left) => Math.max(0, left - 1)), 1000);
    return () => clearInterval(tick);
  }, [limit, revealed, busy, foreground, focused]);
  useEffect(() => {
    if (limit && seconds === 0 && !expired.current && !revealed && !busy && foreground && focused) {
      expired.current = true;
      submit(value, true);
    }
  }, [limit, seconds, busy, revealed, foreground, focused, submit, value]);
  const disabled = busy || (!!limit && !seconds);
  return (
    <View className={reviewSurface}>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <AppText className="self-start rounded-full bg-[#134686] px-3 py-1 text-xs font-bold text-white">
          {retry ? 'Retry' : 'Question'} {index + 1}/{total}
        </AppText>
        {limit > 0 && !revealed && <AppText variant="muted">{seconds}s remaining</AppText>}
      </View>
      {limit > 0 && !revealed && (
        <View accessibilityRole="progressbar" accessibilityLabel="Time remaining"
          accessibilityValue={{ min: 0, max: limit, now: seconds }} className="overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <View className="h-1.5 rounded-full bg-[#efa206]" style={{ width: `${seconds * 100 / limit}%` }} />
        </View>
      )}
      <AppText variant="muted">{question.direction}</AppText>
      {!!question.question && (
        <View className="flex-row items-center gap-2">
          <AppText variant="heading" accessibilityRole="header" className="flex-1 text-blue-900 dark:text-blue-200">
            {displayWordText(question.question)}
          </AppText>
          {includeAudioQuestions && question.type === 'WordToSynonym' && <WordIconButton icon="sound" label={`Pronounce ${question.question}`}
            onPress={() => pronounce(question.question)} />}
        </View>
      )}
      {revealed ? (feedback ? <AnswerResult answer={answer} retry={retry}
        openWordDetails={word ? () => setDetails(true) : undefined} /> : <AppText>Answer saved.</AppText>)
        : question.type === 'Matching' ? <MatchingAnswer question={question} choose={choose} disabled={disabled} sound={selectionSound} />
          : question.type === 'DefinitionToWord_Typing' ? <TypingAnswer question={question} choose={choose} disabled={disabled} sound={keySound} />
            : <ChoiceAnswer question={question} value={value} choose={choose} disabled={disabled} sound={selectionSound} />}
      {revealed && feedback && word && details && (
        <WordSheet title="Word details" onClose={() => setDetails(false)}>
          <View className="gap-3">
            {question.words.length > 1 && (
              <WordChoices label="Words" value={word.id} onChange={selectWord}
                options={question.words.map((item) => ({ value: item.id, label: item.word }))} />
            )}
            <View className="rounded-xl bg-[#134686] p-4">
              <ReviewWordAnswer key={word.id} word={word} showIpa={showIpa} />
            </View>
          </View>
        </WordSheet>
      )}
      {revealed ? <Button label={finalStep ? retry ? 'Finish retry' : 'Finish quiz' : retry ? 'Next retry' : 'Next'}
        onPress={next} busy={busy} />
        : limit > 0 && !seconds ? <Button label="Save timed-out answer" onPress={() => submit(value, true)} busy={busy} />
          : <View className="flex-row flex-wrap justify-end gap-2">
            <Button label="Skip" variant="secondary" onPress={() => submit(null, false)} disabled={busy} />
            <Button label={feedback ? 'Check answer' : 'Submit answer'} onPress={() => submit(value, false)}
              disabled={!value} busy={busy} />
          </View>}
    </View>
  );
}
