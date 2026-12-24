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
PROFILE_CSS = "profile.css?v=18"
CV_PDF = "Harbans-Grewal-CV.pdf?v=20261224-" + sha256((ROOT/"Harbans-Grewal-CV.pdf").read_bytes()).hexdigest()[:8]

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
  {link("port-call/", "Logistics", "Logistics demo · Cargo Planner")}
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
    html = re.sub(r'Harbans-Grewal-CV[.]pdf[?]v=[0-9]+-[0-9a-f]+', CV_PDF, html)
    write(path + "index.html", html)


def shell(title, description, body, *, depth=0, path="", script="", cls=""):
    rel="../"*depth
    display_title = f"{title} · Harbans Singh Grewal" if path else f"Harbans Singh Grewal · {title}"
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(display_title)}</title>
<meta name="description" content="{e(description)}"><meta name="theme-color" content="#f8faf8">
<link rel="canonical" href="{BASE+path}"><meta property="og:title" content="{e(display_title)}">
<meta property="og:image" content="{BASE}assets/branding/harbans-grewal.jpg"><meta property="og:image:alt" content="Harbans Singh Grewal">
<meta property="og:description" content="{e(description)}"><meta property="og:type" content="{'article' if cls=='field-article' else 'website'}"><meta property="og:url" content="{BASE+path}">
<link rel="icon" href="{rel}{BRAND_DIR}mandala.png?v=royal1" type="image/png"><link rel="stylesheet" href="{rel}{PROFILE_CSS}"><link rel="stylesheet" href="{rel}{BRAND_DIR}brand.css?v=7">
<script type="module" src="{rel}profile.mjs?v=4"></script>{script}
</head><body class="{cls}"><a class="skip" href="#main">Skip to content</a>
{site_header(path, rel)}
<main id="main">{body}</main>
<footer class="wrap footer"><div><strong>Harbans Singh Grewal</strong><span>Oslo, Norway · EU/UK client visits and business trips · No relocation</span></div>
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
    "products-and-earlier-work": ("port-call/", "Compare loads in Cargo Planner", "lab/#retrieval", "Which port notice authorises loading?"),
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
    primary = ("ai-engineering/#route-review", "Review a proposed fix for two routes sharing a stop") if n == 0 else (demo, action)
    explore = primary[0] if primary[0].startswith("#") else "../../"+primary[0]
    for k,s in enumerate(r["sections"]):
        content="".join("<p>"+inline(p)+"</p>" for p in s.get("paragraphs",[]))
        if s.get("bullets"): content+="<ul>"+"".join("<li>"+inline(b)+"</li>" for b in s["bullets"])+"</ul>"
        sections.append(f'<section id="section-{k}" class="case-section" tabindex="-1"><h2>{e(s["heading"])}</h2>{content}</section>')
    chapter_links = "".join(f'<a href="#section-{k}">{e(s["heading"])}</a>' for k,s in enumerate(r["sections"]))
    link_count = len(sections) + int(bool(exercise_link))
    outcomes=""
    if r.get("outcomes"):
        outcomes='<div class="case-outcomes">'+"".join(f'<article><strong>{e(o["value"])}</strong><h3>{e(o["label"])}</h3><p>{e(o["detail"])}</p></article>' for o in r["outcomes"])+'</div>'
    companion = ""
    if r["slug"]=="wallenius-wilhelmsen":
        companion = ('<p><a href="../../ai-engineering/#integration">Find a missing booking in a fictional studio ↗</a></p>'
                     '<p><a href="../../ai-engineering/#delivery-case">Reproduce a stale schedule with Java and SQL ↗</a></p>')
    nextcase=eng[(n+1)%len(eng)]
    body=f'''<div class="wrap case-top"><a class="back" href="../../#work">All work</a><p class="eyebrow">{e(contexts[r["slug"]])}</p>
<h1>{e(r["client"])}</h1><p class="case-role">{e(r["role"])}</p><p class="case-lead">{e(r["lead"])}</p>{outcomes}<a class="case-try" href="{explore}">Public exercise · {primary[1]} ↗</a></div>
<div class="wrap case-layout"><aside class="case-index"><details class="case-contents">
<summary class="eyebrow">On this page<span aria-hidden="true">{link_count} sections</span></summary>
<nav aria-label="On this page">{chapter_links}{exercise_link}</nav>
<h3>Technology in context</h3><p class="stack-text">{e(" · ".join(r["stack"]))}</p><a href="../../{CV_PDF}">Download the CV</a></details></aside>
<article>{"".join(sections)}<p class="evidence-note">{e(r["boundary"])}</p>{exercise}
<section class="case-section"><h2>Related public work</h2><p>These independent examples use synthetic data.</p><p><a href="{demo_url}">{action} ↗</a></p><p><a href="../../{article}">{label} ↗</a></p>{companion}</section></article></div>
<section class="wrap next-case"><p class="eyebrow">Continue through the work</p><h2><a href="../{e(nextcase["slug"])}/"><span>{e(nextcase["client"])}</span><span class="next-arrow" aria-hidden="true">↗</span></a></h2><a class="button secondary" href="../../ai-engineering/">Explore AI engineering</a></section>'''
    write(f"work/{r['slug']}/index.html",shell(r["client"],r["lead"],body,depth=2,script=extra,path=f"work/{r['slug']}/"))

