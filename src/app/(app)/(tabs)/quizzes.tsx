import { destinations } from '@/features/navigation/destinations';
import { DestinationScreen } from '@/features/navigation/destination-screen';

export default function QuizzesRoute() {
  return <DestinationScreen destination={destinations.quizzes} tab />;
}
