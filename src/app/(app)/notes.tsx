import { destinations } from '@/features/navigation/destinations';
import { DestinationScreen } from '@/features/navigation/destination-screen';

export default function NotesRoute() {
  return <DestinationScreen destination={destinations.notes} />;
}
