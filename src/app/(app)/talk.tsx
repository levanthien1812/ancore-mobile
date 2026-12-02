import { destinations } from '@/features/navigation/destinations';
import { DestinationScreen } from '@/features/navigation/destination-screen';

export default function TalkRoute() {
  return <DestinationScreen destination={destinations.talk} />;
}
