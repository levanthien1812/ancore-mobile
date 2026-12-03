import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { durationLabel } from '@/features/review/review-model';
import { reviewSurface } from '@/features/review/review-setup';
import { useReviewAnimation } from '@/features/review/use-review-animation';
import { MasteryBadge } from '@/features/words/word-card';
import { WordSheet, wordIcons } from '@/features/words/word-controls';
import { displayWordText } from '@/features/words/word-list-model';
import { useAppTheme } from '@/shared/theme/theme';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import type { Quiz, QuizAnswer } from './quiz-contract';
import { outcome, proficiency, retryAnswers } from './quiz-model';
import { AnswerResult } from './quiz-question';

const outcomeStyles = {
  Correct: {
    icon: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
    light: '#166534', dark: '#86efac',
    surface: 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950',
  },
  Incorrect: {
    icon: { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' },
    light: '#991b1b', dark: '#fca5a5',
    surface: 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950',
  },
  Skipped: {
    icon: { ios: 'forward.end.fill', android: 'skip_next', web: 'skip_next' },
    light: '#92400e', dark: '#fcd34d',
    surface: 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950',
  },
  Unreached: {
    icon: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
    light: '#475569', dark: '#cbd5e1',
    surface: 'border-light-border bg-light-background dark:border-dark-border dark:bg-dark-background',
  },
} as const;

function OutcomeIcon({ status, dark }: { status: keyof typeof outcomeStyles; dark: boolean }) {
  const style = outcomeStyles[status];
  return <SymbolView name={style.icon} size={20} tintColor={dark ? style.dark : style.light} accessible={false} />;
}

function artwork(score: number) {
  if (score === 100) return { title: 'Outstanding', image: require('@/assets/review/outstanding.png') };
  if (score >= 85) return { title: 'Awesome', image: require('@/assets/review/awesome.png') };
  if (score >= 70) return { title: 'Good', image: require('@/assets/review/good.png') };
  if (score >= 50) return { title: 'Fair', image: require('@/assets/review/fair.png') };
  return { title: 'Needs practice', image: require('@/assets/review/needs-practice.png') };
}

function MasteryChanges({ quiz }: { quiz: Quiz }) {
  const { words, partial } = proficiency(quiz);
  return (
    <View className="gap-2">
      {words.length === 0 ? <AppText variant="muted">No proficiency levels were recorded for this quiz.</AppText> : <>
        <AppText variant="muted">{partial ? 'These levels reflect the questions with recorded proficiency results.'
          : 'See each word’s level from its first to its last question.'}</AppText>
        {words.map(({ id, word, before, after }) => (
          <View key={id} className="gap-1 rounded-lg border border-light-border p-2 dark:border-dark-border">
            <AppText className="font-semibold">{word}</AppText>
            <View className="flex-row flex-wrap items-center gap-2">
              <MasteryBadge value={before} /><AppText>→</AppText><MasteryBadge value={after} />
            </View>
          </View>
        ))}
      </>}
    </View>
  );
}

function Celebration({ quiz, advance }: { quiz: Quiz; advance: () => void }) {
  const [step, setStep] = useState(0);
  const pulse = useReviewAnimation(step, 310);
  const score = quiz.correctAnswers * 100 / Math.max(quiz.totalQuestions, 1);
  const heading = score === 100 ? 'Perfect score!' : score < 50 ? 'You finished the quiz!' : 'Nice work!';
  return (
    <WordSheet title={step === 0 ? heading : step === 1 ? 'Your quiz score' : 'Word proficiency'} onClose={advance}>
      <View className="gap-4">
        {step === 0 && <>
          <Animated.View style={{ alignSelf: 'center', opacity: pulse,
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }) }] }}>
            <SymbolView name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
              size={52} tintColor="#efa206" accessible={false} />
          </Animated.View>
          <AppText>{score === 100 ? 'You got every question right. Your practice is paying off!'
            : score < 50 ? 'Finishing is progress. Every missed question gives you something to practice.'
              : 'Take a moment to celebrate what you remembered today.'}</AppText>
        </>}
        {step === 1 && <AppText variant="heading">{quiz.correctAnswers} of {quiz.totalQuestions} correct</AppText>}
        {step === 2 && <MasteryChanges quiz={quiz} />}
        <Button label={step < 2 ? 'Continue' : 'See results'} onPress={() => step < 2 ? setStep(step + 1) : advance()} />
      </View>
    </WordSheet>
  );
}

