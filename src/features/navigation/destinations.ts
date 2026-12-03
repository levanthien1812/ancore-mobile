import type { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

export type AppSymbol = ComponentProps<typeof SymbolView>['name'];

export type Destination = {
  href: '/words' | '/review' | '/quizzes' | '/notes' | '/talk' | '/activities' | '/settings';
  title: string;
  description: string;
  symbol: AppSymbol;
  tone: 'blue' | 'mint' | 'amber' | 'purple';
};

export const homeSymbol: AppSymbol = { ios: 'house', android: 'home', web: 'home' };
export const moreSymbol: AppSymbol = { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' };

export const destinations = {
  words: {
    href: '/words',
    title: 'Words',
    description: 'Build and browse your vocabulary.',
    symbol: { ios: 'book.closed', android: 'menu_book', web: 'menu_book' },
    tone: 'blue',
  },
  review: {
    href: '/review',
    title: 'Review',
    description: 'Revisit the words you’ve learned.',
    symbol: { ios: 'arrow.clockwise', android: 'replay', web: 'replay' },
    tone: 'mint',
  },
  quizzes: {
    href: '/quizzes',
    title: 'Quizzes',
    description: 'Test your vocabulary.',
    symbol: { ios: 'checkmark.seal', android: 'task_alt', web: 'task_alt' },
    tone: 'amber',
  },
  notes: {
    href: '/notes',
    title: 'Notes',
    description: 'Keep useful phrases and examples.',
    symbol: { ios: 'note.text', android: 'description', web: 'description' },
    tone: 'purple',
  },
  talk: {
    href: '/talk',
    title: 'Talk',
    description: 'Practice English in conversation.',
    symbol: { ios: 'bubble.left.and.bubble.right', android: 'forum', web: 'forum' },
    tone: 'blue',
  },
  activities: {
    href: '/activities',
    title: 'Activities',
    description: 'See your learning history.',
    symbol: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
    tone: 'mint',
  },
  settings: {
    href: '/settings',
    title: 'Settings',
    description: 'Manage your learning preferences and reminders.',
    symbol: { ios: 'gearshape', android: 'settings', web: 'settings' },
    tone: 'blue',
  },
} as const satisfies Record<string, Destination>;

export const studyDestinations = [destinations.words, destinations.review, destinations.quizzes];
export const moreDestinations = [destinations.notes, destinations.talk, destinations.activities, destinations.settings];
