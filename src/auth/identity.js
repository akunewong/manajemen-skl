/** Identitas aktif: mode DEMO memakai role switcher; mode API memakai sesi login. Satu-satunya tempat yang memilih. */
import { IS_DEMO } from '../config/app.js';
import * as demo from './demoSession.js';
import * as real from './session.js';

export const getRole = () => (IS_DEMO ? demo.getRole() : real.getRole());
export const getUserId = () => (IS_DEMO ? demo.getUserId() : real.getUserId());
export const setRole = demo.setRole; // hanya bermakna di mode DEMO
/** Orang untuk avatar/menu: { id, name } (mode API) — mode DEMO dipenuhi pemanggil dari data demo. */
export const getMe = () => { const u = real.getUser(); return u ? { id: u.userId, name: u.fullName || u.username, username: u.username } : null; };