catalog = [
("Shared stop","simplyharbans.github.io/blob/main/ai-engineering/routes.mjs","JavaScript · SQLite","Challenge a proposed fix with two routes under the same operator. Cross-check all 36 outcomes in SQLite.","Independent review"),
("Integration checks","simplyharbans.github.io/blob/main/ai-engineering/integration.mjs","JavaScript","Match bookings to receipts and calendar entries before replaying a missed delivery.","Integration"),
("Booking hours","simplyharbans.github.io/blob/main/ai-engineering/report.sql","SQL","Check the hours sold against each receipt and calendar entry. Withhold the report when two bookings swap rooms.","Reporting"),
("Release decisions","simplyharbans.github.io/blob/main/ai-engineering/decision.mjs","JavaScript","Test how late events, conflicting approvals or one incorrect forecast change a rollout.","Applied AI"),
("Cargo Planner","simplyharbans.github.io/blob/main/port-call/dispatch.mjs","JavaScript","Compare feasible cargo plans and identify which shipments a priority change would displace.","Logistics"),
("Clearing Desk","simplyharbans.github.io/blob/main/banking/engine.mjs","JavaScript","Find offsetting errors by reconciling every reference in a bank batch.","Banking"),
("Independent batch check","simplyharbans.github.io/blob/main/banking/verify.py","Python","Recompute the decision from exported records and reject inconsistent evidence.","Banking"),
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
"wallenius-wilhelmsen":("Technical Lead & Solutions Architect · EMS","I built Software Delivery Intelligence and led its adoption across planning, engineering and production. Its AI agents caught failures in bookings, tracking and schedules that service health checks missed. I led numerous critical production hotfixes, coordinating releases with system owners across regions. I verified the fixes by comparing incoming records with what planners saw."),
"wideroe-norwegian":("Lead Java Architect · Customer identity and airline platforms","With Norwegian’s team, I migrated Widerøe users to Norwegian’s sign-in platform using SAP Customer Data Cloud. I led the Java 8 to 21 and Spring Boot 2 to 3 upgrades, moved the database to Aurora Serverless v2 and built reusable release pipelines. I traced a slow lookup to its query plan and fixed it with an index, avoiding a read replica."),
"storebrand-spp":("Backend Java Lead · Integration and developer platforms","I designed an insurance data feed around the receiving application and led its migration from IBM Integration Bus and MQ to Azure Data Factory through production testing. I also built a Java relay from IBM MQ to Azure Service Bus, automated certificate management and wrote a Python tool to migrate Maven packages to GitHub Packages."),
"jpmorgan-chase":("Senior Full-Stack Engineer · Corporate and Investment Banking","I secured approval and coordinated a migration across six teams with more than 300 developers. Deployment time fell from 45 to 10 minutes. Making product setup configurable cut onboarding from three months to two weeks. On a separate service, parallel processing reduced an eight-hour job to two hours for 10,000 records.")
}
case_rows=[]
for r in eng[:4]:
    title,desc=teasers[r["slug"]]
    case_rows.append(f'''<article class="work-row"><div><p class="eyebrow">{e(contexts[r["slug"]])}</p><h3><a href="work/{r["slug"]}/">{e(r["client"])}</a></h3><p class="work-role">{e(title)}</p></div><div><p>{e(desc)}</p><a class="text-link" href="work/{r["slug"]}/" aria-label="Read the case for {e(r['client'])}">Read the case <span aria-hidden="true">↗</span></a></div></article>''')
sound='''<figure class="art" aria-label="Interactive steel instrument"><div class="instrument"><div class="plate" aria-hidden="true"></div><div id="pan" role="group" aria-label="Choose a note"><canvas id="steel" aria-hidden="true"></canvas></div></div><figcaption><button type="button" id="toggle" aria-pressed="false"><span id="playtext">Play piece</span></button><span id="tone" aria-live="polite">D Kurd</span><span id="chord"></span></figcaption></figure>'''
from build_blog import build_blog
articles=build_blog(ROOT,shell,write,markdown)
body = ((ROOT/"templates/home.html").read_text()
        .replace("{{ARTICLES}}", articles)
        .replace("{{OVERVIEW}}", (ROOT/"templates/overview.html").read_text())
        .replace("{{CAREER_ROWS}}", "".join(case_rows))
        .replace("{{CATALOG_ROWS}}", rows)
        .replace("{{CATALOG_COUNT}}", str(len(catalog)))
        .replace("{{ARC}}", (ROOT/"templates/arc.html").read_text())
        .replace("{{SOUND}}", sound)
        .replace("{{CV_PDF}}", CV_PDF))
