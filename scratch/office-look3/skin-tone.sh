# the colour of her skin at face, neck, hands and legs in the bare-colour pictures (ALB=1 node human-shot.mjs out/cal.json out/c, W=440 H=560)
p(){ magick "out/c/$1.png" -crop "$2" +repage -resize 1x1! -format "$3 %[fx:int(255*r)] %[fx:int(255*g)] %[fx:int(255*b)]\n" info:; }
p ${1:-al}1 24x14+258+226 forehead;p ${1:-al}1 12x14+219+350 cheek;p ${1:-al}1 24x8+260+394 chin;p ${1:-al}1 14x18+259+440 neck
p ${1:-al}2 34x40+155+136 thighL;p ${1:-al}2 34x40+270+136 thighR;p ${1:-al}2 30x16+152+234 knee;p ${1:-al}2 20x50+152+310 shin;p ${1:-al}2 6x8+86+94 hand
