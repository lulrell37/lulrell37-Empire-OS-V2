// First thing loaded. Math.hypot is the slowest way there is to measure a distance (it guards against numbers a city never has, and leaves garbage behind), and the game asks some 760
// lines of code for distances, thousands of times a picture. The same answer the plain way (2026-12-27, "i dont want to lag at all").
const slow=Math.hypot;
Math.hypot=function(a,b,c){const n=arguments.length;return n===2?Math.sqrt(a*a+b*b):n===3?Math.sqrt(a*a+b*b+c*c):slow.apply(Math,arguments);};
