#!/usr/bin/env python3
"""Build the public career pages from reviewed content. Uses the Python standard library."""
from pathlib import Path
from html import escape as e
import json, re
from hashlib import sha256
ROOT = Path(__file__).resolve().parents[1]
BASE = "https://simplyharbans.github.io/"
LINKEDIN = "https://www.linkedin.com/in/harbans-singh-grewal-19081991/"
GITHUB = "https://github.com/SimplyHarbans"
BRAND_DIR = "assets/branding/"
PROFILE_CSS = "profile.css?v=16"
CV_PDF = "Harbans-Grewal-CV.pdf?v=20261215-" + sha256((ROOT/"Harbans-Grewal-CV.pdf").read_bytes()).hexdigest()[:8]

# Keep the index scoped to public landing pages and this build’s reviewed writing.
public_pages = {
    "", "ai-engineering/", "banking/", "blog/", "cv/", "field-guide/", "lab/",
    "port-call/", "studio-ai/", "timbre/", "workspace/",
}

def write(path, text):
    if path.startswith(("blog/", "work/")) and path.endswith("/index.html"):
        public_pages.add(path.removesuffix("index.html"))
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text.rstrip()+"\n", encoding="utf-8")

def inline(text):
    text = e(text)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    return text

def markdown(text):
    chunks=[]
    in_list=False
    for line in text.splitlines():
        if not line.strip(): continue
        if not line.startswith("- ") and in_list:
            chunks.append("</ul>"); in_list=False
        m=re.match(r"^(#{1,4}) (.*)",line)
        if m:
            n=min(len(m[1]),4)
            if len(m[1])==1: continue
            chunks.append(f"<h{n}>{inline(m[2])}</h{n}>")
        elif line.startswith("- "):
            if not in_list: chunks.append("<ul>"); in_list=True
            chunks.append("<li>"+inline(line[2:])+"</li>")
        else: chunks.append("<p>"+inline(line.strip())+"</p>")
    if in_list: chunks.append("</ul>")
    return "\n".join(chunks)

def site_header(path, rel):
    def link(target, label, name=""):
        attrs = f' aria-label="{e(name)}"' if name else ""
        if path == target:
            attrs += ' aria-current="page"'
        elif (target == "#work" and path.startswith("work/")) or (target == "blog/" and path.startswith("blog/")):
            attrs += ' aria-current="true"'
        return f'<a href="{rel}{target}"{attrs}>{label}</a>'

    return f'''<header class="site-head"><div class="wrap bar">
<div class="masthead">
 <a class="brand" href="{rel or './'}"><img class="brand-mark" src="{rel}{BRAND_DIR}mandala.png?v=royal1" width="128" height="128" alt=""><span>Harbans Grewal</span></a>
 <a class="arc-link" href="{rel}#sound" aria-label="The Arc of Remembering" title="The Arc of Remembering · Music">
  <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
   <path d="M1 9v2 M5 6v8 M9 2v16 M13 7v6 M17 4v12 M21 7v6 M25 9v2"/>
  </svg>The Arc
 </a>
</div>
<nav aria-label="Main">
 <div class="site-links">
  {link("ai-engineering/", "AI", "AI engineering")}
  {link("#work", "Work")}
  {link("blog/", "Blog")}
  {link("field-guide/", "Guide", "Guide to engineering")}
  {link("cv/", "CV")}
 </div>
 <div class="demo-links">
  {link("#demos", "Demos", "Demos overview")}
  {link("workspace/#/demo", "Studio", "Studio demo")}
  {link("port-call/", "Port Call", "Port Call demo")}
  {link("banking/", "Banking", "Banking demo · Clearing Desk")}
 </div>
</nav>
<a class="contact-top" href="mailto:harbans_grewal@hotmail.com">Get in touch</a></div></header>'''


