/* @jest-environment node */
import { auth } from '@/lib/auth';
import { PgDialect } from 'drizzle-orm/pg-core';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

process.env.POSTGRES_URL =
  process.env.POSTGRES_URL || 'postgres://user:pass@localhost:5432/dummy';

// Expose mocks via global to avoid hoisting issues

jest.mock('@/lib/auth', () => ({
  auth: jest.fn()
}));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('next/navigation', () => ({ redirect: jest.fn() }));

jest.mock('@/lib/db', () => {
  process.env.POSTGRES_URL =
    process.env.POSTGRES_URL || 'postgres://user:pass@localhost:5432/dummy';
  const actual = jest.requireActual('@/lib/db');
  const mockReturning = jest.fn().mockResolvedValue([{ id: 1 }]);
  const mockValues = jest.fn(() => ({ returning: mockReturning }));
  const mockInsert = jest.fn(() => ({ values: mockValues }));
  const mockWhere = jest.fn(() => ({ returning: mockReturning }));
  const mockSet = jest.fn(() => ({ where: mockWhere }));
  const mockUpdate = jest.fn(() => ({ set: mockSet }));
  let mockSelectResult: any[] = [];
  const mockLimit = jest.fn(() => Promise.resolve(mockSelectResult));
  const mockWhereSelect = jest.fn(() => ({ limit: mockLimit }));
  const mockFrom = jest.fn(() => ({ where: mockWhereSelect, limit: mockLimit }));
  const mockSelect = jest.fn(() => ({ from: mockFrom }));
  const mockCheckEventNameExists = jest.fn().mockResolvedValue(false);

  (global as any).dbTestMocks = {
    mockCheckEventNameExists,
    mockInsert,
    mockValues,
    mockReturning,
    mockUpdate,
    mockSet,
    mockWhere,
    mockSelect,
    mockFrom,
    mockWhereSelect,
    mockLimit,
    setSelectResult: (result: any[]) => {
      mockSelectResult = result;
    }
  };

  return {
    ...actual,
    db: { insert: mockInsert, update: mockUpdate, select: mockSelect },
    events: actual.events,
    checkEventNameExists: mockCheckEventNameExists
  };
});

import {
  addEvent,
  editEvent,
  duplicateEvent,
  updateEventReminder,
  archiveEvent,
  unarchiveEvent
} from '../actions';
import { events } from '@/lib/db';
const mockAuth = auth as unknown as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { email: 'user@example.com' } });
  (global as any).dbTestMocks.setSelectResult([]);
  (global as any).dbTestMocks.mockCheckEventNameExists.mockResolvedValue(false);
});

describe('addEvent', () => {
  it('creates event with reminderDays when provided', async () => {
    const formData = new FormData();
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('reminderDays', '10');

    await addEvent(formData);

    expect((global as any).dbTestMocks.mockInsert).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockValues).toHaveBeenCalledWith(
      expect.objectContaining({ reminderDays: 10 })
    );
    expect(redirect).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('creates event with null reminderDays when not provided', async () => {
    const formData = new FormData();
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await addEvent(formData);

    expect((global as any).dbTestMocks.mockValues).toHaveBeenCalledWith(
      expect.objectContaining({ reminderDays: null })
    );
  });

  it('throws error for invalid reminderDays', async () => {
    const formData = new FormData();
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('reminderDays', '0');

    await expect(addEvent(formData)).rejects.toThrow(
      'Please specify a valid number of days for the reminder'
    );
    expect((global as any).dbTestMocks.mockInsert).not.toHaveBeenCalled();
  });

  it('creates event with isPrivate=true when checkbox is set', async () => {
    const formData = new FormData();
    formData.append('name', 'Private Event');
    formData.append('date', '2025-06-01');
    formData.append('isPrivate', 'on');

    await addEvent(formData);

    expect((global as any).dbTestMocks.mockValues).toHaveBeenCalledWith(
      expect.objectContaining({ isPrivate: true })
    );
  });

  it('creates event with isPrivate=false when checkbox is not set', async () => {
    const formData = new FormData();
    formData.append('name', 'Public Event');
    formData.append('date', '2025-06-01');

    await addEvent(formData);

    expect((global as any).dbTestMocks.mockValues).toHaveBeenCalledWith(
      expect.objectContaining({ isPrivate: false })
    );
  });
});

describe('addEvent duplicate names', () => {
  it('checks the name against the current user before inserting', async () => {
    const formData = new FormData();
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await addEvent(formData);

    expect(
      (global as any).dbTestMocks.mockCheckEventNameExists
    ).toHaveBeenCalledWith('user@example.com', 'Event');
  });

  it('returns an error and does not insert when the name is taken', async () => {
    (global as any).dbTestMocks.mockCheckEventNameExists.mockResolvedValue(
      true
    );
    const formData = new FormData();
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('reminderDays', '10');

    const result = await addEvent(formData);

    expect(result).toEqual({
      error: expect.stringContaining('already have an event with this name')
    });
    expect((global as any).dbTestMocks.mockInsert).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('editEvent', () => {
  it('updates event with reminderDays when provided', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('reminderDays', '5');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockUpdate).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ reminderDays: 5 })
    );
    expect(redirect).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('sets reminderDays to null when not provided', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ reminderDays: null })
    );
  });

  it('updates event with isPrivate=true when provided', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('isPrivate', 'on');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ isPrivate: true })
    );
  });

  it('updates event with isPrivate=false when not provided', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ isPrivate: false })
    );
  });
});

