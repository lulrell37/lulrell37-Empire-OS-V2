// where each home piece's picture is on the catalogue sheet (bake-shop.mjs bakes them in SHOP order)
import {SHOP} from './homeShop.js';const at={};let n=0;for(const c of SHOP)for(const i of c.items)at[i.key]=n++;
export const SHEET={src:'assets/city/shop/home-shop.webp',cols:15,rows:Math.ceil(n/15),at};
