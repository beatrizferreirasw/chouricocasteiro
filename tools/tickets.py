"""The two collectible boarding passes, drawn as SVG.
   python3 tools/tickets.py OUT      -> OUT/out.html and OUT/back.html (1160 x 660, transparent)
   Take a picture of each page with a headless browser at 1.5x and save it as assets/img/tickets/<name>.webp."""
import math, pathlib, random, sys
OUT = pathlib.Path(sys.argv[1]); IMG = (pathlib.Path(__file__).resolve().parent.parent / "assets/img/hedgehog").as_uri()
W, H, P = 1160, 660, 822                                                        # P = the perforation
L2, L3 = (f'letter-spacing="{n}"' for n in (2, 3))
INK, GOLD, CREAM = "#17233f", "#b98a3a", "#fbf3df"

def outline(m, c, side, perf):                                                  # m margin, notch radii: corner, sides, perforation
    a, b, r, t = m, W - m, H - m, H / 2
    return (f"M{a+c},{a} H{P-perf} A{perf},{perf} 0 0 0 {P+perf},{a} H{b-c} A{c},{c} 0 0 0 {b},{a+c} V{t-side} A{side},{side} 0 0 0 {b},{t+side} V{r-c} A{c},{c} 0 0 0 {b-c},{r} "
            f"H{P+perf} A{perf},{perf} 0 0 0 {P-perf},{r} H{a+c} A{c},{c} 0 0 0 {a},{r-c} V{t+side} A{side},{side} 0 0 0 {a},{t-side} V{a+c} A{c},{c} 0 0 0 {a+c},{a} Z")
def star(x, y, s, col=GOLD): k = s * .16; return f'<path fill="{col}" d="M{x},{y-s} Q{x+k},{y-k} {x+s*.7},{y} Q{x+k},{y+k} {x},{y+s} Q{x-k},{y+k} {x-s*.7},{y} Q{x-k},{y-k} {x},{y-s}Z"/>'
def star5(x, y, s, extra): return f'<polygon {extra} points="' + " ".join(f"{x+math.sin(i*math.pi/5)*(s if i%2==0 else s*.45):.1f},{y-math.cos(i*math.pi/5)*(s if i%2==0 else s*.45):.1f}" for i in range(10)) + '"/>'
def scallop(x, y, r, n, d): return "M" + " L".join(f"{x+math.cos(a)*(r+d*math.cos(n*a)):.1f},{y+math.sin(a)*(r+d*math.cos(n*a)):.1f}" for a in [i*math.tau/360 for i in range(360)]) + "Z"
def curl(x, y, sx, sy): return f'<g transform="translate({x},{y}) scale({sx},{sy})" fill="none" stroke="#e9c46f" stroke-width="3.4" stroke-linecap="round"><path d="M0,70 C0,20 20,0 70,0 M8,62 C30,60 40,44 30,34 C20,26 10,38 20,44 M62,8 C60,30 44,40 34,30 M70,4 C92,2 104,16 94,24 C86,30 78,20 86,15 M4,70 C2,92 16,104 24,94 C30,86 20,78 15,86"/><circle cx="46" cy="46" r="3" fill="#e9c46f"/></g>'
def plane(x, y, s, col="#ee6a1f"): return f'<path transform="translate({x},{y}) scale({s})" fill="{col}" d="M24,0 C24,-3 20,-4 16,-4 L6,-4 L-6,-20 L-11,-20 L-4,-4 L-14,-4 L-19,-10 L-23,-10 L-19,0 L-23,10 L-19,10 L-14,4 L-4,4 L-11,20 L-6,20 L6,4 L16,4 C20,4 24,3 24,0Z"/>'
def bars(x, y, w, h, seed):
    rnd, out, cx = random.Random(seed), "", 0
    while cx < w - 6: b = rnd.choice([2, 2, 3, 4, 6]); out += f'<rect x="{x+cx}" y="{y}" width="{b}" height="{h}"/>'; cx += b + rnd.choice([2, 3, 4])
    return f'<g fill="{INK}">{out}</g>'
