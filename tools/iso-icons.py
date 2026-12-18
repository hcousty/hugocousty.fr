# Génère les pictos isométriques des cartes (accueil : ads, web, crm, data ;
# agences : setup, structure, tests, tracking, lock, book, invoice ;
# formulaire : other).
# Usage : python3 tools/iso-icons.py sortie.json, puis coller chaque <svg> dans la page.
import math, json, sys
C=math.cos(math.radians(30)); S=0.5
def P(x,y,z): return ((x-y)*C, (x+y)*S - z)
def fmt(v): return ('%.2f'%v).rstrip('0').rstrip('.')
def poly(pts): return 'M'+' L'.join(fmt(a)+' '+fmt(b) for a,b in pts)+'Z'
def line(a,b): return 'M%s %sL%s %s'%(fmt(a[0]),fmt(a[1]),fmt(b[0]),fmt(b[1]))

def prism(fp, z0, z1, extra_top=None):
    """fp: footprint polygon (x,y) counterclockwise seen from above. Returns list of (depth, d) faces."""
    faces=[]
    n=len(fp)
    # orientation
    area=sum(fp[i][0]*fp[(i+1)%n][1]-fp[(i+1)%n][0]*fp[i][1] for i in range(n))
    for i in range(n):
        (x0,y0),(x1,y1)=fp[i],fp[(i+1)%n]
        ex,ey=x1-x0,y1-y0
        # outward normal
        nx,ny=(ey,-ex) if area>0 else (-ey,ex)
        if nx+ny>1e-9:
            q=[P(x0,y0,z0),P(x1,y1,z0),P(x1,y1,z1),P(x0,y0,z1)]
            faces.append(((x0+x1)/2+(y0+y1)/2, poly(q)))
    faces.sort(key=lambda f:f[0])
    out=[f[1] for f in faces]
    out.append(poly([P(x,y,z1) for x,y in fp]))
    return out
def box(x0,y0,z0,x1,y1,z1):
    return prism([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],z0,z1)

def group(cls, paths, lines=()):
    s='<g class="%s">'%cls if cls else '<g>'
    for d in paths: s+='<path d="%s"/>'%d
    if lines: s+='<path class="ln" d="%s"/>'%''.join(lines)
    return s+'</g>'

def render(name, groups, size=64, pad=3):
    # groups: list of (cls, paths, lines, pts) ; compute bbox from all path numbers
    import re
    nums=[]
    for g in groups:
        for d in g[1]+list(g[2]):
            nums+= [float(v) for v in re.findall(r'-?\d+\.?\d*', d)]
    xs=nums[0::2]; ys=nums[1::2]
    minx,maxx,miny,maxy=min(xs),max(xs),min(ys),max(ys)
    w,h=maxx-minx,maxy-miny
    sc=(size-2*pad)/max(w,h)
    tx=pad+((size-2*pad)-w*sc)/2-minx*sc; ty=pad+((size-2*pad)-h*sc)/2-miny*sc
    body=''.join(group(c,p,l) for c,p,l in groups)
    return ('<svg class="iso-icon iso-icon--%s" viewBox="0 0 %d %d" aria-hidden="true"><g transform="translate(%s %s) scale(%s)">%s</g></svg>'
            %(name,size,size,fmt(tx),fmt(ty),('%.4f'%sc).rstrip('0'),body))

def smooth_prism(fp, sharp, z0, z1):
    """Prism whose visible walls are merged across smooth vertices (sharp[i] False),
    so a curved wall is one outline, not a fan of segments."""
    n=len(fp)
    area=sum(fp[i][0]*fp[(i+1)%n][1]-fp[(i+1)%n][0]*fp[i][1] for i in range(n))
    vis=[]
    for i in range(n):
        (x0,y0),(x1,y1)=fp[i],fp[(i+1)%n]
        ex,ey=x1-x0,y1-y0
        nx,ny=(ey,-ex) if area>0 else (-ey,ex)
        vis.append(nx+ny>1e-9)
    # runs of visible edges, broken at sharp vertices
    runs=[];cur=None
    start=next(i for i in range(n) if not vis[i] or sharp[i])
    for k in range(n):
        i=(start+k)%n
        if vis[i]:
            if cur is not None and not sharp[i]: cur.append(i)
            else:
                if cur: runs.append(cur)
                cur=[i]
        else:
            if cur: runs.append(cur); cur=None
    if cur: runs.append(cur)
    faces=[]
    for r in runs:
        pts=[fp[r[0]]]+[fp[(i+1)%n] for i in r]
        top=[P(x,y,z1) for x,y in pts]; bot=[P(x,y,z0) for x,y in pts][::-1]
        dep=sum(x+y for x,y in pts)/len(pts)
        faces.append((dep, poly(top+bot)))
    faces.sort(key=lambda f:f[0])
    return [f[1] for f in faces]+[poly([P(x,y,z1) for x,y in fp])]

