export function statusAppearance(status) {
  return {
    OVERDUE: 'removed',
    'AT RISK': 'moved',
    'NEEDS OWNER': 'new',
    'ON TRACK': 'inprogress',
    DONE: 'success',
    'VACATED BY COURT': 'removed',
    'BLOCKED BY COURT': 'moved',
  }[status] || 'default';
}

export function dueText(daysLeft) {
  if (daysLeft == null) return '';
  if (daysLeft === 0) return 'today';
  if (daysLeft > 0) return `in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
  return `${-daysLeft} day${daysLeft === -1 ? '' : 's'} ago`;
}