def waves(x, y, w, n, col, o): return f'<g fill="none" stroke="{col}" stroke-width="2.6" opacity="{o}">' + "".join(f'<path d="M{x},{y+i*13} ' + " ".join(f"q{w/8},{-11 if k%2 else 11} {w/4},0" for k in range(4)) + '"/>' for i in range(n)) + "</g>"
def parliament(x, y, s, col, o):
    sp = "".join(f'<path d="M{a},0 V-{h} l7,-26 l7,26 V0"/>' for a, h in [(-172, 58), (-118, 48), (-62, 74), (48, 74), (104, 48), (158, 58)])
    win = "".join(f'<path d="M{a},0 V-22 q5,-9 10,0 V0"/>' for a in range(-150, 150, 24) if not -46 < a < 40)
    return f'<g transform="translate({x},{y}) scale({s})" fill="none" stroke="{col}" stroke-width="2.6" opacity="{o}"><path d="M-190,0 H190 M-172,-44 H-46 M46,-44 H172 M-46,0 V-78 H46 V0 M-40,-78 C-40,-126 -16,-140 0,-146 C16,-140 40,-126 40,-78 M-20,-78 C-20,-118 -8,-134 0,-146 C8,-134 20,-118 20,-78 M0,-146 V-182 M-7,-172 H7 M-14,0 V-34 q14,-20 28,0 V0"/>{sp}{win}<path d="M-190,14 q24,9 48,0 t48,0 t48,0 t48,0 t48,0 t48,0 t48,0 t44,0"/></g>'
def text(x, y, s, size, col=INK, w=800, anchor="start", extra=""): return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{col}" text-anchor="{anchor}" {extra}>{s}</text>'
def crest(x, y):                                                                 # a shield with a chimney cake, two sprigs and a crown
    return f'<g transform="translate({x},{y})" fill="none" stroke="#e9c46f" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"><path fill="#e9c46f" fill-opacity=".2" d="M-22,-22 H22 V4 C22,20 10,28 0,33 C-10,28 -22,20 -22,4Z"/><path d="M-8,-12 H8 L11,18 H-11Z M-8,-3 L10,-8 M-9,7 L11,1 M-10,15 L11,10"/><path fill="#e9c46f" d="M-15,-29 L-18,-44 L-8,-37 L0,-48 L8,-37 L18,-44 L15,-29Z"/><path d="M-30,-20 C-48,-4 -44,20 -20,34 M30,-20 C48,-4 44,20 20,34 M-40,-6 l-10,-6 M-42,8 l-11,0 M-36,22 l-9,6 M40,-6 l10,-6 M42,8 l11,0 M36,22 l9,6"/></g>'

