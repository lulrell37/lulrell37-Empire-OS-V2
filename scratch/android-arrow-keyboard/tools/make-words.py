#!/usr/bin/env python3
"""Makes app/src/main/assets/words.txt, the words the suggestion row knows, from Android's own open-source US English list.

  python3 -I tools/make-words.py

Source: LatinIME (the Android Open Source Project's keyboard), dictionaries/en_US_wordlist.combined.gz and en_GB, Apache License 2.0.
One word a line, in the order of its plain letters (small, no accents, apostrophes kept): the word, then how common it is (0-222).
A word nobody should be offered is known all the same, so it is never "corrected": it carries a minus. `im>I'm` = always put right.
"""
import base64, gzip, os, re, unicodedata, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
URL = 'https://android.googlesource.com/platform/packages/inputmethods/LatinIME/+/refs/heads/main/dictionaries/en_US_wordlist.combined.gz?format=TEXT'

# Words people type every day that the list (2014) doesn't have, or has as rare.
MORE = """
lol 140|lmao 120|lmfao 90|omg 125|idk 120|tbh 105|smh 105|btw 115|fyi 100|brb 90|ngl 95|imo 95|nvm 90|thx 100|ty 90|pls 105|plz 90|ur 105|u 110|r 95|n 95|b 95|c 90|k 95|x 95
y 90|ya 105|yea 115|yep 115|yup 110|nope 115|nah 125|bruh 110|bro 125|bros 90|sis 100|homie 95|homies 85|fam 100|finna 95|tryna 100|gonna 140|wanna 135|gotta 130|gimme 100|lemme 105|cuz 105|cause 125
kinda 115|sorta 95|outta 100|hella 85|dope 95|lit 105|vibe 105|vibes 105|bae 80|goat 100|slay 85|salty 90|yo 110|aight 90|ima 85|imma 90|dawg 85|deadass 75|lowkey 90|highkey 75|sus 85|bougie 75
selfie 100|selfies 90|emoji 105|emojis 95|hashtag 100|hashtags 90|livestream 90|podcast 110|podcasts 100|influencer 90|influencers 85|reels 100|repost 90|unfollow 85|app 130|apps 125|wifi 115|WiFi 90|bluetooth 100
iPhone 115|Android 115|Samsung 115|Instagram 120|TikTok 120|YouTube 125|Snapchat 100|WhatsApp 110|Facebook 125|Telegram 110|Uber 110|Lyft 90|DoorDash 90|Netflix 115|Spotify 110|Venmo 90|PayPal 110|CashApp 85|Zelle 85
Google 135|Gmail 115|ChatGPT 105|OpenAI 95|Claude 105|Grok 90|GitHub 95|Shopify 95|Etsy 100|Printify 80|Stripe 95|Canva 90|CapCut 80|Upwork 85|Replit 75|AI 125|API 100|app's 95
bitcoin 110|Bitcoin 105|crypto 110|Nasdaq 100|forex 85|ETF 85|ETFs 80|dropshipping 75|entrepreneur 105|entrepreneurs 95|startup 105|startups 95|freelancer 85|side hustle 0
fuckin -90|goin 95|nothin 95|somethin 90|doin 95|gettin 90|lookin 90|wassup 95|wyd 90|wya 85|hbu 85|hmu 90|gon 90|ight 85|bouta 85|wtf -100|gtfo -80|haha 110|hahaha 100|ahh 90|shii 75|yessir 90|whatchu 80
rn 85|fr 85|smth 80|abt 80|tmrw 80|tmr 80|ppl 90|gm 85|gn 85|dat 85|dis 85|wit 90|ion 85|nun 80|bday 85|prolly 85|deets 80|legit 95|asap 105
haram 75|halal 85|noche 85|nahh 85|yeahh 80|Gunna 80|Dayvon 75|Brooklynn 75|Destinee 75|vibing 95|vibin 85|tonite 95|nite 95|matcha 95|glutes 95|appts 85|appt 85|pkgs 75|pkg 75|hiit 80|hodl 80|hodling 70|roas 75|reactjs 70|nodejs 70|tiktoks 80|yeet 80|yeeted 75|periodt 85|yas 85|yass 80|bby 85|innit 85
quads 85|delts 75|reps 95|deadlift 90|deadlifts 85|creatine 90|keto 90|macros 90|preworkout 80|airfryer 75|boba 85|ramen 90|hibachi 85|bodega 85|doomscrolling 70|rizz 85|gyat 75|skibidi 75|delulu 75|bussin 85|drip 95|cringe 90|flex 95
Cortez 85|Latrice 80|Montrell 75|Montell 80|Lashawn 75|Latisha 75|Tyrique 75|Kendra 85|Keyshawn 75|Desmond 90|Darius 90|Andre 90|Rodney 90|Reggie 90|Jermaine 85|Jerome 90|Cedric 85|Tevin 75|Travon 75|Devante 75|Davante 75|Donte 80|Lamont 85
shoulda 95|coulda 95|woulda 95|oughta 90|mighta 80|musta 80|welp 90|turnt 90|hunnid 80|hunna 75|wifey 85|hubby 85|thot -80|gpt 90|grwm 75|vlogger 80|omfg 90|hello 140|mf -80|jawn 70|cuh 70|fasho 80|foreal 80|frfr 75
hola 95|gracias 95|mucho 90|donde 85|amigo 95|por 90|favor 105|que 95|como 90|esta 85|todo 85|bien 85|muy 85|pero 85|si 90|te 85|tu 85|mi 95|el 100|la 100|los 95|las 95|bueno 85|buenos 85|buenas 80|dias 80|noches 75|amor 90|casa 95|papi 85|mami 85|abuela 85|abuelo 80
Jayden 85|Jaden 80|Aaliyah 85|Aliyah 80|Devonte 75|Deonte 75|Devin 85|Jaxon 80|Jaxson 80|Jayla 80|Kyla 80|Mya 80|Maya 90|Rae 85|Janae 75|Jaquan 75|Kourtney 80|Dante 90|Darnell 85|Demetrius 80|DeAndre 80|Deshawn 80|Dion 80
Dionne 75|Ebony 85|Imani 80|Jalen 85|Jamal 90|Jamir 70|Javon 75|Jazmin 75|Kareem 85|Keisha 80|Kendrick 85|Kiara 80|Kobe 85|Lakisha 70|Lamar 85|Latoya 80|LeBron 90|Malik 85|Marquis 85|Monique 85|Nia 85|Nevaeh 75|Raheem 75
Rasheed 75|Shanice 75|Shaniqua 70|Shawn 90|Tamika 75|Tanisha 70|Terrell 85|Terrence 85|Tiana 80|Tremaine 75|Trevon 75|Tyrell 80|Tyrone 85|Tyrese 80|Xavier 90|Zion 90|Aiden 85|Ayden 75|Braxton 80|Brayden 75|Caden 75|Kayden 75
Ayla 75|Khloe 80|Zoey 80|Zoe 90|Layla 85|Leilani 80|Liam 90|Mateo 85|Nasir 75|Omari 70|Skylar 80|Kylie 85|Kaylee 80|Kai 85|Quan 75|Trey 85|Tre 80|Ty 90|Dre 90|Jay 100|Kay 90|Bri 80|Nene 70|Nana 90|Pookie 75
login 105|logins 85|signup 95|checkout 100|ecommerce 95|wishlist 90|meetup 90|meetups 80|hotmail 85|howto 60|seo 85|roi 85|mlb 85|nba 95|nfl 95|nhl 80|ppc 60|usr 40|yrs 80|hrs 80|mins 85|lbs 85|tons 110
hoodie 95|hoodies 90|tee 90|tees 85|merch 90|restock 85|preorder 85|dropship 70|reseller 80|username 90|screenshot 95|screenshots 90|timestamp 80|backend 85|frontend 80|chatbot 85|chatbots 80|webhook 60|dashboard 95
smartwatch 80|smartphone 95|smartphones 90|voicemail 90|onboarding 80|workflow 90|workflows 85|deepfake 70|lookup 85|setup 105|backup 100|popup 85|dropdown 80|sync 90|synced 80|unsubscribe 85|vlog 85|vlogs 80|vape 80
Tarell 100|Burrus 100|Selene 85|Aisha 85
""".replace('|side hustle 0', '')