describe('duplicateEvent', () => {
  it('duplicates event with copy suffix', async () => {
    (global as any).dbTestMocks.setSelectResult([
      {
        id: 1,
        userId: 'user@example.com',
        name: 'Original Event',
        date: '2025-06-01T00:00:00.000Z',
        reminderDays: 10,
        isPrivate: true,
        resettable: false,
        reminderSent: true,
        lastReminderSentAt: new Date('2025-06-10T00:00:00.000Z')
      }
    ]);

    const formData = new FormData();
    formData.append('id', '1');

    await duplicateEvent(formData);

    expect((global as any).dbTestMocks.mockInsert).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockValues).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user@example.com',
        name: 'Original Event (Copy)',
        date: '2025-06-01T00:00:00.000Z',
        reminderDays: 10,
        isPrivate: true,
        resettable: false,
        reminderSent: false,
        lastReminderSentAt: null
      })
    );
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('throws when event is not found', async () => {
    (global as any).dbTestMocks.setSelectResult([]);

    const formData = new FormData();
    formData.append('id', '1');

    await expect(duplicateEvent(formData)).rejects.toThrow(
      'Event not found or access denied'
    );
    expect((global as any).dbTestMocks.mockInsert).not.toHaveBeenCalled();
  });

  it('throws when event belongs to different user', async () => {
    (global as any).dbTestMocks.setSelectResult([
      {
        id: 1,
        userId: 'other@example.com',
        name: 'Original Event',
        date: '2025-06-01T00:00:00.000Z',
        reminderDays: null,
        isPrivate: false,
        resettable: true,
        reminderSent: false,
        lastReminderSentAt: null
      }
    ]);

    const formData = new FormData();
    formData.append('id', '1');

    await expect(duplicateEvent(formData)).rejects.toThrow(
      'Event not found or access denied'
    );
    expect((global as any).dbTestMocks.mockInsert).not.toHaveBeenCalled();
  });
});

