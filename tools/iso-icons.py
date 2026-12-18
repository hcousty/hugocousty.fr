# Génère les pictos isométriques des cartes Expertises (accueil).
# Usage : python3 tools/iso-icons.py sortie.json, puis coller chaque <svg> dans index.html.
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

json.dump(icons, open(sys.argv[1],'w'), ensure_ascii=False, indent=1)
