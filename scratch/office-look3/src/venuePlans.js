// The public buildings he can walk into (venues.js): one plan each.
import {precinctPlan} from './precinct.js';
import {hospitalPlan} from './hospital.js';
import {elementaryPlan,highPlan} from './schools.js';
export const VENUE_PLANS={police:precinctPlan,hospital:hospitalPlan,elementary:elementaryPlan,high:highPlan};
