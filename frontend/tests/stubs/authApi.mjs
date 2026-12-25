// The account's seen intros, in memory.
let account = [];
export const _setAccount = (ids) => (account = [...ids]);
export const _account = () => [...account];
export const getSeenIntros = async () => [...account];
export const setSeenIntros = async (_userId, ids) => {
  account = [...ids];
};
