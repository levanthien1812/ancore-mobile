export function spellingPrefix(hint: string, letters: string) {
  let index = 0;
  let prefix = '';
  for (let slot = 0; slot < hint.length; slot++) {
    if (hint[slot] !== '_') prefix += hint[slot];
    else if (index < letters.length) prefix += letters[index++];
    else break;
  }
  return prefix;
}

function gapCount(hint: string) {
  return hint.split('_').length - 1;
}

export function editSpelling(hint: string, letters: string, input: string) {
  const previous = spellingPrefix(hint, letters);
  let start = 0;
  while (start < previous.length && previous[start] === input[start]) start++;

  let oldEnd = previous.length;
  let newEnd = input.length;
  while (oldEnd > start && newEnd > start && previous[oldEnd - 1] === input[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }

  const inserted = input.slice(start, newEnd);
  const slots = hint.split('');
  const pastedWord = [input, inserted].find((candidate) => candidate.length === hint.length &&
    slots.every((character, index) => character === '_' || character.toLowerCase() === candidate[index].toLowerCase()));
  if (pastedWord) {
    return { letters: slots.map((character, index) => character === '_' ? pastedWord[index] : '').join(''),
      caret: newEnd === input.length ? hint.length : newEnd };
  }

  let offset = gapCount(hint.slice(0, start));
  let replaced = gapCount(hint.slice(start, oldEnd));
  if (!inserted && !replaced && oldEnd > start && offset > 0) {
    // Backspacing through a given letter removes the preceding editable letter.
    offset--;
    replaced = 1;
  }
  const next = (letters.slice(0, offset) + inserted + letters.slice(offset + replaced)).slice(0, gapCount(hint));
  return { letters: next, caret: spellingPrefix(hint, next.slice(0, offset + inserted.length)).length };
}
