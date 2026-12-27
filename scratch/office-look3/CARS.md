# The cars: every one from a real car (owner, 2026-12-27)

"Real cars only. change name and few things like gta does". One real car each, recognisable at a glance; our own name and badge; a FEW details changed (grille, lamps, trim, wheels). Real names stay in THIS file only, never in the game, a model file, a sign or a plate.
Built with `tools/vehicles/hero.py` + `hero_specs.py` (its old header said "never a real car's lines": that rule is replaced by this one). BEFORE each car: photos of the real one from front, side, rear and 3/4, and its published length / width / height / wheelbase / wheel size
(the pairs below are a plan from memory, sizes NOT looked up yet). AFTER: the same four views beside the photos, graded. Replaces the generic `f_*` street fleet, whose families came from "shape numbers" and a random seed.

## Showroom (exists as `h_*`: re-check each against its real car, reshape where it doesn't read as it)
| ours | from | area |
|---|---|---|
| Zenith (blue hypercar, not built) | Bugatti Chiron | Hills |
| Tempesta | Lamborghini Huracan | Hills, downtown nights |
| Serrano GT | Ferrari 812 | Hills |
| Sovereign | Rolls-Royce Ghost | Hills, downtown |
| Bastion | Mercedes G-Class | Hills, downtown |
| Eldora | 1959 Cadillac Eldorado convertible | beach, Eastside show car |
| Marauder 427 | 1967 Shelby GT500 | Eastside, suburbs |
| Kaiser RS | BMW M5 | downtown, Hills |
| Vandal SC (missing tail light) | Dodge Challenger Hellcat | downtown, Eastside |
| Ion | Tesla Model S | downtown, suburbs |
| Summit | Cadillac Escalade | Hills, suburbs, downtown |
| Homestead | Ford F-150 crew cab | suburbs, port |
| Pepper R | Volkswagen Golf GTI | downtown |
| Hachi 86 | Toyota AE86 coupe | port, Eastside |
| Civitas | Toyota Camry | everywhere |

## Street cars to build (plan)
- **Eastside:** Chevrolet Caprice '91, Ford Crown Victoria (also the old police car and taxi), Buick Regal / Grand National '87, Oldsmobile Cutlass Supreme '84, Chevrolet Monte Carlo SS '86, Chevrolet Impala SS '64 (lowrider), Honda Civic '98, Nissan Altima '05, Dodge Charger '08; worn versions with rust, odd panels, a donut spare
- **Downtown:** Toyota Prius (taxi too), Honda Accord, BMW 3 Series, Mercedes S-Class and its long version (limo), Audi A6, Porsche 911, Chevrolet Corvette C8, Chevrolet Suburban (black car)
- **Suburbs:** Honda Odyssey, Toyota RAV4, Honda CR-V, Ford Explorer (also the police SUV), Subaru Outback, Toyota Tacoma, Chevrolet Silverado
- **Port / work:** Ford Transit, Ram ProMaster, Freightliner step van, Isuzu NPR box truck, Ford E-450 ambulance, city bus
- **Beach / offroad:** Jeep Wrangler, Ford Bronco '72, Ford Mustang convertible, Volkswagen Type 2 bus, the lifted Chevrolet K10 '78
- **Hills:** Range Rover, Bentley Continental GT, McLaren 720S, Porsche Taycan, Mercedes 300SL, Jaguar E-Type
- **Bikes:** Yamaha R6, Harley-Davidson Softail, Honda CRF450, Vespa, Honda FourTrax ATV

## Done
| ours | from | changed | grade |
|---|---|---|---|

## Where the showroom stands (looked at 2026-12-27)
The 15 `h_*` cars read as smooth clay next to real photos: no crisp body lines, wrong window shapes, wheels too small, lamps are stickers. None is recognisable as its real car. Grade C. All get rebuilt, not touched up.
Way to look into first: freely licensed (CC0 / CC-BY) detailed models of real cars (Objaverse holds Sketchfab's openly licensed ones), licence and origin checked one by one (nothing ripped from another game), then name, badge, plate and a few details changed, credited in the game's credits. Where there is none good enough: model it ourselves over side / front / rear photos.

## Found 2026-12-27: openly licensed models of real cars (CC-BY, change and use allowed with a credit)
`out/objcars.py` lists 26,765 vehicles, `out/getcars.py` fetches into `out/carsrc/` (never committed), `out/glbinfo.py` (run with `out/py -I`) shows paint / glass / lamps / size of each.
Every one is changed before it goes in (name, badge, plate, grille or lamp detail, wheels) and its maker is credited in the game's credits.
**Left out, origin not clean:** anything by re-uploaders, "I don't own this", other games' part names inside (5ef9b845 and 26ef15ad Tesla), paid-shop part names (2c2fcccd S10, f25df6cb Accord), scans with someone's plate.
| real car | file | made by | goes in as |
|---|---|---|---|
| BMW M3 E30 1986 | 8fa21fe9 | Lexyc16 | new: old German coupe |
| Porsche 911 (930) Turbo 1975 | de1ffd34 | Lexyc16 | new |
| Ferrari Testarossa | 82b38bec | Lexyc16 | new |
| Lamborghini Countach LPI 800-4 | d76b9488 | Lexyc16 | Tempesta |
| Mercedes A45 | 9482f251 | Lexyc16 | hatchback |
| Mazda MX-5 NA | d51fcd44 | Lexyc16 | beach roadster |
| Nissan Skyline R34 | ff8fb225 | Lexyc16 | new |
| Rolls-Royce Ghost | 1f614e80 | kurojishi | Sovereign |
| Corvette C7 | 2b509d1b | Martin Trafas | new |
| Toyota AE86 | 80854ba3 | Martin Trafas | Hachi 86 |
| Nissan Skyline C110 | 1a950b81 | Martin Trafas | new |
| BMW E36 M3 | 762b90ef | Martin Trafas | street |
| Chevrolet Impala 2009 | 35a1d4c5 | Mac CGI | street, taxi, police |
| Chevrolet Monte Carlo SS | 77070028 | loadversus | Eastside old-school |
| Chevrolet Malibu 1982 | 30705ef9 | Neakster | Eastside beater |
| 1980s Cadillac Fleetwood | e0bbaf92 | scorpion81 | Eastside old-school |
| Suzuki Esteem 1998 | 72f36689 | Artem P | Eastside beater |
| Dodge Challenger 1970 | 915d29c2 | Artem P | muscle |
| Lamborghini Gallardo 2010 | ff0eb224 | Artem P | Hills |
| Mercedes E-Class W212 | 119c5e10 | Peter_D | downtown |
| BMW M3 sedan | 981462d1 | stefrolland | Kaiser RS |
| Honda Civic 2016 | ff844e29 | Aldios | street |
| Honda Civic 1998 | b9604dd7 | tiedtke | street |
| Cadillac Escalade ESV 2007 | 4edbe2e7 | 3DDomino | Summit |
| Cadillac CTS 2003 | b2513829 | 3DDomino | street |
| Chevrolet C10 1966 | 0a2ae2ee | Raphael Baget | old pickup |
| Ford Mustang Roush 2019 | c3be292e | _the.render.box_ | new |
