'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Bell, Archive, ArchiveRestore } from 'lucide-react';
import { TableCell, TableRow } from '@/components/ui/table';
import { Event } from '@/lib/db';
import {
  deleteEvent,
  duplicateEvent,
  archiveEvent,
  unarchiveEvent
} from './actions';
import { formatDistanceToNow } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { ResetButton } from './reset-button';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function EventItem({ event }: { event: Event }) {
  const router = useRouter();
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const now = new Date();
  const eventDate = new Date(event.date);

  // Calculate days since
  const daysSince = Math.floor(
    (now.getTime() - eventDate.getTime()) / (1000 * 3600 * 24)
  );

  const lastReminderSentAt = event.lastReminderSentAt
    ? new Date(event.lastReminderSentAt)
    : null;
  const reminderSentToday =
    lastReminderSentAt !== null &&
    lastReminderSentAt.toDateString() === now.toDateString();

  // Format the date
  const formattedDate = eventDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC'
  });

  // Get relative time (e.g., "2 months ago")
  const relativeTime = formatDistanceToNow(eventDate, {
    addSuffix: true
  });

  // Check if reminder is due
  const hasReminder = typeof event.reminderDays === 'number';
  const isReminderDue =
    hasReminder &&
    !event.isArchived &&
    daysSince >= (event.reminderDays ?? 0) &&
    !reminderSentToday;

  let reminderBadgeText: string | null = null;
  if (hasReminder) {
    if (isReminderDue) {
      reminderBadgeText = 'Reminder due!';
    } else if (reminderSentToday) {
      reminderBadgeText = 'Reminder sent today';
    } else {
      const remaining = (event.reminderDays ?? 0) - daysSince;
      reminderBadgeText = `Remind in ${Math.max(remaining, 0)} days`;
    }
  }

  const handleRowClick = (e: React.MouseEvent) => {
    // Don't navigate if clicking on buttons or dropdown
    if (
      (e.target as HTMLElement).closest('button') ||
      (e.target as HTMLElement).closest('[role="menuitem"]')
    ) {
      return;
    }
    if (isResetModalOpen) {
      return;
    }
    router.push(`/events/${event.id}`);
  };

  return (
    <TableRow
      className={`cursor-pointer hover:bg-muted/50 transition-colors ${
        event.isArchived ? 'opacity-70 bg-muted/20' : ''
      }`}
      onClick={handleRowClick}
    >
      <TableCell className="font-medium px-3 py-3 md:py-2">
        <div className="flex items-center gap-2">
          <span className="truncate">{event.name}</span>
          {event.isArchived && (
            <Badge variant="outline" className="shrink-0 text-muted-foreground">
              Archived
            </Badge>
          )}
          {!event.isArchived && hasReminder && reminderBadgeText && (
            <Badge variant={isReminderDue ? 'destructive' : 'secondary'} className="shrink-0">
              <Bell className="h-3 w-3 mr-1" />
              {reminderBadgeText}
            </Badge>
          )}
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap px-3 py-3 md:py-2">{formattedDate}</TableCell>
      <TableCell className="text-center whitespace-nowrap px-3 py-3 md:py-2">
        <span className="text-lg font-bold">{daysSince}</span>
      </TableCell>
      <TableCell className="hidden md:table-cell text-muted-foreground whitespace-nowrap px-3 py-3 md:py-2">
        {relativeTime}
      </TableCell>
      <TableCell className="px-3 py-3 md:py-2">
        <div className="flex items-center gap-2">
          {/* Hide reset UI when resets are disabled */}
          {event.resettable !== false && (
            <ResetButton eventId={event.id} onOpenChange={setIsResetModalOpen} />
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                aria-haspopup="true" 
                size="icon" 
                variant="ghost"
                className="h-10 w-10 min-w-[44px] focus-visible:ring-2"
              >
                <MoreHorizontal className="h-4 w-4" />
                <span className="sr-only">Toggle menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <a href={`/events/${event.id}`}>View Analytics</a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={`/edit/${event.id}`}>Edit</a>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <form action={duplicateEvent}>
                  <input type="hidden" name="id" value={event.id} />
                  <button type="submit" className="w-full text-left">
                    Duplicate
                  </button>
                </form>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <form
                  action={event.isArchived ? unarchiveEvent : archiveEvent}
                  className="w-full"
                >
                  <input type="hidden" name="id" value={event.id} />
                  <button
                    type="submit"
                    className="w-full text-left flex items-center"
                  >
                    {event.isArchived ? (
                      <>
                        <ArchiveRestore className="h-4 w-4 mr-2" />
                        Unarchive
                      </>
                    ) : (
                      <>
                        <Archive className="h-4 w-4 mr-2" />
                        Archive
                      </>
                    )}
                  </button>
                </form>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <form action={deleteEvent}>
                  <input type="hidden" name="id" value={event.id} />
                  <button type="submit" className="w-full text-left">
                    Delete
                  </button>
                </form>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  );
}
