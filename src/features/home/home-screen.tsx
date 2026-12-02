import { Image } from 'expo-image';
import { Text, useWindowDimensions, View } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { DestinationLink } from '@/features/navigation/destination-link';
import { moreDestinations, studyDestinations, type Destination } from '@/features/navigation/destinations';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

function DashboardSection({ title, items }: { title: string; items: readonly Destination[] }) {
  return (
    <View className="min-w-0 gap-3 md:flex-1">
      <AppText variant="heading" accessibilityRole="header">{title}</AppText>
      {items.map((item) => <DestinationLink key={item.href} destination={item} />)}
    </View>
  );
}

export function HomeScreen() {
  const name = useSessionStore(({ state }) =>
    state.status === 'signedIn' ? state.user.name?.trim().split(/\s+/)[0] : undefined,
  );
  const { width, fontScale } = useWindowDimensions();
  const showIllustration = width >= 360 && fontScale < 1.4;

  return (
    <Screen wide edges={['left', 'right']}>
      <View className="gap-7">
        <View className="min-h-44 flex-row items-center gap-3 overflow-hidden rounded-3xl bg-[#183672] px-5 py-6 dark:bg-[#233e78]">
          <View className="min-w-0 flex-1 gap-2">
            <Text accessibilityRole="header" className="text-3xl font-bold tracking-tight text-white">
              {name ? `Welcome back, ${name}` : 'Welcome to Ancore'}
            </Text>
            <Text className="text-base leading-6 text-[#dce7ff]">Choose what to practice today.</Text>
          </View>
          {showIllustration && (
            <Image
              source={require('@/assets/images/learning-fire.png')}
              accessible={false}
              contentFit="contain"
              style={{ width: width >= 768 ? 172 : 112, height: 130 }}
            />
          )}
        </View>
        <View className="gap-6 md:flex-row md:items-start">
          <DashboardSection title="Study" items={studyDestinations} />
          <DashboardSection title="Explore" items={moreDestinations} />
        </View>
      </View>
    </Screen>
  );
}
