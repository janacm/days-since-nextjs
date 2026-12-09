import { todayIsoDate } from '@/lib/date-input';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { AddEventForm } from './add-event-form';
import { auth } from '@/lib/auth';
import { getEvents } from '@/lib/db';
import { redirect } from 'next/navigation';

export default async function AddEventPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect('/login');
  }

  const events = await getEvents(session.user.email);
  const eventNames = Array.from(new Set(events.map((e) => e.name)));

  return (
    <div className="max-w-md mx-auto p-4 md:p-6">
      <Card>
        <CardHeader className="p-4 md:p-6">
          <CardTitle>Add New Event</CardTitle>
        </CardHeader>
        <AddEventForm defaultDate={todayIsoDate()} eventNames={eventNames} />
      </Card>
    </div>
  );
}
