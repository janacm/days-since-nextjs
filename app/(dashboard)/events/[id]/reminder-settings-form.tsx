'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { updateEventReminder } from '../../actions';

type SaveResult = { error: string } | { saved: true } | null;

async function saveReminder(
  _previous: SaveResult,
  formData: FormData
): Promise<SaveResult> {
  const result = await updateEventReminder(formData);
  return result ?? { saved: true };
}

export function ReminderSettingsForm({
  eventId,
  reminderDays
}: {
  eventId: number;
  reminderDays: number | null;
}) {
  const [enabled, setEnabled] = useState(reminderDays !== null);
  const [days, setDays] = useState(reminderDays?.toString() ?? '');
  const [result, submit, pending] = useActionState(saveReminder, null);

  return (
    <form action={submit} className="space-y-4">
      <input type="hidden" name="id" value={eventId} />
      <fieldset disabled={pending} className="space-y-4">
        <div className="flex items-center space-x-2">
          <Switch
            id="reminder"
            name="reminder"
            checked={enabled}
            onCheckedChange={setEnabled}
          />
          <Label htmlFor="reminder">Set a reminder</Label>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reminderDays">Remind me after (days)</Label>
          <Input
            id="reminderDays"
            name="reminderDays"
            type="number"
            min="1"
            max="2147483647"
            required={enabled}
            disabled={!enabled}
            placeholder="e.g. 30"
            value={days}
            onChange={(event) => setDays(event.target.value)}
          />
        </div>
        <Button type="submit">{pending ? 'Saving…' : 'Save Reminder'}</Button>
      </fieldset>
      {result && ('error' in result ? (
        <p role="alert">{result.error}</p>
      ) : (
        <p role="status">Reminder settings saved.</p>
      ))}
    </form>
  );
}
