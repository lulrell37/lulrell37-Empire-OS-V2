// Is Mr. Burrus looking at this persona's chat right now? A voiced reply plays only when he is; otherwise it is saved unread
// and voiced when he comes back (CommandScreen). Owner, 2026-12-13: "the reply appears in the chat log, but I hear nothing
// until I close and reopen the app". Opening a persona's chat from the game's Speak button (the side window) or a map
// landmark set the screen's level to 'orb', a name left over from the old orb galaxy; the check only accepted 'desk', so
// every reply there counted as "he walked away": saved silently, never spoken. Now the chat is "present" when the side
// window is open, when the text chat is on screen, or at the 3D desk, for that persona in a direct chat.
// node server/scripts/test-chat-presence.js
export function presentFor(s,pid){
  if(!s||!pid)return false;
  if(!s.focused||s.mode!=='direct'||s.active!==pid)return false;
  if(s.embedOpen)return true;   // the game's side window (focused = open): he is right beside the persona
  return s.view==='text'||s.view==='activity'||s.level==='desk'||s.level==='orb';
}
// opening a persona straight into its chat (game Speak, map landmark): the face-to-face level
export const OPEN_LEVEL='desk';
