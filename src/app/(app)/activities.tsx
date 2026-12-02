import { destinations } from '@/features/navigation/destinations';
import { DestinationScreen } from '@/features/navigation/destination-screen';

export default function ActivitiesRoute() {
  return <DestinationScreen destination={destinations.activities} />;
}
