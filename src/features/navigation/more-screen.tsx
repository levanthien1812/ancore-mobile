import { View } from 'react-native';

import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

import { DestinationLink } from './destination-link';
import { moreDestinations } from './destinations';

export function MoreScreen() {
  return (
    <Screen wide edges={['left', 'right']}>
      <View className="gap-5">
        <AppText variant="title" accessibilityRole="header">More</AppText>
        <View className="gap-3">
          {moreDestinations.map((destination) => <DestinationLink key={destination.href} destination={destination} />)}
        </View>
      </View>
    </Screen>
  );
}
