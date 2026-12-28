// One switch for a release: false hides the way into the mod shops until they have been played through in the game (the phone's Car app is always there).
// Then the shops stand with nobody to wave him in, and a damaged car is mended from its own menu, so he is never without his car.
// ON since 2026-12-28 on the owner's word ("push the mod shop with no check and keep repair it feature in game incase it breaks"): the car's own menu keeps "Repair it" beside the shops (lifeplay.js).
const ON=true;
export const NEW_CARS=ON||typeof location!=='undefined'&&/[?&]newcars=1/.test(location.search||'');
