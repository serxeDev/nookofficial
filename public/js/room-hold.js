/**
 * The room that is on screen right now.
 *
 * The 3D room lives outside the pages so it keeps running as you move around,
 * so the pages cannot hold it directly. This keeps a handle on it instead.
 */

let current = null;

export const setRoom = (room) => { current = room; };
export const getRoom = () => current;
