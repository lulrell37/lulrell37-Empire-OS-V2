# Neighbourhood layout spec (research 2026-12-17)
Source: the research helper's report (web sources listed at the end of each original section). Numbers marked ≈ are design
defaults from common US practice, not cited. Use these when building the new areas (PROGRESS.md "MORE AREAS by income level").

Shared: travel lane 3.0 m (NACTO); parking lane 2.1-2.4 m; local street ROW 15.2 m / paving 8.5-9.1 m; cul-de-sac paving radius
12.2-13.7 m; sidewalk ≈1.5 m residential, 3-6 m downtown; tree lawn ≈1.2-2.4 m; street trees ≈9-12 m apart; lamps ≈30-45 m
residential, 15-25 m downtown; hydrants ≈90-150 m; alleys ≈4.5-6 m ROW; curb 0.15 m.

1 Rowhouse/projects: grid + rear alleys, blocks 90-150 x 60-75 m; lots ≈4.3 x 21 m, zero front setback, marble stoops; 2-3 storey
  flat-roof brick, cornice; corner stores every 1-2 blocks, carryouts, churches, rec centre, courts; public housing 8-14 storey
  slabs on fenced lawns or 2-3 storey garden apartments round courtyards; ≈50-75 du/ha; on-street parking only; wires on poles in
  alleys; boarded houses 5-25% at the low end.
2 Downtown: blocks 80-130 m, ROW 24-30 m, sidewalks 4-6 m, zero setback, shopfronts, garages, decorative lamps 15-25 m, no wires.
  Lofts: 1-6 storey brick/concrete industrial, docks, roll-up doors, Belgian block, murals, breweries.
3 Streetcar suburb: grid with alleys, blocks 150-200 x 60-90 m; lots 12-18 x 30-45 m (R-60 557 m2); front setback 6-9 m; bungalows,
  foursquares, Capes; porches; detached rear garages; 12-25 du/ha; small brick main street; canopy trees; wires.
4 Modern subdivision: arterial→collector→loops/cul-de-sacs (bulbs with 6-10 lots), 1-3 entrances with a stone sign; lots 20-25 x
  35-40 m (R-90 836 m2); setback 7.5-12 m; split-levels/colonials with front 2-car garage; townhouse pods; HOA pool, tot lot,
  stormwater pond; strip mall + gas station at the arterial; 7-15 du/ha; buried wires; mailbox clusters.
5 Nice suburb: lots 0.2-0.5 ha (R-200 1858 m2, 30.5 m wide); setback 12-20 m; 300-550 m2 houses, 3-car side garages; 2.5-5 du/ha.
6 Estates / Empire Hills: lots 0.8-4+ ha (RE-2); private winding 6-7 m roads, no curbs; guardhouse + boom gate; estate gates on
  stone piers, 50-300 m drives to motor courts; 700-2000+ m2 houses, pool house, tennis; country club; hedges and walls hide houses.
7 Old-money historic: townhouse lots 6-9 x 30-40 m, 3-4 storey brick/brownstone, raised stoops, iron fences; embassies 20-40 m lots
  with flags; brick sidewalks, cast-iron lamps 20-30 m; circle park with a fountain; Roland-Park-type big houses on curving hills.
8 Waterfront: promenade 6-12 m, piers 15-30 m, marina slips 4-6 x 10-20 m; condo/hotel towers 8-25 storeys; Fells-Point rowhouse grid
  behind; crab houses, fish market, water taxi.
9 Rural edge: trailer lots ≈12 x 30 m, 17-25 du/ha, 6-7.5 m gravel lanes, single-wides 4.3 x 18-24 m, double-wides 8.5 x 15-20 m,
  sheds, propane tanks; main street of 1-3 storey brick blocks, angle parking, diner, hardware, post office, VFW, white church.
