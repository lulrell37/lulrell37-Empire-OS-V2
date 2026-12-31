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
adobo 80|afterparty 80|alrighty 80|angsty 80|anywho 80|airfry 80|arsed 80|backcountry 80|backline 80|backstory 80|barista 80|baristas 80|bball 80|bento 80|bitrate 80|boyz 80|bromance 80|bruhh 80|buen 80|buncha 80|cartoonish 80|cheapo 80|chocolatey 80|citrusy 80|copd 80|creatives 80|cringey 80|crocs 80|defund 80|defunded 80|defunding 80|dookie 80|downloader 80|duder 80|eastside 80|elearning 80|elote 80|elotes 80|enuff 80|eshop 80|esport 80|esports 80|exif 80|eyez 80|fairytale 80|fairytales 80|fanfic 80|flowy 80|foto 80|fotos 80|fracking 80|freeplay 80|frontin 80|funnest 80|gameday 80|ganna 80|gimmie 80|glitched 80|glitchy 80|gooder 80|graphene 80|gurl 80|gurls 80|hahahah 80|handsy 80|hangry 80|hoppy 80|hydrogel 80|hipaa 80|iphones 80|justo 80|ketone 80|ketones 80|kickass 80|kidz 80|laggy 80|likey 80|lipo 80|livestreamed 80|livestreamer 80|livestreamers 80|livestreaming 80|livestreams 80|lmaoo 80|lmaooo 80|lolz 80|longform 80|shortform 80|looky 80|lotr 80|mejor 80|melty 80|mkay 80|momento 80|nyah 80|ofc 80|offseason 80|okayy 80|oled 80|opioid 80|opioids 80|otaku 80|pilates 80|pinot 80|playthrough 80|powerplay 80|powerup 80|powerups 80|presidente 80|pyro 80|redditor 80|redditors 80|relogin 80|retinol 80|rewatch 80|rewatched 80|rewatching 80|roomie 80|roomies 80|satay 80|sexting 80|skillz 80|skrrt 80|smdh 80|socal 80|norcal 80|songz 80|southside 80|northside 80|westside 80|statins 80|stripey 80|swole 80|tarde 80|thanx 80|thingies 80|tiempo 80|truther 80|tumblr 80|twerk 80|twerked 80|twerking 80|uploader 80|uploaders 80|usted 80|vape 80|vaped 80|vaping 80|vibey 80|virality 80|vlan 80|vlans 80|wagyu 80|wayback 80|wayy 80|weeknd 80|yess 80|yknow 80|youtuber 80|youtubers 80|youtubed 80|adulting 80|airbnb 80|airbnbs 80|airdropped 80|airpod 80|airpods 80|algos 80|altcoin 80|altcoins 80|anime 80|arroz 80|ashwagandha 80|autofill 80|autoplay 80|autosave 80|ayee 80|ayeee 80|babyboy 80|babygirl 80|babymama 80|backends 80|backtest 80|backtested 80|backtesting 80|balayage 80|banh 80|bestie 80|besties 80|bibimbap 80|birria 80|blockchain 80|bokeh 80|botox 80|broski 80|brudda 80|buggin 80|burpee 80|burpees 80|cappin 80|carnitas 80|cerveza 80|chai 80|chica 80|chico 80|chipotle 80|churro 80|churros 80|claritin 80|clickbait 80|coinbase 80|copywriting 80|corazon 80|cornhole 80|cowork 80|coworking 80|crm 80|crossfit 80|cuando 80|cybersecurity 80|defi 80|devops 80|dinero 80|diy 80|dogecoin 80|doomscroll 80|drippin 80|dropshipper 80|dropshippers 80|durag 80|durags 80|edtech 80|empanada 80|empanadas 80|ethereum 80|feliz 80|fintech 80|flexin 80|ghosted 80|ghosting 80|gaslighting 80|gaslit 80|glamping 80|greenscreen 80|gusta 80|hermana 80|hermano 80|heyy 80|heyyy 80|hiii 80|horchata 80|influencing 80|infosec 80|instacart 80|ipads 80|json 80|kettlebell 80|kettlebells 80|keycap 80|keycaps 80|kombat 80|kombucha 80|kpi 80|kpis 80|lidl 80|lindo 80|linda 80|loca 80|loco 80|locs 80|logouts 80|luv 80|luvs 80|macbook 80|macbooks 80|masala 80|melatonin 80|metamask 80|microblading 80|mucha 80|muchas 80|naan 80|nft 80|nfts 80|nocap 80|nooo 80|offboarding 80|onboarded 80|ozempic 80|paleo 80|paneer 80|parkour 80|photobomb 80|photoshopped 80|pho 80|pickleball 80|pollo 80|porque 80|potus 80|prebiotic 80|probiotic 80|probiotics 80|proptech 80|puede 80|pullups 80|pupusa 80|pupusas 80|queso 80|quiero 80|ransomware 80|roblox 80|rucking 80|saas 80|samosa 80|samosas 80|screencap 80|semaglutide 80|shawarma 80|siempre 80|signups 80|simping 80|simp 80|situationship 80|situationships 80|situps 80|slowmo 80|sooo 80|soooo 80|sriracha 80|stablecoin 80|staycation 80|staycations 80|substack 80|tiene 80|tikka 80|tiktoker 80|tiktokers 80|timelapse 80|timelapses 80|tostada 80|tostadas 80|trabajo 80|trippin 80|tzatziki 80|udon 80|ugc 80|unboxing 80|upsell 80|upselling 80|upsells 80|usdt 80|vamos 80|webhooks 80|wegovy 80|wildin 80|wokeness 80|yoo 80|yooo 80|zyrtec 80|bonita 80|bonito 80|lifelike 80|bling 80|majorly 80|spyder 80|masa 80|tekken 80|useable 80|roubles 80|righty 80|neko 80|Vevo 80|splatoon 80|birdy 80|homme 80|blokes 80|brainer 80|pandit 80|Tilden 80|Kompany 80|crips 80|gato 80|tmobile 80
Moderna 80|Quora 80|Patreon 80|Vimeo 80|SpaceX 80|Publix 80|Grindr 80|Trello 80|Moodle 80|DeWalt 80|Moet 80|Wentz 80|Weasley 80|Frodo 80|Thanos 80|Sasuke 80|Palatine 80|Palpatine 80|Zoro 80|Frieza 80|Hokage 80|Boseman 80|Cavill 80|Voight 80|Dunaway 80|Daughtry 80|Fergusson 80|Brokaw 80|Foxx 80|Yachty 80|Flocka 80|Glorilla 80|Lando 80|Ohtani 80|Adidas 80|iWatch 80|iMessage 80|iMessages 80|PUBG 80|CrossFit 80|Juneteenth 80|SCOTUS 80|Southwell 80|Airbnb 80|AirPods 80|Aldi 80|Anacostia 80|Accokeek 80|Hyattsville 80|Anakin 80|Binance 80|Bojangles 80|Cardi 80|Ciroc 80|Cloudflare 80|Deadpool 80|Doncic 80|Dumbledore 80|Embiid 80|Fendi 80|Figma 80|Flotus 80|Fortnite 80|Gabbana 80|Gamora 80|Ghibli 80|Giannis 80|GitLab 80|Givenchy 80|GoDaddy 80|Goku 80|GoPro 80|Grogu 80|Grubhub 80|Haaland 80|Hagrid 80|Hela 80|Hennessy 80|HomeGoods 80|Jokic 80|Kanye 80|Kelce 80|Kylo 80|LaCroix 80|LaMelo 80|Latto 80|Loki 80|Ludacris 80|Luffy 80|Luka 80|Mahomes 80|Mbappe 80|Messi 80|Midjourney 80|Migos 80|Minaj 80|Moana 80|Moncler 80|Naruto 80|Netlify 80|Neymar 80|Nyquil 80|Dayquil 80|Padme 80|Pikachu 80|Popeyes 80|Postmates 80|Postgres 80|Quavo 80|Rihanna 80|Robinhood 80|Ronaldo 80|Saquon 80|Sheetz 80|Solana 80|Squarespace 80|Supabase 80|Tupac 80|Valorant 80|Vegeta 80|Vercel 80|Voldemort 80|Wakanda 80|Walgreens 80|Wayfair 80|Webflow 80|Webull 80|Wembanyama 80|Wingstop 80|Yeezy 80|Yeezys 80|Walmart 80|Costco 80|Encanto 80|Kade 80|Zaid 80|Megyn 80|Aoife 80|Cian 80|Cillian 80|Yair 80|Lovie 80|Pressley 80|Rosey 80|Traylor 80|Jazmine 80|Phillipe 80|Nickie 80|Bethan 80|Keren 80|Kellen 80|Bremner 80|Newsome 80|Goodell 80|Buffett 80|Newtown 80|Crowe 80|Higgs 80|Barclays 80|Bloomberg 80|Oskar 80|Micheal 80|Riker 80|Rogan 80|Jeffery 80|Carrey 80|Nadal 80|Mercer 80|Boone 80|Miley 80|Mohamed 80|Hasan 80|Tomas 80|Nico 80|Branson 80|Giuliani 80|Schumer 80|Bilal 80|Bader 80|Rigby 80|Zayn 80|Maddison 80|Everly 80|Joon 80|Hackett 80|Dundas 80|Renner 80|Norah 80|Lovett 80|Digby 80|Banksy 80|Cassini 80|Halliday 80|Holliday 80|Tarek 80|Javed 80|Allman 80|Reardon 80|Rodrigues 80|Garner 80|Kaufmann 80|Hoffmann 80|Hollande 80|Andersson 80|Chesney 80|Waddell 80|Sandford 80|Morrell 80|Tywin 80|Vikas 80|Sameer 80|Mohamad 80|Rangel 80|Shaheed 80|Yasir 80|Lemmon 80|Haight 80|Wasatch 80|Gardena 80|Haswell 80|Citrix 80|CentOS 80|Yandex 80|Mendes 80|Fernandes 80|Sanchez 80|Cortes 80|Skylar 80|Fouad 80|Nikolaj 80|Aleksander 80|Isabela 80|Luca 80|Uttar 80|Sharma 80|Sama 80|Salman 80|Sami 80|Dunne 80|Brees 80|Bucs 80|Cavs 80|Habs 80|Niners 80|Barcelona 80|Whitmer 80|Moody 80|Kaepernick 80|Lausd 80|Cinemax 80|Olay 80|Husted 80|Trant 80|Granderson 80|Faried 80
skank -80|fugly -80|jizz -80|milf -80|milfs -80|xvideos -80|kike -80|kikes -80|blowjob -80|strapon -80|tard -80|tards -80|crackhead -80|shitty -80|shittier -80|shitshow -80|bullshitting -80|fuckboy -80|fuckboys -80|fucked -80|bitches -80|bitching -80|niggas -80|nigga -80|hoes -80|hoe -80
Tarell 100|Burrus 100|Selene 85|Aisha 85
""".replace('|side hustle 0', '')

FIX = """i>I|im>I'm|ive>I've|dont>don't|cant>can't|wont>won't|didnt>didn't|doesnt>doesn't|isnt>isn't|wasnt>wasn't|arent>aren't|werent>weren't|couldnt>couldn't
wouldnt>wouldn't|shouldnt>shouldn't|havent>haven't|hasnt>hasn't|hadnt>hadn't|aint>ain't|yall>y'all|thats>that's|whats>what's|theres>there's|heres>here's|wheres>where's
whos>who's|hes>he's|shes>she's|youre>you're|theyre>they're|youll>you'll|theyll>they'll|itll>it'll|youve>you've|theyve>they've|weve>we've|youd>you'd|theyd>they'd
i'm>I'm|i've>I've|i'll>I'll|i'd>I'd|alot>a lot|infact>in fact|tobe>to be|noone>no one|aslong>as long|atleast>at least|eachother>each other|incase>in case|teh>the|monday>Monday|tuesday>Tuesday|wednesday>Wednesday|thursday>Thursday|friday>Friday|saturday>Saturday|sunday>Sunday
january>January|february>February|april>April|june>June|july>July|august>August|september>September|october>October|november>November|december>December
iknow>I know|ithink>I think|ilook>I look|ihave>I have|iwant>I want|ineed>I need|ilike>I like|iam>I am|ido>I do|ican>I can|isaid>I said|itold>I told|igot>I got|ilove>I love|imiss>I miss|iguess>I guess|iwas>I was|iwill>I will|iwould>I would|icould>I could|ishould>I should|idid>I did|ijust>I just|ifeel>I feel|imean>I mean|ihope>I hope|isee>I see|isaw>I saw|iwent>I went|iwish>I wish|ihate>I hate|ireally>I really|inever>I never|ialways>I always|ithought>I thought|istill>I still|ialso>I also|idont>I don't|icant>I can't|ididnt>I didn't|iwont>I won't|igotta>I gotta|iwanna>I wanna|igave>I gave|iheard>I heard|ifound>I found|ileft>I left|imade>I made"""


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