# These two hand-authored pages share navigation with the generated pages.
for path in ("ai-engineering/", "port-call/"):
    page = ROOT / path / "index.html"
    html, count = re.subn(r'<header class="site-head">.*?</header>', site_header(path, "../"),
                          page.read_text(encoding="utf-8"), flags=re.DOTALL)
    if count != 1:
        raise ValueError(f"Expected one site header in {page}")
    html, count = re.subn(r'profile\.css\?v=\d+', PROFILE_CSS, html)
    if count != 1:
        raise ValueError(f"Expected one shared stylesheet in {page}")
    write(path + "index.html", html)


def shell(title, description, body, *, depth=0, path="", script="", cls=""):
    rel="../"*depth
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} · Harbans Singh Grewal</title>
<meta name="description" content="{e(description)}"><meta name="theme-color" content="#f8faf8">
<link rel="canonical" href="{BASE+path}"><meta property="og:title" content="{e(title)} · Harbans Singh Grewal">
<meta property="og:image" content="{BASE}assets/branding/harbans-grewal.jpg"><meta property="og:image:alt" content="Harbans Singh Grewal">
<meta property="og:description" content="{e(description)}"><meta property="og:type" content="{'article' if cls=='field-article' else 'website'}"><meta property="og:url" content="{BASE+path}">
<link rel="icon" href="{rel}{BRAND_DIR}mandala.png?v=royal1" type="image/png"><link rel="stylesheet" href="{rel}{PROFILE_CSS}"><link rel="stylesheet" href="{rel}{BRAND_DIR}brand.css?v=7">
<script type="module" src="{rel}profile.mjs?v=3"></script>{script}
</head><body class="{cls}"><a class="skip" href="#main">Skip to content</a>
{site_header(path, rel)}
<main id="main">{body}</main>
<footer class="wrap footer"><div><strong>Harbans Singh Grewal</strong><span>Oslo, Norway · Short client visits and business trips · No relocation</span></div>
<div class="footer-links"><a href="{rel}{CV_PDF}">CV PDF</a><a href="{GITHUB}">GitHub</a><a href="{rel}ai-engineering/#walkthrough">Delivery simulator</a><a href="{rel}#projects">Source code</a><a href="{LINKEDIN}">LinkedIn</a><a href="mailto:harbans_grewal@hotmail.com">Email</a></div></footer>
</body></html>'''

data=json.loads((ROOT/"content/career.json").read_text())
eng=data["engagements"]
contexts={"wallenius-wilhelmsen":"Logistics · Cognizant Norge", "wideroe-norwegian":"Aviation · Cognizant Norge", "storebrand-spp":"Insurance · Cognizant Norge", "jpmorgan-chase":"Banking · Direct employment", "products-and-earlier-work":"Earlier client work", "freelance-products":"Freelance products"}
by={r["slug"]:r for r in eng}
routes = {
    "wallenius-wilhelmsen": ("ai-engineering/#walkthrough", "Test an equipment availability rule", "blog/availability/", "Why a returned unit can still be unavailable"),
    "wideroe-norwegian": ("#identity-check", "Check an account migration", "blog/counts-match/", "Why the same totals can hide the wrong account"),
    "storebrand-spp": ("#migration-plan", "Plan a Maven package migration", "blog/partial-pickup/", "When a rollback can lose new work"),
    "jpmorgan-chase": ("banking/", "Reconcile a batch in Clearing Desk", "blog/printed-ticket/", "Which build produced a result?"),
    "products-and-earlier-work": ("port-call/", "Explore shipment planning", "lab/#retrieval", "Which port notice authorises loading?"),
    "freelance-products": ("workspace/#/demo", "Try a studio booking in Timbre", "timbre/", "Trace a booking across the stack"),
}
for n,r in enumerate(eng):
    demo,action,article,label=routes[r["slug"]]
    sections=[]
    is_airline=r["slug"]=="wideroe-norwegian"
    exercise=(ROOT/"templates/identity.html").read_text() if is_airline else ""
    extra='<script type="module" src="../../identity.mjs"></script>' if is_airline else ""
    if r["slug"]=="storebrand-spp":
        exercise=(ROOT/"templates/migration.html").read_text()
        extra='<script type="module" src="../../migration.mjs"></script>'
    demo_url = demo if demo.startswith("#") else "../../" + demo
    exercise_link = f'<a href="{demo_url}">{action}</a>' if exercise else ""
    for k,s in enumerate(r["sections"]):
        content="".join("<p>"+inline(p)+"</p>" for p in s.get("paragraphs",[]))
        if s.get("bullets"): content+="<ul>"+"".join("<li>"+inline(b)+"</li>" for b in s["bullets"])+"</ul>"
        sections.append(f'<section id="section-{k}" class="case-section"><h2>{e(s["heading"])}</h2>{content}</section>')
    outcomes=""
    if r.get("outcomes"):
        outcomes='<div class="case-outcomes">'+"".join(f'<article><strong>{e(o["value"])}</strong><h3>{e(o["label"])}</h3><p>{e(o["detail"])}</p></article>' for o in r["outcomes"])+'</div>'
    nextcase=eng[(n+1)%len(eng)]
    body=f'''<div class="wrap case-top"><a class="back" href="../../#work">All work</a><p class="eyebrow">{e(contexts[r["slug"]])}</p>
