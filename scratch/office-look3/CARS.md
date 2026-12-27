# The cars: every one from a real car (owner, 2026-12-27)

"Real cars only. change name and few things like gta does". One real car each, recognisable at a glance; our own name and badge; a FEW details changed (grille, lamps, trim, wheels). Real names stay in THIS file only, never in the game, a model file, a sign or a plate.



Built with `tools/vehicles/real_specs.py` (which part is what, our name, colour, what is changed) + `real.py` (the converter: true size, our wheels, tyres, brakes, grille, badge, plates, seats; the maker's letters
taken off). `h_<id>` = the showroom and his own cars, `r_<id>` = the street. One: `blender.sh -b -t 4 --python tools/vehicles/real.py -- h_<id>`; many: `bash out/bk.sh <log> ids…`; then `node gen-vehicle-catalog.mjs`,
`node bake-tiny.mjs vehicles r_<id>`, `bash try.sh vehicles r_`. Sources in `out/carsrc/` (never committed), openly licensed (CC BY), makers named in the phone's Credits (`src/credits.js`).
**Origin checked one by one; left out:** re-uploaders, "not my model", anything pulled from another game or a paid shop, scans with someone's plate.

| ours | the real car | file | made by |
|---|---|---|---|
| Halden Kastell RS (`kaiser`) | BMW M3 Sedan topaz blue car | 981462d1 | stefrolland |
| Halden KR Evo (`k3evo`) | BMW M3 Coupe (E30) 1986 | 8fa21fe9 | Lexyc16 |
| Halden Neun T (`neun`) | Porsche 911 (930) Turbo 1975 | de1ffd34 | Lexyc16 |
| Corsario Rosso 12 (`rosso`) | Ferrari Testarossa | 82b38bec | Lexyc16 |
| Corsario Tempesta (`tempesta`) | 2021 Lamborghini Countach LPI 800-4 | d76b9488 | Lexyc16 |
| Kitsune Pepper R (`pepper`) | Mercedes-Benz A45 AMG 2018 | 9482f251 | Lexyc16 |
| Kitsune Shimmer (`mirage`) | Mazda Miata MX-5 NA | d51fcd44 | Lexyc16 |
| Kitsune Raijin (`raijin`) | Nissan Skyline R34 GT-R | ff8fb225 | Lexyc16 |
| Regent Regalia (`sovereign`) | Rolls Royce Ghost | 1f614e80 | kurojishi |
| Brawn Midtowner (`metro`) | Chevrolet Impala 2009 Sedan (Old) | 35a1d4c5 | Mac CGI |
| Brawn Monterro SS (`montclair`) | Chevrolet Monte Carlo SS | 77070028 | loadversus |
| Brawn Mainstay (`mainstay`) | Chevrolet Malibu 82 | 30705ef9 | Neakster |
| Kitsune Pico (`pico`) | Honda Civic Type R -98 | b9604dd7 | tiedtke |
| Halden KR S (`k3s`) | BMW E36 M3 | 762b90ef | Martin Trafas |
| Brawn Thresher (`mako`) | Chevrolet Corvette (C7) | 2b509d1b | Martin Trafas |
| Kitsune Hachi Coupe (`hachi`) | Toyota AE86 Black Limited Kouki | 80854ba3 | Martin Trafas |
| Halden Chancellor E (`senator`) | Mercedes E Class W212 | 119c5e10 | Peter_D |
| Kitsune Civitas (`civitas`) | Honda civic | ff844e29 | Aldios |
| Regent Magnate (`consul`) | 1995 Jaguar XJ12 LWB (X305) | 4b8ca4f0 | Fishboe |
| Stonecrest Pinnacle (`summit`) | Range Rover Sport (2018) | d0820434 | Weitstern |
| Kitsune Vireo (`vireo`) | Suzuki Esteem 1998 (Saul Goodman version) | 72f36689 | Artem P |
| Regent Eldora Brougham (`brougham`) | 1980s Cadillac | e0bbaf92 | scorpion81 |
| Stonecrest Homestead 66 (`homestead66`) | Chevrolet C10 Stepside 1966 | 0a2ae2ee | Raphael Baget |
| Brawn Vandal SC (`vandal`) | dodge challenger demon | c91bea8c | javadbayat |
| Brawn Ravager 427 (`marauder`) | Dodge Challenger 1970 | 915d29c2 | Artem P |
| Corsario Ventara (`vento`) | Lamborghini Gallardo 2010 | ff0eb224 | Artem P |
| Kitsune Ronin GT-X (`ronin`) | Nissan Skyline GT-R C110 Kenmeri '73 | 1a950b81 | Martin Trafas |
| Regent Eldora 59 (`eldora`) | Cadillac Eldorado | 8e212317 | Savelliy 07 |
| Halcyon Nightliner (`skyliner`) | 1953 Buick Skylark Convertible | 2c60afeb | everhard |
| Corsario Zenith (`zenith`) | Koenigsegg Agera Custompaint | 0646cd41 | Miguelangelo Rosario |
| Corsario Fiamma (`fiamma`) | LaFerrari 2013 | f94a48ce | Ciasny |
| Corsario Serrano GT (`serrano`) | Maserati Granturismo Mc Stradale | c4aa1cf6 | Marcos Gigena |
| Volta Iona (`ion`) | Tesla Model Y 2021 | c0a86cac | 763468712 |
| Stonecrest Homestead (`homestead`) | Ford ranger raptor | fffd6f07 | haraldina |
| Regent Bastion (`bastion`) | Land Rover Defender 110 | 5773ec04 | meeww |
| Stonecrest Packrat (`nomad`) | Jeep Wrangler 3D Model | 531f1205 | Suyog modak |
| Halden Basalt (`granite`) | Mercedes-Benz GLE-class (W166) | 1038fbd5 | Savelliy 07 |
| Halden Aurel (`aurel`) | Audi A7 Sportback 2018 55 TFSI | 8a045bc6 | daelus |
| Halden Empyrean 300 (`seraph`) | Mercedes-Benz 300 SL Gullwing | 505241c8 | Lexyc16 |
| Brawn Eldora 63 (`sixtythree`) | Chevrolet Impala 1963 - Home Work 7 (anatomy) | a0330ed5 | Dmitry Borisov |
| Kitsune Parcelo (`courier`) | FedEx van | 554a6a4d | memoov |
| Stonecrest Hauler (`hauler`) | Mercedes-Benz Sprinter | 152f6280 | Savelliy 07 |
| Kitsune Altessa (`altis`) | Nissan Sentra B17 | 4e261bd2 | Davidson |
| Brawn Midtowner Patrol (`patrol`) | Chevrolet Impala 2009 Sedan (Old) | 35a1d4c5 | Mac CGI |
| Brawn Midtowner Cab (`cab`) | Chevrolet Impala 2009 Sedan (Old) | 35a1d4c5 | Mac CGI |
| Stonecrest Hauler Medic (`medic`) | Mercedes-Benz Sprinter | 152f6280 | Savelliy 07 |
| Stonecrest Hauler Box (`boxer`) | Mercedes-Benz Sprinter | 152f6280 | Savelliy 07 |
| Regent Eldora Stretch (`stretch`) | 1980s Cadillac | e0bbaf92 | scorpion81 |
| Stonecrest Homestead Trail (`crawler`) | Ford ranger raptor | fffd6f07 | haraldina |
| his first car (`sedan`, shown as Supercar) | an original concept design; closest real look-alike McLaren 720S, its top speed (212 mph) used | CarConcept | Khronos sample |