def horseshoe():
    cx,cy,R,r,L,h=5,5,5,2,11,2.6
    outer=[(cx-R*math.sin(math.radians(a)),cy-R*math.cos(math.radians(a))) for a in range(0,181,10)]
    inner=[(cx-r*math.sin(math.radians(a)),cy-r*math.cos(math.radians(a))) for a in range(180,-1,-15)]
    # outer arc goes from (cx, cy-R) around the back to (cx, cy+R); legs run to x=L
    fp=[(L,cy-R)]+outer+[(L,cy+R),(L,cy+r)]+inner+[(L,cy-r)]
    # les jonctions arc / branche sont tangentes : pas d'arête verticale
    sharp=[True]+[False]*len(outer)+[True,True]+[False]*len(inner)+[True]
    # orientation must be counterclockwise for the normals: reverse if needed
    walls=smooth_prism(fp, sharp, 0, h)
    px=L-2.2
    poles=[line(P(px,cy-R,h),P(px,cy-r,h)), line(P(px,cy+r,h),P(px,cy+R,h)),
           line(P(px,cy+R,h),P(px,cy+R,0)), line(P(px,cy-r,h),P(px,cy-r,0))]
    return walls, poles

icons={}
# 1. Aimant en fer à cheval (à plat, ouverture vers +x) + 3 cubes clients
mag, poles = horseshoe()
cubes=[]
for (cx,cy) in [(14.2,1.3),(16.4,4.4),(14.2,7.5)]:
    cubes.append(box(cx,cy,0,cx+1.8,cy+1.8,1.8))
# painter: magnet farther (smaller x+y) than cubes mostly
groups=[('iso-magnet',mag,poles)]
for i,c in enumerate(cubes): groups.append(('iso-client iso-client--%d'%(i+1),c,()))
icons['ads']=render('ads',groups)

# 2. Fenêtre de navigateur debout (face avant y=1) + blocs en relief
win=box(0,0,0,16,1,12)
bar=[line(P(0,1,10),P(16,1,10)), line(P(1.2,1,11),P(1.6,1,11)), line(P(2.6,1,11),P(3,1,11)), line(P(4,1,11),P(4.4,1,11))]
blocks=[box(1.5,1,1.5,8.5,2.2,8.5), box(10,1,5.5,14.5,2.2,8.5), box(10,1,1.5,14.5,2.2,4)]
groups=[('iso-window',win,bar)]
for i,bk in enumerate(blocks): groups.append(('iso-block iso-block--%d'%(i+1),bk,()))
icons['web']=render('web',groups)

# 3. Fiches clients empilées, la fiche du dessus avec photo + lignes
cards=[box(0,0,0,12,8,0.8), box(0,0,1.6,12,8,2.4)]
top=box(0,0,3.2,12,8,4.0)
z=4.0
feat=[poly([P(1.5,1.5,z),P(4.5,1.5,z),P(4.5,4.5,z),P(1.5,4.5,z)]),]
lines=[line(P(6,2,z),P(10.5,2,z)), line(P(6,3.6,z),P(9,3.6,z)), line(P(1.5,6.2,z),P(10.5,6.2,z))]
groups=[('iso-card iso-card--3',cards[0],()),('iso-card iso-card--2',cards[1],()),('iso-card iso-card--1',top+feat,lines)]
icons['crm']=render('crm',groups)

# 4. Barres de graphique sur un socle
plate=box(0,0,0,16,8,1)
bars=[box(1.5,2.5,1,4.5,5.5,5), box(6.5,2.5,1,9.5,5.5,8), box(11.5,2.5,1,14.5,5.5,11)]
groups=[('iso-plate',plate,())]
for i,b in enumerate(bars): groups.append(('iso-bar iso-bar--%d'%(i+1),b,()))
icons['data']=render('data',groups)


# ---------- Page agences ----------
def circle_fp(cx,cy,r,n=28):
    return [(cx+r*math.cos(2*math.pi*k/n), cy+r*math.sin(2*math.pi*k/n)) for k in range(n)]
def cylinder(cx,cy,r,z0,z1):
    fp=circle_fp(cx,cy,r)
    return smooth_prism(fp,[False]*len(fp),z0,z1)

