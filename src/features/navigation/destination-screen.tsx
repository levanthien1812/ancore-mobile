import { View } from 'react-native';

import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

import { DestinationIcon } from './destination-link';
import type { Destination } from './destinations';

export function DestinationScreen({ destination, tab = false }: { destination: Destination; tab?: boolean }) {
  return (
    <Screen wide edges={tab ? ['left', 'right'] : ['left', 'right', 'bottom']}>
      {tab && <AppText variant="title" accessibilityRole="header">{destination.title}</AppText>}
      <View className={`items-center gap-3 rounded-3xl border border-light-border bg-light-surface px-6 py-10 dark:border-dark-border dark:bg-dark-surface ${tab ? 'mt-5' : ''}`}>
        <DestinationIcon destination={destination} />
        <AppText variant="heading" className="text-center">Available on Ancore web</AppText>
        <AppText variant="muted" className="text-center">
          This section is still in development for mobile.
        </AppText>
      </View>
    </Screen>
  );
}
