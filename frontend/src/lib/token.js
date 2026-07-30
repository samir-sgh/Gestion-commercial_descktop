const USER_KEY = "desktopUser";

export const saveUser = (user) => {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const getSavedUser = () => {
  const savedUser = localStorage.getItem(USER_KEY);

  if (!savedUser) return null;

  try {
    return JSON.parse(savedUser);
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
};

export const clearSavedUser = () => {
  localStorage.removeItem(USER_KEY);
};

export const hasSavedUser = () => {
  return Boolean(getSavedUser());
};