export function requestKey(): string {
  // The key only deduplicates retries for this signed-in account.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const nibble = Math.floor(Math.random() * 16);
    return (char === 'x' ? nibble : (nibble & 3) | 8).toString(16);
  });
}

