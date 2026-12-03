import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { MasteryBadge } from '@/features/words/word-card';
import type { Word } from '@/features/words/word-contract';
import { WordSheet } from '@/features/words/word-controls';
import { useAppTheme } from '@/shared/theme/theme';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { pronounce } from './review-audio';
import { ReviewWordAnswer } from './review-card';
import type { ReviewSession } from './review-contract';
import { durationLabel, ratingOrder, ratings, reviewCounts } from './review-model';
import { reviewSurface } from './review-setup';
import { useReviewAnimation } from './use-review-animation';

function evaluation(total: number, successful: number) {
  if (!total) return require('@/assets/review/road-sign.png');
  const success = successful * 100 / total;
  if (success === 100) return require('@/assets/review/outstanding.png');
  if (success >= 85) return require('@/assets/review/awesome.png');
  if (success >= 70) return require('@/assets/review/good.png');
  if (success >= 50) return require('@/assets/review/fair.png');
  return require('@/assets/review/needs-practice.png');
}

export function ReviewResult({ session, showIpa }: { session: ReviewSession; showIpa?: boolean }) {
  const router = useRouter();
  const [word, setWord] = useState<Word | null>(null);
  const { dark } = useAppTheme();
  const counts = reviewCounts(session);
  const total = session.wordsReviewedCount;
  const quizWords = [...new Set(session.reviews.filter(({ performance }) => performance)
    .map((review) => review.word.word))].slice(0, 20);
  return (
    <View className={`${reviewSurface} bg-blue-50 dark:bg-[#192d4c]`}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-1">
          <AppText variant="heading">You reviewed {total} {total === 1 ? 'word' : 'words'}.</AppText>
          {total > 0 && <AppText variant="muted">{durationLabel(session.durationSeconds)} of review</AppText>}
        </View>
        <Image source={evaluation(total, counts.Good + counts.Easy)} contentFit="contain" style={{ width: 86, height: 86 }}
          accessibilityElementsHidden />
      </View>
      {ratingOrder.map((performance) => {
        const reviews = session.reviews.filter((review) => review.performance === performance);
        if (!reviews.length) return null;
        const { color, label } = ratings[performance];
        return (
          <View key={performance} className="gap-2 rounded-xl border-l-4 bg-light-surface p-3 dark:bg-dark-surface"
            style={{ borderLeftColor: color }}>
            <AppText className="font-semibold">{label} ({reviews.length})</AppText>
            <View className="flex-row flex-wrap gap-2">
              {reviews.map((review) => (
                <Pressable key={review.id} accessibilityRole="button" accessibilityLabel={`View ${review.word.word}`}
                  onPress={() => { setWord(review.word); pronounce(review.word.word); }}
                  className="min-h-11 justify-center rounded-lg border px-2 active:opacity-70"
                  style={{ borderColor: color, backgroundColor: `${color}${dark ? '40' : '19'}` }}>
                  <AppText className="text-sm">{review.word.word}</AppText>
                </Pressable>
              ))}
            </View>
          </View>
        );
      })}
      {!!quizWords.length && <Button label="Generate quiz for these words" variant="secondary"
        onPress={() => router.navigate({ pathname: '/quizzes', params: { words: JSON.stringify(quizWords), tab: 'start' } })} />}
      {word && (
        <WordSheet title={word.word} onClose={() => setWord(null)}>
          <View className="rounded-xl bg-[#134686] p-4"><ReviewWordAnswer word={word} showIpa={showIpa} /></View>
        </WordSheet>
      )}
    </View>
  );
}

function Celebration({ session, streak, close }: { session: ReviewSession; streak?: number; close: () => void }) {
  const [step, setStep] = useState(0);
  const total = session.wordsReviewedCount;
  const pulse = useReviewAnimation(step, 310);
  const titles = ['Review complete!', 'Word proficiency', streak ? `${streak}-day review streak` : 'Keep showing up'];
  return (
    <WordSheet title={titles[step]} onClose={close}>
      <View className="gap-4">
        {step !== 1 && (
          <Animated.View style={{ alignSelf: 'center', opacity: pulse,
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }) }] }}>
            <SymbolView name={step === 0
              ? { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }
              : { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
            size={48} tintColor="#efa206" accessible={false} />
          </Animated.View>
        )}
        {step === 0 && (
          <AppText>You reviewed {total} {total === 1 ? 'word' : 'words'}. Every review helps your vocabulary stick.</AppText>
        )}
        {step === 1 && (
          <View className="gap-2">
            <AppText variant="muted">See the level recorded before and after each word review.</AppText>
            {session.reviews.map(({ id, word, wordLevelBefore, wordLevelAfter }) => wordLevelBefore && wordLevelAfter && (
              <View key={id} className="gap-1 rounded-lg border border-light-border p-2 dark:border-dark-border">
                <AppText className="font-semibold">{word.word}</AppText>
                <View accessibilityLabel={`${wordLevelBefore} to ${wordLevelAfter}`} className="flex-row flex-wrap items-center gap-2">
                  <MasteryBadge value={wordLevelBefore} /><AppText>→</AppText><MasteryBadge value={wordLevelAfter} />
                </View>
              </View>
            ))}
          </View>
        )}
        {step === 2 && (
          <AppText>{streak === undefined ? 'Checking your review streak…' : streak === 1
            ? 'Your streak starts today. Come back tomorrow for day two!'
            : streak > 1 ? 'Come back tomorrow to keep your streak going.'
              : 'Make time for another review tomorrow to build your streak.'}</AppText>
        )}
        <Button label={step === 2 ? 'See results' : 'Continue'} onPress={() => {
          if (step === 2) close();
          else setStep(step + 1);
        }} />
      </View>
    </WordSheet>
  );
}

export function ReviewCompletion({ session, streak, showIpa, again, history, dashboard }: {
  session: ReviewSession; streak?: number; showIpa?: boolean; again: () => void; history: () => void; dashboard: () => void;
}) {
  const [celebrating, setCelebrating] = useState(session.wordsReviewedCount > 0);
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap justify-between gap-2">
        <Button label="New session" variant="secondary" onPress={again} />
        <Button label="History" variant="secondary" onPress={history} />
      </View>
      <AppText variant="heading" accessibilityRole="header" className="text-center text-2xl font-bold">
        {session.wordsReviewedCount > 0 ? 'Session Complete!' : 'Session ended'}
      </AppText>
      <ReviewResult session={session} showIpa={showIpa} />
      <View className="flex-row flex-wrap justify-center gap-2">
        <Button label="Review more" onPress={again} />
        <Button label="Go to Dashboard" variant="secondary" onPress={dashboard} />
      </View>
      {celebrating && <Celebration session={session} streak={streak} close={() => setCelebrating(false)} />}
    </View>
  );
}