write("index.html", shell("Forward Deployed Engineering & AI Systems",
    "Harbans Singh Grewal, Technical Lead and Solutions Architect in Oslo. I built Software Delivery Intelligence to detect and fix failures that service health checks miss.",
    body, cls="portfolio-home",
    script='<link rel="stylesheet" href="home.css?v=21"><link rel="stylesheet" href="arc.css?v=2">'
           '<link rel="stylesheet" href="overview.css?v=2"><script type="module" src="music.mjs?v=13"></script>'))

cv=(ROOT/"content/cv.md").read_text()
body=f'''<section class="wrap case-top cv-top">
<img width="397" height="397" class="cv-portrait" src="../assets/branding/harbans-grewal.jpg" alt="Harbans Singh Grewal">
<p class="eyebrow">Target role · Senior Forward Deployed Engineer</p>
<h1>Harbans Singh Grewal</h1>
<p class="case-role">Technical Lead &amp; Solutions Architect</p>
<p class="case-lead">I designed and built Software Delivery Intelligence. Its AI agents found and fixed multiple integration failures while every service health check was green. At Wallenius Wilhelmsen, I led numerous critical production hotfixes, coordinating with system owners across regions. After QA signed off, I authorised releases and verified the results in production.</p>
<p class="availability">Based in Oslo, Norway. Available for EU/UK client visits and business trips. No relocation.</p>
<div class="actions"><a class="button" href="../{CV_PDF}">Download the two-page CV</a><a class="text-link" href="../work/wallenius-wilhelmsen/">Logistics case</a><a class="text-link" href="#cv-evidence">Code &amp; demos ↓</a></div>
</section>
<div class="wrap cv-layout">
<aside><details class="case-contents">
<summary class="eyebrow">Explore the evidence</summary>
<nav aria-label="CV evidence">
<a id="cv-evidence" href="../ai-engineering/#fieldwork">How we found rejected bookings</a>
<a href="../ai-engineering/#route-review">Test a shared stop</a>
<a href="../ai-engineering/#integration">Investigate an integration failure</a>
<a href="../#demos">Implementations and tests</a>
<a href="../#stack">Engineering stack by project</a>
<a href="../ai-engineering/#walkthrough">Test a delivery decision</a>
<a href="{GITHUB}">GitHub profile and writing</a>
<a href="../workspace/#/demo">Run Timbre Studio</a>
<a href="../port-call/">Compare shipments in Cargo Planner</a>
<a href="../banking/">Reconcile a batch in Clearing Desk</a>
<a href="../studio-ai/">Spring AI console and traces</a>
<a href="../lab/">Compare AI decisions</a>
<a href="../ai-engineering/#architecture">Software Delivery Intelligence architecture</a>
<a href="../ai-engineering/#delivery-case">Fictional Java and SQL example</a>
<a href="../ai-engineering/#evaluation">Recorded model evaluation</a>
<a href="../#work">Full client case studies</a>
</nav>
<a href="mailto:harbans_grewal@hotmail.com">Email Harbans</a>
</details></aside>
<article class="cv-content">{markdown(cv[cv.index("## Profile"):])}</article>
</div>'''
# A reload may restore the scroll position without revealing the fragment.
write("cv/index.html",shell("CV",data["profile"]["summary"],body,depth=1,path="cv/",
    script='<link rel="stylesheet" href="evidence.css?v=1">'
           '<script type="module">if (location.hash === "#cv-evidence") document.querySelector(".case-contents").open = true</script>'))

body=(ROOT/"templates/timbre.html").read_text()
write("timbre/index.html",shell("Timbre engineering","The studio workflow from reviewed request to approved quote, recoverable booking and checked invoice. Inspect the architecture and evidence.",body,depth=1,path="timbre/"))
print("Built portfolio, CV, Timbre brief and",len(eng),"engagement pages.")


for slug,title,desc in [
    ('field-guide','Engineering field guide','Explore 160 engineering concepts with practice questions, demonstrations and case studies.'),
    ('lab','AI experiments','Explore answer reuse, retrieval controls and evaluation bias in a synthetic shipping exercise.')
]:
    body=(ROOT/f"templates/{slug}.html").read_text()
    write(f"{slug}/index.html",shell(title,desc,body,depth=1,path=slug+'/',cls="learning",
        script='<link rel="stylesheet" href="../learning.css?v=3"><script type="module" src="./app.mjs?v=4"></script>'))

from build_studio import studio
write("studio-ai/index.html",shell("Timbre · Inference traces","Inspect a Spring AI booking decision, test a prompt rollback and compare English and Norwegian model traces.",studio(ROOT),depth=1,path="studio-ai/",script='<link rel="stylesheet" href="style.css?v=14"><script type="module" src="traces.mjs?v=4"></script>'))

entries = "\n".join(f"  <url><loc>{e(BASE + path)}</loc></url>" for path in sorted(public_pages))
write("sitemap.xml", f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{entries}
</urlset>''')