## Motorbikes, a scooter and a quad

Built with `tools/vehicles/bike_fit.py` (what each part becomes, true size, bars straightened) + `bike.py`. `h_<id>` = his, `r_<id>` = in traffic with its rider, `p_<id>` = parked. Ridden by `src/bikeRide.js`.

| ours | the real one | file | made by |
|---|---|---|---|
| Corsa Reale Strada 9 (`strada`) | Motorcycle [Ducati Super Sports] | ee644039 | Noah |
| Kitsune MX 250 (`moto`) | Honda CRF 250 4 stroke dirt-bike | 15207bdc | moto man 135 |
| Kitsune Dune 700 (`quad`) | Yamaha raptor ATV | b026fcf1 | moto man 135 |
| Corsa Reale Piccola 150 (`piccola`) | VESPA | bf369977 | Stéphane Agullo |
| Corsa Reale Nero S (`nero`) | 2016 Ducati XDiavel S | 46978b70 | everhard |
| Ironhead Highway King (`highway`) | Harley-Davidson Police | 79dc0029 | Comrade1280 |
| Ironhead Forty-Two (`fortytwo`) | Harley-Davidson WLA | c7a16342 | Antonio Rodriguez |
| Kitsune Taiga 500 (`tundra`) | Yamaha XT 500 | c530d12c | rummsfeld |
| Halden Ace 750 (`ace`) | Cafe Racer motorcycle | dddd830a | oscarherry3d |

Still wanted, no clean source yet: a real minivan, a half-ton American pickup, a full-size American SUV.