# 5. Setup et pilotage : console à 3 glissières
plate=box(0,0,0,16,10,1)
grooves=[line(P(1.5,y,1),P(14.5,y,1)) for y in (2.5,5,7.5)]
knobs=[box(x-1,y-0.8,1,x+1,y+0.8,2.6) for x,y in ((4,2.5),(11,5),(7,7.5))]
groups=[('iso-plate',plate,grooves)]+[('iso-knob iso-knob--%d'%(i+1),k,()) for i,k in enumerate(knobs)]
icons['setup']=render('setup',groups)

# 6. Structure de compte : 3 niveaux empilés (compte, campagnes, annonces)
tiers=[box(0,0,0,14,14,1.4), box(2,2,2.4,12,12,3.8), box(4,4,4.8,10,10,6.2)]
groups=[('iso-tier iso-tier--%d'%(i+1),t,()) for i,t in enumerate(tiers)]
icons['structure']=render('structure',groups)

# 7. Tests créatifs : deux visuels A / B debout
def card(x0,lift=0):
    b=box(x0,0,lift,x0+7,0.8,10+lift)
    f=0.8
    ln=[poly([P(x0+1,f,4.5+lift),P(x0+6,f,4.5+lift),P(x0+6,f,9+lift),P(x0+1,f,9+lift)]),
        line(P(x0+1,f,3+lift),P(x0+6,f,3+lift)), line(P(x0+1,f,1.6+lift),P(x0+4,f,1.6+lift))]
    return b, ln
a,la=card(0); b2,lb=card(9)
groups=[('iso-ab iso-ab--a',a,la),('iso-ab iso-ab--b',b2,lb)]
icons['tests']=render('tests',groups)

# 8. Tracking et mesure : mêmes barres que « Suivi et data »
icons['tracking']=icons['data'].replace('iso-icon--data','iso-icon--tracking')

# 9. Confidentialité : cadenas (corps large, anse épaisse)
body=box(0,0,0,9,3,6.5)
def arc(r,cx,cz,y,a0,a1,n=18):
    return [P(cx+r*math.cos(math.radians(a0+(a1-a0)*k/n)),y,cz+r*math.sin(math.radians(a0+(a1-a0)*k/n))) for k in range(n+1)]
y=1.5; cx=4.5; cz=9
outer=[P(1.5,y,6)]+arc(3,cx,cz,y,180,0)+[P(7.5,y,6)]
inner=[P(6.3,y,6)]+arc(1.8,cx,cz,y,0,180)+[P(2.7,y,6)]
shackle=poly(outer+inner)
key=[poly([P(4.5+0.6*math.cos(t*math.pi/8),3,3.8+0.6*math.sin(t*math.pi/8)) for t in range(16)]),
     line(P(4.5,3,3.2),P(4.5,3,2))]
groups=[('iso-shackle',[shackle],()),('iso-lock',body,key)]
icons['lock']=render('lock',groups)

# 10. Transmission : livre ouvert
L=12
left=poly([P(0,0,0),P(L,0,0),P(L,-7,2.2),P(0,-7,2.2)])
right=poly([P(0,0,0),P(L,0,0),P(L,7,2.2),P(0,7,2.2)])
def page_lines(sign):
    out=[]
    for k,t in enumerate((0.3,0.5,0.7)):
        yy=sign*7*t; zz=2.2*t
        out.append(line(P(1.5,yy,zz),P(L-1.5 if k<2 else L-5,yy,zz)))
    return out
groups=[('iso-page iso-page--left',[left],page_lines(-1)),('iso-page iso-page--right',[right],page_lines(1))]
icons['book']=render('book',groups)

# 11. Facturation : facture (coin replié) et pièces
sheet=prism([(0,0),(10,0),(10,10.5),(7.5,13),(0,13)],0,0.4)
fold=[poly([P(10,10.5,0.4),P(7.5,10.5,0.4),P(7.5,13,0.4)])]
lines=[line(P(2,2,0.4),P(8,2,0.4)),line(P(2,4.5,0.4),P(6,4.5,0.4)),line(P(2,7,0.4),P(8,7,0.4)),line(P(2,9.5,0.4),P(5,9.5,0.4))]
coins=[cylinder(14,5,2.6,0,0.9),cylinder(14,5,2.6,1.2,2.1)]
groups=[('iso-sheet',sheet+fold,lines),('iso-coin iso-coin--1',coins[0],()),('iso-coin iso-coin--2',coins[1],())]
icons['invoice']=render('invoice',groups)


