// Derive both system and local fallback covers from the live dock artwork.
import fs from 'node:fs/promises'
import {createRequire} from 'node:module'
const {chromium}=createRequire(new URL('../tests/e2e/package.json',import.meta.url))('playwright')
const html=await fs.readFile('index.html','utf8')
const gradient=html.match(/<linearGradient id="rg-radio".*?<\/linearGradient>/)[0]
const symbol=html.match(/<symbol id="rg-icon-radio".*?<\/symbol>/)[0]
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-8 -8 80 80">
  <defs>${gradient}${symbol}</defs>
  <rect x="-8" y="-8" width="80" height="80" fill="#19272E"/>
  <use href="#rg-icon-radio" width="64" height="64"/>
</svg>\n`
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:512,height:512}})
 await page.setContent('<style>body{margin:0}</style>'+svg)
 await page.screenshot({path:'data/radio-default.png'})
 await fs.writeFile('data/radio-default.svg',svg)
}finally{await browser.close()}
