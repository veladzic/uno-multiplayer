const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const generateRoomCode = (length = 6): string => {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const index = Math.floor(Math.random() * alphabet.length);
    code += alphabet[index];
  }
  return code;
};

export const generateId = (): string =>
  Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
