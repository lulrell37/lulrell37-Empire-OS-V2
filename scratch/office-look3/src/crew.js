// The personas are his own team, not strangers (owner, 2026-12-19: "I have no relationship with the personas, they work for me,
// thats not realistic"), and each has their own things he'd walk up and ask for ("not just for ara, thats for all personas, just
// make it specific to them"). No imports: life.js, social.js and the tests read it anywhere.
// work = how they stand with him; asks = [what the menu says, what he says to them] (their real chat answers it).
const W = 'Works for you';
export const CREW = {
  ara: { work: W, asks: [['☀️ Morning brief', 'Give me my morning brief.'], ['📰 Any news?', "What's the latest news I should know?"], ['🗓 My day', "What's on my calendar today and what's next?"], ['✋ What needs me?', 'What is waiting on me right now?'], ['🤝 What is the team on?', 'What is everybody working on right now?']] },
  jarvis: { work: W, asks: [['🔧 What are you building?', 'What are you working on right now and how far along is it?'], ['🚀 Ready to push?', "What's finished and waiting on me to push?"], ['🩺 System check', 'Is everything running right? Anything broken?']] },
  selene: { work: W, asks: [['🎨 Designs', 'What designs are you working on for me?'], ['📱 Instagram', "What's working on Instagram right now?"], ['💡 Post ideas', 'Give me a few content ideas for this week.']] },
  scribe: { work: W, asks: [['📝 My scripts', 'What scripts do you have ready for me?'], ['🎬 New script', 'Write me a fresh script to film today.']] },
  hook: { work: W, asks: [['🪝 Fresh hooks', 'Give me five fresh hooks for my next video.']] },
  stephanie: { work: W, asks: [['📚 My lesson', 'Where did we leave off in my lesson? Pick it up from there.'], ['✖️ Quiz me', 'Give me a multiplication set now.'], ['📖 Books', 'What book is next, and what was the last one about?']] },
  sage: { work: W, asks: [['🔬 Your research', 'What did your last research find?'], ['🧭 What to look into', 'What should we be researching next for my businesses?']] },
  wire: { work: W, asks: [['📰 The news', "What's the latest news that matters to me?"], ['🚨 Anything breaking?', 'Is anything breaking right now?']] },
  woke: { work: W, asks: [['👁 What is real?', "What's being sold to people in the news right now that isn't what it looks like?"], ['🛸 Theory', 'Give me a conspiracy theory and what you really think of it.']] },
  rogue: { work: W, asks: [['🎞 My clips', 'What clips and edits do you have for me?'], ['✂️ What to cut next', 'What should we be cutting next?']] },
  scout: { work: W, asks: [['🎯 Hot leads', 'Who are my hottest leads right now?'], ['✉️ Replies', 'Did anybody write back to our outreach?']] },
  nova: { work: W, asks: [['🧩 The big picture', 'What patterns do you see across everything I have going on?']] },
  pulse: { work: W, asks: [['📈 My numbers', 'How are my numbers looking this week?']] },
  atlas: { work: W, asks: [['💵 My money', 'What came in and went out this month?'], ['📊 Stock calls', 'What stocks do you have for me right now?'], ['🔁 Subscriptions', 'What subscriptions am I paying for and what renews next?']] },
  talon: { work: W, asks: [['📉 Open trades', 'What trades do we have open and how do they look?'], ['💰 Today', 'How did we do today?'], ['🧭 Market read', 'What is your read on gold and Bitcoin right now?']] },
  haven: { work: 'Your doctor', asks: [['❤️ My health', 'How is my health looking this week?'], ['😴 My sleep', 'How did I sleep?'], ['🍽 Food today', 'How am I doing on food, protein and water today?']] },
  aisha: { work: 'Your lawyer', asks: [['⚖️ Legal check', 'Is there anything legal I need to handle for my businesses?'], ['🏛 Politics, plain', "What's going on in politics, in plain English?"]] },
  abraham: { work: 'Your pastor', asks: [['📖 A word', 'Give me a word from scripture for today.'], ['🙏 Pray with me', 'Pray with me.']] },
  batman: { work: 'Your ally', asks: [['🦇 Training', "What's my training today?"], ['♟ Strategy', 'How would you attack what is in front of me this week?']] },
  doom: { work: 'Your ally', asks: [['👑 Your view', 'How would you run my empire this week?']] },
  andrew: { work: 'Your coach', asks: [['🔥 Hold me to it', 'What did I say I would do, and did I do it?']] },
  pen: { work: W, asks: [['✒️ A prompt', 'Help me write a strong prompt.']] },
  forge: { work: W, asks: [['🏭 Batch', 'What content should we batch this week?']] },
  herald: { work: W, asks: [['📣 What is going out?', 'What is scheduled to go out?']] },
};
export const CREW_FRIEND = 65;   // where they start: they know him and talk to him every day
const ALIAS = { stephanie_lab: 'stephanie', stephanie_home: 'stephanie', batman_cave: 'batman' };
// one relationship per persona, whichever of their figures or contact cards he is looking at
export const crewId = (id) => { const s = String(id || '').replace(/^persona:/, ''), k = ALIAS[s] || s; return Object.prototype.hasOwnProperty.call(CREW, k) ? k : null; };
