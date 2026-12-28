// One switch for a release: false hides the way into the mod shops until they have been played through in the game (the phone's Car app is always there).
// Then the shops stand with nobody to wave him in, and a damaged car is mended from its own menu, so he is never without his car.
// OFF for the release of 2026-12-28. Turn on: set ON to true. To play it before then, add ?newcars=1 to the page's address (the checks do).
const ON=false;
export const NEW_CARS=ON||typeof location!=='undefined'&&/[?&]newcars=1/.test(location.search||'');