<h1>{e(r["client"])}</h1><p class="case-role">{e(r["role"])}</p><p class="case-lead">{e(r["lead"])}</p>{outcomes}</div>
<div class="wrap case-layout"><aside class="case-index"><p class="eyebrow">On this page</p><nav aria-label="On this page">{"".join(f'<a href="#section-{k}">{e(s["heading"])}</a>' for k,s in enumerate(r["sections"]))}{exercise_link}</nav>
<h3>Technology in context</h3><p class="stack-text">{e(" · ".join(r["stack"]))}</p><a href="../../{CV_PDF}">Download the CV</a></aside>
<article>{"".join(sections)}<p class="evidence-note">{e(r["boundary"])}</p>{exercise}
<section class="case-section"><h2>Related public work</h2><p>These independent examples use synthetic data.</p><p><a href="{demo_url}">{action} ↗</a></p><p><a href="../../{article}">{label} ↗</a></p></section></article></div>
<section class="wrap next-case"><p class="eyebrow">Continue through the work</p><h2><a href="../{e(nextcase["slug"])}/"><span>{e(nextcase["client"])}</span><span class="next-arrow" aria-hidden="true">↗</span></a></h2><a class="button secondary" href="../../ai-engineering/">Explore AI engineering</a></section>'''
    write(f"work/{r['slug']}/index.html",shell(r["client"],r["lead"],body,depth=2,script=extra,path=f"work/{r['slug']}/"))

catalog = [
("Timbre booking service","timbre-studio","Python · SQL","A persisted booking, receipt and invoice register with restart recovery.","Backend"),
("Authenticated operations","studio-schedule-approvals","Java · Spring Security · Spring AI","Request, quote, approval and booking under one authenticated server workflow.","Backend"),
("Independent acceptance","timbre-acceptance","Python","Recalculate the studio tariff and check the approved terms against an exported booking.","Verification"),
("Invoice reconciliation","timbre-invoice-review","TypeScript","Check booking identity, currency and amount against the invoice in a Python pilot export.","Finance"),
("Schedule review","studio-schedule-review","JavaScript · React","Review a proposed booking change against a saved schedule.","Verification"),
("Booking interface","simplyharbans.github.io/tree/main/studio-workspace/source/react","JavaScript · React","A separately built React view of a read-only reservation snapshot and quoted terms.","Interfaces"),
("Finance interface","simplyharbans.github.io/tree/main/studio-workspace/source/angular","TypeScript · Angular","A separately built Angular view checks the same read-only booking and invoice snapshot.","Interfaces"),
("Availability under delay","room-availability-cache","JavaScript","Prevent a late reply from restoring obsolete availability.","Concurrency"),
("Reservation conflicts","room-conflict-checker","Java","Test overlapping reservations before a room is accepted.","Concurrency"),
("Room geometry","room-outline-validator","Java","Validate room outlines and reject self-intersecting floor plans.","Validation"),
("Distinct outcomes","submission-outcomes/tree/main/kotlin-review","Kotlin","Check that replayed operations still represent one reservation.","Verification")
]
rows="".join(f'<li data-technologies="{e(tech)}"><a href="{GITHUB}/{url}"><span class="repo-type">{category}</span><h3>{e(name)}</h3><p>{e(desc)}</p><small>{e(tech)}</small></a></li>' for name,url,tech,desc,category in catalog)

teasers={
"wallenius-wilhelmsen":("Technical Lead & Solutions Architect · EMS","I lead the design and delivery of equipment planning software on Azure. I work with planners to define when they can promise equipment, then lead the Java and Angular implementation. I use Software Delivery Intelligence to verify the results. I decide when to release a fix and how to recover if it fails."),
"wideroe-norwegian":("Lead Java Architect · Customer identity and airline platforms","With Norwegian’s team, I migrated Widerøe users to Norwegian’s sign-in platform using SAP Customer Data Cloud. I led the Java 8 to 21 and Spring Boot 2 to 3 upgrades, moved the database to Aurora Serverless v2 and built reusable release pipelines. I connected traces and logs so engineers could follow a request across services."),
"storebrand-spp":("Backend Java Lead · Integration and developer platforms","I led the migration of an insurance data integration from IBM Integration Bus and MQ to Azure Data Factory through production testing. I also built a Java relay from IBM MQ to Azure Service Bus, automated certificate management and wrote a Python tool to migrate Maven packages to GitHub Packages."),
"jpmorgan-chase":("Senior Full-Stack Engineer · Corporate and Investment Banking","I secured approval for a six-team infrastructure migration that cut deployment time from 45 to 10 minutes. Making product setup configurable cut onboarding from three months to two weeks. On a separate service, parallel processing reduced an eight-hour job to two hours for 10,000 records.")
}
case_rows=[]
for r in eng[:4]:
    title,desc=teasers[r["slug"]]
    case_rows.append(f'''<article class="work-row"><div><p class="eyebrow">{e(contexts[r["slug"]])}</p><h3><a href="work/{r["slug"]}/">{e(r["client"])}</a></h3><p class="work-role">{e(title)}</p></div><div><p>{e(desc)}</p><a class="text-link" href="work/{r["slug"]}/" aria-label="Read about {e(r['client'])}">Read the case <span aria-hidden="true">↗</span></a></div></article>''')
sound='''<figure class="art" aria-label="Interactive steel instrument"><div class="instrument"><div class="plate" aria-hidden="true"></div><div id="pan" role="group" aria-label="Choose a note"><canvas id="steel" aria-hidden="true"></canvas></div></div><figcaption><button type="button" id="toggle" aria-pressed="false"><span id="playtext">Play piece</span></button><span id="tone" aria-live="polite">D Kurd</span></figcaption></figure>'''
from build_blog import build_blog
articles=build_blog(ROOT,shell,write,markdown)
body = ((ROOT/"templates/home.html").read_text()
        .replace("{{ARTICLES}}", articles)
        .replace("{{OVERVIEW}}", (ROOT/"templates/overview.html").read_text())
        .replace("{{CAREER_ROWS}}", "".join(case_rows))
        .replace("{{CATALOG_ROWS}}", rows)
        .replace("{{ARC}}", (ROOT/"templates/arc.html").read_text())
        .replace("{{SOUND}}", sound)
        .replace("{{CV_PDF}}", CV_PDF))
write("index.html", shell("Engineering portfolio",
    "Technical Lead and Solutions Architect in Oslo. I build AI systems and lead customer projects from the first conversation through release. See four projects, live demos and my CV.",
    body, cls="portfolio-home",
    script='<link rel="stylesheet" href="home.css?v=17"><link rel="stylesheet" href="arc.css?v=1">'
           '<link rel="stylesheet" href="overview.css?v=2"><script type="module" src="music.mjs?v=12"></script>'))

cv=(ROOT/"content/cv.md").read_text()
body=f'''<section class="wrap case-top cv-top"><img width="397" height="397" class="cv-portrait" src="../assets/branding/harbans-grewal.jpg" alt="Harbans Singh Grewal"><p class="eyebrow">Target role · Senior Forward Deployed Engineer</p><h1>Harbans Singh Grewal</h1><p class="case-role">Technical Lead &amp; Solutions Architect</p><p class="case-lead">I lead customer projects from design to release. I worked with Norwegian’s team to move Widerøe customers to a shared sign-in system and led an insurance data migration to Azure. I built Software Delivery Intelligence to turn business rules into tested code using AI agents.</p><p class="availability">Based in Oslo, Norway. Available for short client visits and business trips. No relocation.</p><div class="actions"><a class="button" href="../{CV_PDF}">Download the two-page CV</a><a class="text-link" href="../ai-engineering/">Explore Software Delivery Intelligence</a></div></section>
<div class="wrap cv-layout"><aside><p class="eyebrow">Explore the evidence</p><nav aria-label="CV evidence"><a href="../#stack">Engineering stack by project</a><a href="../ai-engineering/#walkthrough">Test a delivery decision</a><a href="{GITHUB}">GitHub profile and writing</a><a href="../workspace/#/demo">Run Timbre Studio</a><a href="../port-call/">Plan a shipment in Port Call</a><a href="../banking/">Reconcile a batch in Clearing Desk</a><a href="../studio-ai/">Spring AI console and traces</a><a href="../lab/">Compare AI decisions</a><a href="../ai-engineering/#architecture">Software Delivery Intelligence architecture</a><a href="../ai-engineering/#delivery-case">Fictional Java and SQL example</a><a href="../ai-engineering/#evaluation">Recorded model evaluation</a><a href="../#work">Full client case studies</a></nav><a href="mailto:harbans_grewal@hotmail.com">Email Harbans</a></aside><article class="cv-content">{markdown(cv[cv.index("## Profile"):])}</article></div>'''
write("cv/index.html",shell("CV",data["profile"]["summary"],body,depth=1,path="cv/"))

body=(ROOT/"templates/timbre.html").read_text()
write("timbre/index.html",shell("Timbre engineering","The studio workflow from reviewed request to approved quote, recoverable booking and checked invoice. Inspect the architecture and evidence.",body,depth=1,path="timbre/"))
print("Built portfolio, CV, Timbre brief and",len(eng),"engagement pages.")


for slug,title,desc in [
    ('field-guide','Engineering field guide','Explore 160 engineering concepts with practice questions, demonstrations and case studies.'),
    ('lab','AI experiments','Explore answer reuse, retrieval controls and evaluation bias in a synthetic shipping exercise.')
]:
    body=(ROOT/f"templates/{slug}.html").read_text()
    write(f"{slug}/index.html",shell(title,desc,body,depth=1,path=slug+'/',cls="learning",
        script='<link rel="stylesheet" href="../learning.css?v=2"><script type="module" src="./app.mjs?v=3"></script>'))

from build_studio import studio
write("studio-ai/index.html",shell("Timbre · Inference traces","Inspect a Spring AI booking decision, compare English and Norwegian model traces and run a private authenticated studio.",studio(ROOT),depth=1,path="studio-ai/",script='<link rel="stylesheet" href="style.css?v=12"><script type="module" src="traces.mjs?v=2"></script>'))

entries = "\n".join(f"  <url><loc>{e(BASE + path)}</loc></url>" for path in sorted(public_pages))
write("sitemap.xml", f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{entries}
</urlset>''')