FIX = """i>I|im>I'm|ive>I've|dont>don't|cant>can't|wont>won't|didnt>didn't|doesnt>doesn't|isnt>isn't|wasnt>wasn't|arent>aren't|werent>weren't|couldnt>couldn't
wouldnt>wouldn't|shouldnt>shouldn't|havent>haven't|hasnt>hasn't|hadnt>hadn't|aint>ain't|yall>y'all|thats>that's|whats>what's|theres>there's|heres>here's|wheres>where's
whos>who's|hes>he's|shes>she's|youre>you're|theyre>they're|youll>you'll|theyll>they'll|itll>it'll|youve>you've|theyve>they've|weve>we've|youd>you'd|theyd>they'd
i'm>I'm|i've>I've|i'll>I'll|i'd>I'd|alot>a lot|infact>in fact|tobe>to be|noone>no one|aslong>as long|atleast>at least|eachother>each other|incase>in case|teh>the|monday>Monday|tuesday>Tuesday|wednesday>Wednesday|thursday>Thursday|friday>Friday|saturday>Saturday|sunday>Sunday
january>January|february>February|april>April|june>June|july>July|august>August|september>September|october>October|november>November|december>December"""


def plain(w):
    return ''.join(c for c in unicodedata.normalize('NFD', w.replace('’', "'").lower()) if not unicodedata.combining(c))


def get(url): return gzip.decompress(base64.b64decode(urllib.request.urlopen(url).read())).decode('utf-8')


def main():
    raw, words = get(URL), {}
    for l in raw.splitlines():
        m = re.match(r' word=([^,]*),f=(\d+),flags=([^,]*)(.*)', l)
        if not m or not re.fullmatch(r"[a-z']+", plain(m[1])): continue
        hidden = 'offensive' in m[3] or 'nonword' in m[3] or 'possibly_offensive=true' in m[4]
        words[m[1]] = '-' + m[2] if hidden and m[2] != '0' else '-1' if hidden else m[2]
    # British spellings (colour, cancelled) are words too: known, and offered behind the American ones.
    for m in re.finditer(r'(?m)^ word=([^,]*),f=(\d+),flags=,originalFreq=\d+$', get(URL.replace('en_US', 'en_GB'))):
        if int(m[2]) >= 60 and m[1] not in words and re.fullmatch(r"[a-z']+", plain(m[1])): words[m[1]] = str(int(m[2]) // 2)
    for w in re.split(r'[|\n]', MORE.strip()):
        w, f = w.rsplit(' ', 1)
        if abs(int(f)) > abs(int(words.get(w, 0))): words[w] = f
    out = sorted(((plain(w), w, f) for w, f in words.items()), key=lambda x: (x[0], -abs(int(x[2])), x[1]))
    with open(os.path.join(HERE, '../app/src/main/assets/words.txt'), 'w', encoding='utf-8', newline='\n') as o:
        for x in sorted(re.split(r'[|\n]', FIX)): o.write(x + '\n')
        for p, w, f in out: o.write(w + '\t' + f + '\n')
    print(len(out), 'words')


main()
