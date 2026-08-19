import { initialUsers } from './users';
import { initialComplaints } from './complaints';
import { initialDrivers } from './drivers';

const STORAGE_KEYS = {
  USERS: 'swm_users',
  COMPLAINTS: 'swm_complaints',
  DRIVERS: 'swm_drivers',
  LOGGED_IN_USER: 'swm_logged_in_user'
};

export const initializeLocalStorage = () => {
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(initialUsers));
  }

  if (!localStorage.getItem(STORAGE_KEYS.COMPLAINTS)) {
    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(initialComplaints));
  }

  if (!localStorage.getItem(STORAGE_KEYS.DRIVERS)) {
    localStorage.setItem(STORAGE_KEYS.DRIVERS, JSON.stringify(initialDrivers));
  }
};

export { STORAGE_KEYS };
