// Pure room state. The host runs reduce(); everyone else just renders the result.

export function createRoom(hostId) {
  return { hostId, users: [], queue: [], current: null };
}

function startNext(room, now) {
  const [first, ...rest] = room.queue;
  if (!first) return { ...room, current: null };
  return {
    ...room,
    queue: rest,
    current: { songId: first.songId, singerId: first.requestedBy, startedAt: now },
  };
}

export function reduce(room, action, now) {
  const has = id => room.users.some(u => u.id === id);
  switch (action.type) {
    case 'join': {
      const user = { id: action.id, name: String(action.name || 'Guest').slice(0, 20), color: action.color || '#e0a040' };
      const users = has(action.id)
        ? room.users.map(u => (u.id === action.id ? user : u))
        : [...room.users, user];
      return { ...room, users };
    }
    case 'leave': {
      let next = {
        ...room,
        users: room.users.filter(u => u.id !== action.id),
        queue: room.queue.filter(q => q.requestedBy !== action.id),
      };
      if (room.current && room.current.singerId === action.id) next = startNext(next, now);
      return next;
    }
    case 'enqueue': {
      if (!has(action.by) || !action.songId) return room;
      const queue = [...room.queue, { songId: action.songId, requestedBy: action.by }];
      const next = { ...room, queue };
      return room.current ? next : startNext(next, now);
    }
    case 'next':
      return startNext(room, now);
    case 'skip': {
      if (!room.current) return room;
      if (action.by !== room.current.singerId && action.by !== room.hostId) return room;
      // A skip names the turn it was meant for; ignore it once that turn is over.
      if (action.startedAt != null && action.startedAt !== room.current.startedAt) return room;
      return startNext(room, now);
    }
    default:
      return room;
  }
}