10 Latveria old town: streets 5-10 m, lanes 2-4 m; main square (Kraków 200 x 200 m; small towns 0.2-0.5 ha); burgage plots 5-13 m
  wide x 30-80 m deep; 3-5 storeys, eaves 10-16 m, roofs 45-60° red tile; arcades 3-4 m; walls 8-12 m high with towers every
  40-80 m and gate towers; castle on a crag 40-100 m above; Gothic cathedral tower 60-100 m; pastel stucco, cobbles, wall lanterns;
  Sighișoara: three lengthways streets on the hill crossed by stepped passages.

NPC schedules: sleep 9.0 h (ATUS 2024); 70% leave for work 6-9 am, peak 7-8; commute ≈27 min; school runs 7:15-8:30 and
2:30-3:45; outdoor peak 5-8 pm; weekends 1-2 h later; ≈10% out after 11 pm (more downtown). Per area: rowhouse — early/service
shifts, stoop and corner life all evening, church Sunday 10-1, cookouts; downtown — gym 6-7, bars 7 pm-1 am, brunch; streetcar —
dog walks, porches; subdivision — school buses, practice 5-8 pm, Saturday yard work; estates — staff arrive 7-9, golf; historic —
late starts, evening events; waterfront — tourists 10 am-10 pm; rural — trades 5-7 am, retirees home; Latveria — dawn market,
bells, evening promenade 5-8 pm on the square.

## What sits between downtown and the suburbs (looked up 2026-12-26, for "a lot of open area in between some places, especial close to the city")
Going out from downtown a real old east-coast city never stops at a field: (a) tight Victorian rowhouses and midrise flats against the core, (b) rowhouse blocks with light industry mixed in, corner stores, cafes and bars on the corners,
(c) past the city line detached houses on small lots (Philadelphia Fed, "Making sense of urban patterns"; the urban transect, CNU). Real open space there is schoolyards, churchyards, car parks and a few lots where a house came down.
Rowhouse facts: 2-3 storeys, two bays, 12-14 ft (3.7-4.3 m) wide, shared rear alleys, smaller alley houses inside the block, bigger ones on the outer streets, white marble steps people sit on (baltimoreheritage.org, oldhouseonline.com, CHAP).
Our map: `worldPlan.js` already plans **Eastside** (working class: row homes, corner stores; centre 500,-270, about 480 x 340 m, on Eastside Avenue, right next to downtown and Midtown), never built. That is the first one. Then the strips along Harbor
Boulevard (light industry, rail, car lots), between Midtown and the beltway (streetcar suburb), Airport Business Park. Measure the true gaps on the live map before placing anything.
Sources: https://www.philadelphiafed.org/the-economy/regional-economics/making-sense-of-urban-patterns · https://www.cnu.org/node/1943 · https://baltimoreheritage.org/resources/anatomy-of-a-rowhouse/ · https://www.oldhouseonline.com/house-tours/baltimores-varied-row-houses

### The empty land, measured on our map (out/dt/gap.mjs, 2026-12-26)
29% of the land within 600 m of downtown has nothing on it, nearly all of it EAST: x 215-850, z -420 to 300, between downtown / Midtown and the Beltway / the port. Order, outward from downtown as real cities run:
1. **Eastside** (x 260-740, z -430 to -110, on Eastside Avenue): working class. Rowhouse blocks 90-150 x 60-75 m with rear alleys, marble steps, corner stores every 1-2 blocks, a carryout, a laundromat, a barber, a church, a rec centre with its court, a
   schoolyard, the metro stop (480,-230), a few boarded houses and lots where a house came down (one made a garden). Row fronts are new models (ours); outsides and public insides only, no homes inside.
2. **The works strip** (x 330-800, z -100 to 170, along Harbor Boulevard to the port): brick workshops turned lofts, body shop, scrap yard, self storage, rail spur, truck stop, the Factories pin.
3. **Streetcar suburb** (north of Eastside to the Beltway, z -560 to -430): middle income, small detached houses with porches on 12-18 m lots, a small brick main street.
4. **Riverfront Park and Empire Stadium**, **Airport Business Park** (both already planned), then the trailer park / rural edge past the Beltway on Old Mill Road.
Existing by income: Empire Hills (wealthy), Lakeside (upper middle), the Suburbs (middle), downtown (mixed). What is missing is everything below middle.