export function QuizResults({ quiz, celebrating, endCelebration, retryMissed, retryQuiz, retrying, history, again }: {
  quiz: Quiz; celebrating: boolean; endCelebration: () => void; retryMissed: () => void; retryQuiz: () => void;
  retrying: boolean; history: () => void; again: () => void;
}) {
  const [open, setOpen] = useState<QuizAnswer>();
  const [prompt, setPrompt] = useState(false);
  const theme = useAppTheme();
  const score = quiz.correctAnswers * 100 / Math.max(quiz.totalQuestions, 1);
  const { title, image } = artwork(score);
  const remaining = retryAnswers(quiz).filter((answer) => !answer.retried).length;
  const canRetry = quiz.preferences.allowRetry && remaining > 0;
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap justify-between gap-2">
        <Button label="New quiz" variant="secondary" onPress={again} />
        <Button label="History" variant="secondary" onPress={history} />
      </View>
      <View className={`${reviewSurface} items-center`}>
        <AppText variant="heading" accessibilityRole="header"
          className="rounded-lg bg-[#efa206] px-3 py-2 text-center text-[#132441]">Quiz Complete!</AppText>
        <Image source={image} contentFit="contain" style={{ width: 145, height: 145 }} accessibilityElementsHidden />
        <AppText variant="heading">{title}</AppText>
        <AppText className="font-semibold">{quiz.correctAnswers} out of {quiz.totalQuestions} correct!</AppText>
        <View className="w-full flex-row flex-wrap justify-center gap-2">
          {([
            ['Score', `${Math.round(score)}%`], ['Time', durationLabel(quiz.durationSeconds)],
            ['Correct', quiz.correctAnswers], ['Incorrect', quiz.wrongAnswers], ['Skipped', quiz.skippedQuestions],
          ] as const).map(([label, value]) => {
            const status = label === 'Score' || label === 'Time' ? undefined : label;
            return (
              <View key={label} className={`min-w-20 items-center gap-1 rounded-lg border px-2 py-1 ${status
                ? outcomeStyles[status].surface : 'border-blue-100 bg-blue-50 dark:border-blue-900 dark:bg-blue-950'}`}>
                <View className="flex-row items-center gap-1">
                  {status && <OutcomeIcon status={status} dark={theme.dark} />}
                  <AppText className="font-bold">{value}</AppText>
                </View>
                <AppText variant="muted" className="text-xs">{label}</AppText>
              </View>
            );
          })}
        </View>
        {canRetry && <Button label="Retry missed questions" onPress={() => setPrompt(true)} />}
      </View>
      <View className={reviewSurface}>
        <AppText variant="heading" accessibilityRole="header">Question details</AppText>
        {quiz.quizAnswers.map((answer, index) => {
          const status = outcome(answer);
          return (
            <Pressable key={answer.id} accessibilityRole="button"
              accessibilityLabel={`Question ${index + 1}, ${status}${answer.retried ? ', retried' : ''}`}
              onPress={() => setOpen(answer)}
              className={`min-h-12 flex-row items-center gap-2 rounded-xl border px-3 py-2 active:opacity-75 ${outcomeStyles[status].surface}`}>
              <OutcomeIcon status={status} dark={theme.dark} />
              <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-x-2">
                <AppText className="font-semibold">Question {index + 1}</AppText>
                {answer.retried && <AppText variant="muted" className="text-xs">Retried</AppText>}
              </View>
              <SymbolView name={wordIcons.right} size={18} tintColor={theme.colors.text} accessible={false} />
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row flex-wrap justify-center gap-2">
        <Button label="Retry quiz" onPress={retryQuiz} busy={retrying} />
        <Button label="Back to List" variant="secondary" onPress={history} />
      </View>
      {celebrating && <Celebration quiz={quiz} advance={() => { endCelebration(); if (canRetry) setPrompt(true); }} />}
      {prompt && (
        <WordSheet title="Retry missed questions?" onClose={() => setPrompt(false)}>
          <View className="gap-3">
            <AppText>{remaining} {remaining === 1 ? 'question' : 'questions'} to practice again.</AppText>
            <AppText variant="muted">Your original score stays the same. The retry round has no time limit.</AppText>
            <View className="flex-row flex-wrap justify-end gap-2">
              <Button label="View results" variant="secondary" onPress={() => setPrompt(false)} />
              <Button label="Start retry" onPress={() => { setPrompt(false); retryMissed(); }} />
            </View>
          </View>
        </WordSheet>
      )}
      {open && (
        <WordSheet title="Question details" onClose={() => setOpen(undefined)}>
          <View className="gap-3">
            <AppText variant="muted">{open.quizQuestion.direction}</AppText>
            {!!open.quizQuestion.question && <AppText variant="heading">{displayWordText(open.quizQuestion.question)}</AppText>}
            <AnswerResult answer={open} />
            {open.retried && <><AppText className="font-semibold">Retry result</AppText><AnswerResult answer={open} retry /></>}
          </View>
        </WordSheet>
      )}
    </View>
  );
}