describe('editEvent duplicate names', () => {
  it('excludes the edited event from the name check', async () => {
    const formData = new FormData();
    formData.append('id', '7');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await editEvent(formData);

    expect(
      (global as any).dbTestMocks.mockCheckEventNameExists
    ).toHaveBeenCalledWith('user@example.com', 'Event', 7);
  });

  it('returns an error and does not update when the name is taken', async () => {
    (global as any).dbTestMocks.mockCheckEventNameExists.mockResolvedValue(
      true
    );
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    const result = await editEvent(formData);

    expect(result).toEqual({
      error: expect.stringContaining('already have an event with this name')
    });
    expect((global as any).dbTestMocks.mockUpdate).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('editEvent ownership and input', () => {
  it('limits the update to events owned by the current user', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await editEvent(formData);

    const { and, eq } = jest.requireActual('drizzle-orm');
    expect((global as any).dbTestMocks.mockWhere).toHaveBeenCalledWith(
      and(eq(events.id, 1), eq(events.userId, 'user@example.com'))
    );
  });

  it('rejects a non-numeric id', async () => {
    const formData = new FormData();
    formData.append('id', 'abc');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await expect(editEvent(formData)).rejects.toThrow('Invalid event id');
    expect((global as any).dbTestMocks.mockUpdate).not.toHaveBeenCalled();
  });
});

describe('event name trimming', () => {
  it('trims the name before checking and saving', async () => {
    const formData = new FormData();
    formData.append('name', '  Dentist  ');
    formData.append('date', '2025-06-01');

    await addEvent(formData);

    expect(
      (global as any).dbTestMocks.mockCheckEventNameExists
    ).toHaveBeenCalledWith('user@example.com', 'Dentist');
    expect((global as any).dbTestMocks.mockValues).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Dentist' })
    );
  });
});

describe('blank names and missing events', () => {
  it('returns an error for a whitespace-only name when adding', async () => {
    const formData = new FormData();
    formData.append('name', '   ');
    formData.append('date', '2025-06-01');

    await expect(addEvent(formData)).resolves.toEqual({
      error: 'Name and date are required'
    });
    expect((global as any).dbTestMocks.mockInsert).not.toHaveBeenCalled();
  });

  it('returns an error for a whitespace-only name when editing', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', '   ');
    formData.append('date', '2025-06-01');

    await expect(editEvent(formData)).resolves.toEqual({
      error: 'Name and date are required'
    });
    expect((global as any).dbTestMocks.mockUpdate).not.toHaveBeenCalled();
  });

  it('returns an error and does not redirect when no owned event matched', async () => {
    (global as any).dbTestMocks.mockReturning.mockResolvedValueOnce([]);
    const formData = new FormData();
    formData.append('id', '99');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await expect(editEvent(formData)).resolves.toEqual({
      error: 'Event not found'
    });
    expect(redirect).not.toHaveBeenCalled();
  });
});


describe('updateEventReminder', () => {
  it('uses the authenticated owner and event id in the update predicate', async () => {
    const form = new FormData();
    form.set('id', '1');
    form.set('reminder', 'on');
    form.set('reminderDays', '7');

    await updateEventReminder(form);

    const { mockSet, mockWhere } = (global as any).dbTestMocks;
    expect(mockSet).toHaveBeenCalledWith({
      reminderDays: 7,
      reminderSent: false,
      lastReminderSentAt: null
    });
    const query = new PgDialect().sqlToQuery(mockWhere.mock.calls[0][0]);
    expect(query.sql).toContain('"events"."user_id"');
    expect(query.params).toEqual([1, 'user@example.com']);
  });

  it('skips cache invalidation when the scoped update matches no event', async () => {
    const form = new FormData();
    form.set('id', '1');
    const { mockReturning } = (global as any).dbTestMocks;
    mockReturning.mockResolvedValueOnce([]);

    await expect(updateEventReminder(form)).resolves.toEqual({ error: 'Event not found' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('editEvent archive flag', () => {
  it('updates event with isArchived when provided', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('isArchived', 'true');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockUpdate).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ isArchived: true })
    );
  });

  it('unarchives when the checkbox is unchecked (field omitted)', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ isArchived: false })
    );
  });
});

describe('archiveEvent', () => {
  it('archives an event by id', async () => {
    const formData = new FormData();
    formData.append('id', '1');

    await archiveEvent(formData);

    expect((global as any).dbTestMocks.mockUpdate).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith({
      isArchived: true
    });
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/events/1');
  });

  it('throws error when user is not logged in', async () => {
    mockAuth.mockResolvedValue(null as any);
    const formData = new FormData();
    formData.append('id', '1');

    await expect(archiveEvent(formData)).rejects.toThrow(
      'You must be logged in to archive an event'
    );
  });
});

describe('unarchiveEvent', () => {
  it('unarchives an event by id', async () => {
    const formData = new FormData();
    formData.append('id', '1');

    await unarchiveEvent(formData);

    expect((global as any).dbTestMocks.mockUpdate).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith({
      isArchived: false
    });
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/events/1');
  });

  it('throws error when user is not logged in', async () => {
    mockAuth.mockResolvedValue(null as any);
    const formData = new FormData();
    formData.append('id', '1');

    await expect(unarchiveEvent(formData)).rejects.toThrow(
      'You must be logged in to unarchive an event'
    );
  });
});
