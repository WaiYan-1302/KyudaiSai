export function voteAction(currentVote, selectedVote) {
  if (selectedVote !== 1 && selectedVote !== -1) throw new Error('Invalid vote');
  return currentVote === selectedVote ? 'remove' : 'set';
}

export function validComment(body) {
  const trimmed = String(body ?? '').trim();
  return trimmed.length > 0 && trimmed.length <= 600;
}

export function validNickname(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed.length > 0 && trimmed.length <= 40;
}

export function validProposal(values) {
  return values.title.length > 0 && values.title.length <= 80
    && values.description.length > 0 && values.description.length <= 1200
    && Array.isArray(values.formats) && values.formats.length > 0 && values.formats.length <= 5
    && values.example.length <= 300;
}