def ticket(name, i, band, flight, a, b, date, dep, arr):
    night = name == "back"; fr, to = a, b; dark = "url(#night)"
    stub = ""
    if night:
        rnd = random.Random(8); stub = f'<rect x="{P}" y="170" width="{W-P}" height="{H-170}" fill="{dark}"/>' + "".join(f'<circle cx="{rnd.uniform(P+16,W-40):.0f}" cy="{rnd.uniform(186,420):.0f}" r="{rnd.choice([1.2,1.6,2.2])}" fill="#fff" opacity="{rnd.uniform(.5,1):.2f}"/>' for _ in range(70)) + star(905, 236, 13, "#fff") + star(1052, 268, 16, "#ffe7ab") + star(980, 330, 10, "#fff")
        stub += '<path d="M1066,198 A25,25 0 1 1 1048,232 A21,21 0 0 0 1066,198Z" fill="#ffeebf"/>'
        for y, col in ((470, "#41618a"), (500, "#7793b5"), (532, "#c9d6e2")): stub += f'<g fill="{col}">' + "".join(f'<circle cx="{P+20+k*54+(y%40)}" cy="{y+(k*37)%26}" r="{34+(k*13)%16}"/>' for k in range(-1, 7)) + f'<rect x="{P}" y="{y+14}" width="{W-P}" height="200"/></g>'
        stub += f'<path d="{scallop(985,446,66,22,3.4)}" fill="url(#gold)" stroke="#8a5f1c" stroke-width="2"/><circle cx="985" cy="446" r="52" fill="#17233f" stroke="#f6dc98" stroke-width="3"/>' + star5(985, 443, 26, 'fill="url(#gold)"') + "".join(f'<ellipse cx="{985+math.cos(t)*41:.1f}" cy="{446+math.sin(t)*41:.1f}" rx="8" ry="3.4" fill="#e9c46f" transform="rotate({math.degrees(t)+60*(1 if math.cos(t)<0 else -1)+90:.0f} {985+math.cos(t)*41:.1f} {446+math.sin(t)*41:.1f})"/>' for t in [math.pi*k/12 for k in list(range(-3, 11)) + list(range(2, 16))] if abs(math.sin(t)) < .93)
        stub += f'<rect x="872" y="546" width="226" height="70" rx="5" fill="{CREAM}"/>' + bars(882, 553, 208, 56, 5)
    else:
        stub += f'<g transform="rotate(-9 960 240)" fill="none" stroke="#2c5d86" stroke-width="3.6" opacity=".85"><rect x="868" y="192" width="184" height="94" rx="10"/><rect x="876" y="200" width="168" height="78" rx="6" stroke-width="1.8"/></g><g transform="rotate(-9 960 240)" opacity=".88">{text(960,221,"FERIHEGY",16,"#2c5d86",800,"middle",L3)}{text(960,249,"31 DEC",27,"#2c5d86",800,"middle")}{text(960,270,"BUDAPEST",15,"#2c5d86",800,"middle",L2)}</g>'
        stub += f'<g transform="rotate(12 1062 336)" opacity=".85"><path d="M1062,272 L1122,374 H1002Z" fill="none" stroke="#bf3b34" stroke-width="3.6" stroke-linejoin="round"/>{plane(1062,322,.62,"#bf3b34")}{text(1062,350,"BÚÉK",19,"#bf3b34",800,"middle")}{text(1062,366,"DUNA",12,"#bf3b34",800,"middle",L2)}</g>' + waves(1000, 440, 124, 6, GOLD, .4)
        stub += f'<g fill="none" stroke="{GOLD}" stroke-width="2.4" opacity=".55"><circle cx="890" cy="392" r="50"/><circle cx="890" cy="392" r="35"/></g>'
        stub += f'<path d="{scallop(975,450,64,20,4)}" fill="url(#holo)" stroke="#fff" stroke-width="2"/><circle cx="975" cy="450" r="48" fill="none" stroke="#fff" stroke-width="3" opacity=".85"/>' + star5(975, 448, 34, 'fill="#fff" fill-opacity=".35" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"') + bars(872, 552, 226, 62, 3)
    x = 552
    head = "".join(f'<path d="M{430+k*22},36 q60,60 {120-k*8},134" />' for k in range(9))
    body = (star(76, 262, 30) + star(118, 224, 14) + star(112, 306, 12) + star(88, 548, 27) + star(132, 580, 13) + star(520, 214, 11)
        + parliament(676, 588, .74, GOLD, .28)
        + f'<ellipse cx="292" cy="584" rx="160" ry="15" fill="#6b4a1f" opacity=".28" filter="url(#soft)"/><image href="{IMG}/{i}-stand.webp" x="66" y="116" width="456" height="501.6"/>'
        + text(x, 216, "FLIGHT", 25, w=600) + text(x, 262, flight, 46, w=700)
        + text(x, 316, "ROUTE", 21, w=600) + text(x, 361, fr[0], 43, w=700) + text(x, 384, fr[1], 18, w=600) + plane(x+124, 346, .72) + text(x+154, 361, to[0], 43, w=700) + text(x+154, 384, to[1], 18, w=600)
        + text(x, 434, "DATE", 21, w=600) + text(x, 470, date, 34, w=700)
        + text(x, 518, "DEPARTURE", 18, w=600) + text(x, 554, dep, 33, w=700) + text(x+146, 518, "ARRIVAL", 18, w=600) + text(x+146, 554, arr, 33, w=700))
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Avenir Next, Helvetica Neue, Arial, sans-serif"><defs>
<clipPath id="in"><path d="{outline(15,24,30,22)}"/></clipPath>
<clipPath id="stub"><rect x="{P}" width="{W-P}" height="{H}"/></clipPath>
<linearGradient id="paper" x2="1" y2="1"><stop stop-color="#fffaf0"/><stop offset=".55" stop-color="{CREAM}"/><stop offset="1" stop-color="#f1e2c0"/></linearGradient>
<linearGradient id="band" x2="1"><stop stop-color="{band[0]}"/><stop offset="1" stop-color="{band[1]}"/></linearGradient>
<linearGradient id="gold" x2="1" y2="1"><stop stop-color="#fff0bd"/><stop offset=".45" stop-color="#d9a441"/><stop offset=".7" stop-color="#f7dd96"/><stop offset="1" stop-color="#a8751f"/></linearGradient>
<linearGradient id="night" x2="0" y2="1"><stop stop-color="#0f2140"/><stop offset="1" stop-color="#3c5f8b"/></linearGradient>
<linearGradient id="holo" x2="1" y2="1"><stop stop-color="#a9f0e4"/><stop offset=".25" stop-color="#b8c8ff"/><stop offset=".5" stop-color="#f3b6ee"/><stop offset=".75" stop-color="#ffe1a8"/><stop offset="1" stop-color="#9fe6f5"/></linearGradient>
<filter id="soft" x="-20%" y="-100%" width="140%" height="300%"><feGaussianBlur stdDeviation="8"/></filter></defs>
<path d="{outline(2,22,28,20)}" fill="url(#paper)" stroke="#d9c49a" stroke-width="2"/>
<g clip-path="url(#in)"><g clip-path="url(#stub)">{stub}</g><rect width="{W}" height="168" fill="url(#band)"/><rect y="166" width="{W}" height="5" fill="url(#gold)"/>
<g fill="none" stroke="#fff" stroke-width="1.6" opacity=".16">{head}</g>{waves(566,76,110,5,"#e9c46f",.8)}{crest(748,102)}{curl(42,42,.9,.9)}{curl(W-42,42,-.9,.9)}{star(150,78,17,"#f3d589")}{star(122,120,11,"#f3d589")}{star(1010,80,16,"#f3d589")}{star(974,116,10,"#f3d589")}{star(1040,126,9,"#f3d589")}</g>
{body}
<path d="M{P},36 V{H-34}" stroke="{'#9aa7bd' if night else '#8d8371'}" stroke-width="4" stroke-dasharray="9 9"/>
<path d="{outline(15,24,30,22)}" fill="none" stroke="url(#gold)" stroke-width="4"/><path d="{outline(24,25,31,23)}" fill="none" stroke="{GOLD}" stroke-width="1.6" opacity=".7"/></svg>'''
    (OUT / f"{name}.html").write_text(f'<!doctype html><meta charset="utf-8"><style>body{{margin:0;background:transparent}}svg{{display:block}}</style>{svg}')

BSL, BUD = ("BSL", "BASEL"), ("BUD", "BUDAPEST")
ticket("out", 0, ("#f26a12", "#f07f26"), "EZS1211", BSL, BUD, "31 DEC", "18:05", "19:45")
ticket("back", 1, ("#13294b", "#1c3a63"), "EZS1214", BUD, BSL, "3 JAN", "21:20", "23:05")
