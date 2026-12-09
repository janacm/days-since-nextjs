import { todayIsoDate } from '@/lib/date-input';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { AddEventForm } from './add-event-form';

export default function AddEventPage() {
  return (
    <div className="max-w-md mx-auto p-4 md:p-6">
      <Card>
        <CardHeader className="p-4 md:p-6">
          <CardTitle>Add New Event</CardTitle>
        </CardHeader>
        <AddEventForm defaultDate={todayIsoDate()} />
      </Card>
    </div>
  );
}