# ---------- Formulaire : « Autre » (un socle, deux cubes ; le petit se soulève) ----------
plate=box(-7,-7,0,7,7,1)
back=box(-4.5,-5,1,-0.5,-1,4.2)
front=box(0.5,0.5,1,5.5,5.5,6)
groups=[('iso-plate',plate,()),('iso-extra',back,()),('iso-block-main',front,())]
icons['other']=render('other',groups)


# ---------- Section IA : trois brouillons proposés, un visuel choisi ----------
def ai_scene(W=300, H=200, pad=8):
    # 3 visuels publicitaires debout, côte à côte (face avant y = 0.8)
    def card(x0, variant):
        b=box(x0,0,0,x0+8,0.8,12); f=0.8
        if variant==0:   img=(1,6,7,11)
        elif variant==1: img=(1,4.5,7,11)
        else:            img=(1,7,7,11)
        ln=[poly([P(x0+img[0],f,img[1]),P(x0+img[2],f,img[1]),P(x0+img[2],f,img[3]),P(x0+img[0],f,img[3])])]
        ys=[3.6,2.2] if variant!=1 else [3,1.6]
        ln.append(line(P(x0+1,f,ys[0]),P(x0+7,f,ys[0])))
        ln.append(line(P(x0+1,f,ys[1]),P(x0+4.5 if variant!=2 else x0+5.5,f,ys[1])))
        return b, ln
    cards=[card(0,0),card(10,1),card(20,2)]
    import re
    nums=[]
    for b,l in cards:
        for d in b+l: nums+=[float(v) for v in re.findall(r'-?\d+\.?\d*', d)]
    xs=nums[0::2]; ys=nums[1::2]
    minx,maxx,miny,maxy=min(xs),max(xs),min(ys),max(ys)
    sc=min((W-2*pad)/(maxx-minx),(H-2*pad-14)/(maxy-miny))
    ox=pad+((W-2*pad)-(maxx-minx)*sc)/2-minx*sc
    oy=pad+14+((H-2*pad-14)-(maxy-miny)*sc)/2-miny*sc   # 14 px de marge en haut : place pour le visuel soulevé
    def tr(d):
        out=[];vals=re.findall(r'[ML]|Z|-?\d+\.?\d*', d);i=0
        res=''
        k=0;toks=re.findall(r'[MLZ]|-?\d+\.?\d*', d)
        nums2=[];cmd=''
        j=0
        while j<len(toks):
            t=toks[j]
            if t in 'MLZ':
                res+=t; j+=1; continue
            x=float(toks[j])*sc+ox; y=float(toks[j+1])*sc+oy
            res+=fmt(x)+' '+fmt(y)+' '; j+=2
        return res.replace(' L','L').replace(' Z','Z').strip()
    def g(cls, b, l):
        s='<g class="%s">'%cls
        for d in b: s+='<path d="%s"/>'%tr(d)
        s+='<path class="ln" d="%s"/>'%''.join(tr(d) for d in l)
        return s+'</g>'
    # dégradé Aurore du visuel choisi, calé sur sa boîte
    cb=[float(v) for d in cards[1][0] for v in re.findall(r'-?\d+\.?\d*', d)]
    cx=[v*sc+ox for v in cb[0::2]]; cy=[v*sc+oy for v in cb[1::2]]
    grad=('<defs><linearGradient id="ai-pick-grad" gradientUnits="userSpaceOnUse" x1="%s" y1="%s" x2="%s" y2="%s">'
          '<stop offset="0" style="stop-color: var(--stat-1)"/><stop offset=".4" style="stop-color: var(--stat-2)"/>'
          '<stop offset=".7" style="stop-color: var(--stat-3)"/><stop offset="1" style="stop-color: var(--stat-4)"/>'
          '</linearGradient></defs>')%(fmt(min(cx)),fmt(min(cy)),fmt(max(cx)),fmt(max(cy)))
    body=(grad+g('ai-draft ai-draft--1',*cards[0])+g('ai-draft ai-draft--2',*cards[1])
          +g('ai-pick',*cards[1])+g('ai-draft ai-draft--3',*cards[2]))
    return ('<svg class="ai-scene" viewBox="0 0 %d %d" role="img" aria-label="Trois visuels proposés par l’IA, en pointillés ; celui que je choisis se soulève">%s</svg>'%(W,H,body))
icons['ai']=ai_scene()
json.dump(icons, open(sys.argv[1],'w'), ensure_ascii=False, indent=1)
