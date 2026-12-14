#!/usr/bin/env python3
"""Build the public career pages from reviewed content. Uses the Python standard library."""
from pathlib import Path
from html import escape as e
import json, re
ROOT = Path(__file__).resolve().parents[1]
BASE = "https://simplyharbans.github.io/"
LINKEDIN = "https://www.linkedin.com/in/harbans-singh-grewal-19081991/"
GITHUB = "https://github.com/SimplyHarbans"
def write(path, text):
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
            n=min(len(m[1])+1,5)
            if len(m[1])==1: continue
            chunks.append(f"<h{n}>{inline(m[2])}</h{n}>")
        elif line.startswith("- "):
            if not in_list: chunks.append("<ul>"); in_list=True
            chunks.append("<li>"+inline(line[2:])+"</li>")
        else: chunks.append("<p>"+inline(line.strip())+"</p>")
    if in_list: chunks.append("</ul>")
    return "\n".join(chunks)

def shell(title, description, body, *, depth=0, path="", script="", cls=""):
    rel="../"*depth
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} · Harbans Singh Grewal</title>
<meta name="description" content="{e(description)}"><meta name="theme-color" content="#173d34">
<link rel="canonical" href="{BASE+path}"><meta property="og:title" content="{e(title)} · Harbans Singh Grewal">
<meta property="og:description" content="{e(description)}"><meta property="og:type" content="website"><meta property="og:url" content="{BASE+path}">
<link rel="icon" href="{rel}mark.svg"><link rel="stylesheet" href="{rel}profile.css?v=2">
<script type="module" src="{rel}profile.mjs?v=2"></script>{script}
</head><body class="{cls}"><a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap bar"><a class="brand" href="{rel or './'}"><img src="{rel}mark.svg" width="32" height="32" alt=""><span>Harbans Grewal</span></a>
<nav aria-label="Main"><a href="{rel}#work">Selected work</a><a href="{rel}workspace/">Timbre</a><a href="{rel}#projects">Engineering</a><a href="{rel}cv/">CV</a></nav><a class="contact-top" href="mailto:harbans_grewal@hotmail.com">Get in touch</a></div></header>
<main id="main">{body}</main>
<footer class="wrap footer"><div><strong>Harbans Singh Grewal</strong><span>Oslo, Norway · Available for international delivery</span></div>
<div class="footer-links"><a href="{rel}Harbans-Grewal-CV.pdf">CV PDF</a><a href="{GITHUB}">GitHub</a><a href="{LINKEDIN}">LinkedIn</a><a href="mailto:harbans_grewal@hotmail.com">Email</a></div></footer>
</body></html>'''

data=json.loads((ROOT/"content/career.json").read_text())
eng=data["engagements"]
contexts={"wallenius-wilhelmsen":"Logistics · Cognizant Norge", "wideroe-norwegian":"Aviation · Cognizant Norge", "storebrand-spp":"Insurance · Cognizant Norge", "jpmorgan-chase":"Banking · Direct employment", "products-and-earlier-work":"Products · Earlier engagements"}
by={r["slug"]:r for r in eng}
for n,r in enumerate(eng):
    sections=[]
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
<div class="wrap case-layout"><aside class="case-index"><p class="eyebrow">In this engagement</p><nav aria-label="On this page">{"".join(f'<a href="#section-{k}">{e(s["heading"])}</a>' for k,s in enumerate(r["sections"]))}</nav>
<h3>Technology in context</h3><p class="stack-text">{e(" · ".join(r["stack"]))}</p><a href="../../Harbans-Grewal-CV.pdf">Download the CV</a></aside>
<article>{"".join(sections)}<p class="evidence-note">{e(r["boundary"])}</p></article></div>
<section class="wrap next-case"><p class="eyebrow">Continue through the work</p><h2><a href="../{e(nextcase["slug"])}/">{e(nextcase["client"])}</a></h2><a class="button secondary" href="../../workspace/">Explore Timbre</a></section>'''
    write(f"work/{r['slug']}/index.html",shell(r["client"],r["lead"],body,depth=2,path=f"work/{r['slug']}/"))

catalog = [
("Timbre booking service","timbre-studio","Python · SQL","A persisted booking, receipt and invoice register with restart recovery.","Backend"),
("Authenticated operations","studio-schedule-approvals","Java · Spring Security · Spring AI","Request, quote, approval and booking under one authenticated server workflow.","Backend"),
("Independent acceptance","timbre-acceptance","Python · SQL","Check the business outcome separately from the implementation.","Verification"),
("Invoice reconciliation","timbre-invoice-review","TypeScript","Reconcile the accepted price, billing register and invoice.","Finance"),
("Schedule review","studio-schedule-review","JavaScript · React","Review availability and acceptance when a proposal changes.","Verification"),
("Booking interface","simplyharbans.github.io/tree/main/studio-workspace/source/react","JavaScript · React","A separately built React view of a read-only reservation snapshot and quoted terms.","Interfaces"),
("Finance interface","simplyharbans.github.io/tree/main/studio-workspace/source/angular","TypeScript · Angular","A separately built Angular view checks the same read-only booking and invoice snapshot.","Interfaces"),
("Availability under delay","room-availability-cache","JavaScript","Prevent a late reply from restoring obsolete availability.","Concurrency"),
("Reservation conflicts","room-conflict-checker","Java","Test overlapping reservations before a room is accepted.","Concurrency"),
("Room geometry","room-outline-validator","Java","Validate room outlines and reject self-intersecting floor plans.","Validation"),
("Distinct outcomes","submission-outcomes/tree/main/kotlin-review","Kotlin","Check that replayed operations still represent one reservation.","Verification")
]
rows="".join(f'<li data-technologies="{e(tech)}"><a href="{GITHUB}/{url}"><span class="repo-type">{category}</span><h3>{e(name)}</h3><p>{e(desc)}</p><small>{e(tech)}</small></a></li>' for name,url,tech,desc,category in catalog)

teasers={
"wallenius-wilhelmsen":("From customer rules to production decisions","Equipment planning, enterprise integration and an AI delivery system. I lead the architecture, the backlog and the evidence needed to release."),
"wideroe-norwegian":("Modernising the airline platform","Java 8 to 21, Spring Boot 2 to 3, AWS and identity migration. I led the changes across booking, middleware, profile and payment systems."),
"storebrand-spp":("Connecting enterprise platforms","IBM MQ, Azure Service Bus and Key Vault. I owned integration services, certificate automation and Python tooling for Maven migration."),
"jpmorgan-chase":("Architecture with measurable outcomes","New-product onboarding from three months to two weeks. Ten thousand records processed in two hours. A six-team infrastructure migration."),
"products-and-earlier-work":("Full-stack products across industries","React and Spring products for education and commerce, plus logistics workflows for SAS Cargo and booking services for TUI UK.")
}
case_rows=[]
for r in eng:
    title,desc=teasers.get(r["slug"],(r["role"],r["lead"]))
    case_rows.append(f'''<article class="work-row"><div><p class="eyebrow">{e(contexts[r["slug"]])}</p><h3><a href="work/{r["slug"]}/">{e(r["client"])}</a></h3><p class="work-role">{e(r["role"])}</p></div><div><h4>{e(title)}</h4><p>{e(desc)}</p><a class="text-link" href="work/{r["slug"]}/">Explore the engagement</a></div></article>''')
sound='''<figure class="art" aria-label="Playable handpan in D Kurd"><div class="instrument"><div class="plate" aria-hidden="true"></div><div id="pan" role="group" aria-label="Choose a handpan note"><canvas id="steel" aria-hidden="true"></canvas></div></div><figcaption><button type="button" id="toggle" aria-pressed="false"><span id="playtext">Play study</span></button><span id="tone" aria-live="polite">D Kurd · 12 sec</span></figcaption></figure>'''
body=f'''<section class="wrap hero">
<div><p class="eyebrow">Forward deployed engineering &amp; applied AI</p><h1>Harbans<br>Singh <em>Grewal</em></h1>
<p class="hero-role">Technical Lead &amp; Solutions Architect</p>
<p class="hero-lead">I take enterprise problems from discovery to production. I architect AI delivery systems, modernise critical platforms and lead the work through implementation and release.</p>
<div class="actions"><a class="button" href="cv/">Read my CV</a><a class="button secondary" href="workspace/">Explore Timbre</a></div>
<p class="location">Oslo, Norway · 12+ years in engineering · Open to international travel</p></div>
<aside class="field-card"><p class="eyebrow">Current field work</p><h2>Wallenius <br>Wilhelmsen</h2><p class="card-context">Equipment management · Cognizant Norge</p>
<div class="field-lines"><p><span>Customer</span>Forecasting, availability and booking rules</p><p><span>Engineering</span>Java, Angular, Azure and enterprise integration</p><p><span>Ownership</span>Architecture, product decisions and production delivery</p><p><span>Applied AI</span>Software Delivery Intelligence</p></div>
<a href="work/{eng[0]["slug"]}/">Read the full engagement</a></aside>
</section>
<div class="clients"><div class="wrap"><span>Selected career work</span><p>Wallenius Wilhelmsen</p><p>Widerøe / Norwegian</p><p>Storebrand / SPP</p><p>JPMorgan Chase</p></div></div>
<section id="work" class="wrap section"><div class="section-heading"><div><p class="eyebrow">Customer ownership &amp; engineering depth</p><h2>Work that crosses<br><em>system boundaries.</em></h2></div><p>Business rules, architecture, implementation and the people who operate the result. Explore the decisions I owned across my career.</p></div>
<div class="work-list">{"".join(case_rows)}</div>
<p class="career-note">Cognizant Norge since 2021. Senior Software Engineer with Technical Lead and Solutions Architect responsibilities on EMS. Earlier direct employment at JPMorgan Chase in India. Project roles and employer titles are stated separately in the <a href="cv/">full CV</a>.</p>
</section>
<section class="intelligence" id="intelligence"><div class="wrap intelligence-grid"><div><p class="eyebrow">Software Delivery Intelligence</p><h2>Architecture for<br><em>AI-assisted delivery.</em></h2><p class="lead">I architected and built an integrated system of project knowledge, agents and enterprise tools for my delivery work.</p>
<p>Context persists across sessions. A coordinator delegates investigation, implementation and independent review. MCP connects the work to repositories, pipelines, data and browser evidence. I own the acceptance standard and production release decision.</p>
<a class="button pale" href="work/{eng[0]["slug"]}/#section-1">Inside the architecture</a></div>
<div class="architecture" aria-label="Software Delivery Intelligence architecture">
<div class="arch-context"><span>Persistent project context</span><strong>Business rules · Source evidence · Task state</strong></div>
<div class="arch-roles"><span>Coordinator</span><span>Builder</span><span>Independent reviewer</span></div>
<div class="arch-tools"><span>Enterprise tools through MCP</span><strong>Repositories · Azure DevOps · Pipelines · SQL · Browser</strong></div>
<div class="arch-decision"><span>Human acceptance</span><strong>Review the candidate, verify the result, decide the release</strong></div>
<p>The system supports work on a live client engagement. Its broader product acceptance remains open.</p></div></div></section>
<section class="wrap section" id="timbre"><div class="section-heading"><div><p class="eyebrow">Independent product engineering</p><h2>Timbre<br><em>Studio operations.</em></h2></div><p>A studio coordinator turns English or Norwegian enquiries into reviewed room offers and bookings, with recovery and invoice reconciliation.</p></div>
<div class="product"><div class="product-copy"><h3>From the inbox to a reconciled booking.</h3><p>Manage several requests. Review a room offer. Record the musician’s decision. Recover an interrupted reservation and close the case only when finance matches the agreement.</p>
<div class="actions"><a class="button" href="workspace/">Open the workspace</a><a class="text-link" href="timbre/">Explore the engineering</a></div>
<p class="fine">The public workspace uses fictional data saved on your device. The runnable Spring edition makes the server authoritative and persists cases in a database.</p></div>
<div class="journey" aria-label="Timbre workflow"><div><span>Request</span><strong>What does the musician need?</strong></div><div><span>Agreement</span><strong>Which room and price were accepted?</strong></div><div><span>Recovery</span><strong>Did the reservation succeed?</strong></div><div><span>Finance</span><strong>Does the invoice honour the agreement?</strong></div></div></div>
</section>
<section class="wrap section catalog" id="projects"><div class="section-heading"><div><p class="eyebrow">Connected implementation</p><h2>A purpose for<br><em>each technology.</em></h2></div><p>Explore the code behind the product and the engineering studies. Each repository addresses a specific part of the workflow.</p></div>
<div class="filter" aria-label="Filter implementation by technology" role="group"></div><p class="count" role="status">11 engineering components</p><ul class="repo-grid">{rows}</ul>
<div class="stack-index"><div><h3>Enterprise application work</h3><p>Java · Kotlin tooling · Python · JavaScript · TypeScript · SQL · Bash · PowerShell · HTML / CSS · XML / YAML</p></div><div><h3>Platforms &amp; delivery</h3><p>Spring Boot / Security · React / Redux · Angular · Kafka · IBM MQ · Azure Service Bus · REST / SOAP · AWS / Azure · Docker / Kubernetes · Terraform · CI/CD · OpenTelemetry</p></div></div>
<p class="fine">The <a href="cv/">CV</a> shows enterprise experience. The linked implementations show the independent portfolio work. <a href="engineering/#timbre">Explore the earlier policy, routing and verification studies</a>.</p>
</section>
<section class="sound-section" id="sound"><div class="wrap sound-grid"><div><p class="eyebrow">Music &amp; long-term direction</p><h2>The Arc of<br><em>Remembering.</em></h2><p>I’m a musician and lifelong contemplative practitioner. My longer-term work brings software, AI, music and practice together through K.O.S. and Satsanga.</p><p>I play handpan and tongue drums. This small D Kurd study is generated in your browser. Choose a note or play the sequence.</p><p class="fine">The instruments and studio setting give Timbre a personal connection. K.O.S. and Satsanga remain separate private projects.</p></div>{sound}</div></section>
<section class="wrap contact section"><p class="eyebrow">Technical leadership · Customer delivery · Applied AI</p><h2>Let’s work on<br><em>the whole problem.</em></h2><p>Architecture, hands-on engineering and delivery with the customer.</p><div class="actions"><a class="button" href="mailto:harbans_grewal@hotmail.com">Email Harbans</a><a class="button secondary" href="Harbans-Grewal-CV.pdf">Download CV</a><a class="text-link" href="{LINKEDIN}">LinkedIn</a></div></section>'''
write("index.html",shell("Technical leadership, enterprise delivery & applied AI","Harbans Singh Grewal, Technical Lead and Solutions Architect. Enterprise delivery at Wallenius Wilhelmsen, Widerøe, Storebrand/SPP and JPMorgan Chase. Explore the work and Timbre.",body,script='<script type="module" src="music.mjs"></script>'))

cv=(ROOT/"content/cv.md").read_text()
body=f'''<section class="wrap case-top"><p class="eyebrow">Career profile</p><h1>Harbans Singh Grewal</h1><div class="actions"><a class="button" href="../Harbans-Grewal-CV.pdf">Download the two-page CV</a><a class="text-link" href="../#work">Explore the detailed engagements</a></div></section>
<div class="wrap cv-layout"><aside><p class="eyebrow">The full record</p><p>The concise CV and this page share the same reviewed content.</p><p>Read the linked engagements for deeper architectural decisions and the context behind the outcomes.</p></aside><article class="cv-content">{markdown(cv)}</article></div>'''
write("cv/index.html",shell("CV",data["profile"]["summary"],body,depth=1,path="cv/"))

body='''<section class="wrap case-top"><a class="back" href="../">Portfolio</a><p class="eyebrow">Timbre · Independent product engineering</p><h1>Keep the agreement<br><em>through the exception.</em></h1><p class="case-lead">A studio coordinator must know what the musician agreed to, whether the room was reserved and which price finance should charge. The product carries that decision through the entire workflow.</p><div class="actions"><a class="button" href="../workspace/">Open the workspace</a><a class="button secondary" href="https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake">Run the Spring edition</a></div></section>
<div class="wrap case-layout"><aside class="case-index"><p class="eyebrow">Product brief</p><nav aria-label="Product sections"><a href="#customer">The customer problem</a><a href="#workflow">The complete workflow</a><a href="#architecture">The engineering</a><a href="#ai">Where AI helps</a><a href="#evidence">What the evidence shows</a></nav></aside>
<article>
<section id="customer" class="case-section"><h2>Three systems, one agreement</h2><p>Requests arrive as messages. The calendar can change while a group decides. Finance may still carry the original price after the studio offers a different room.</p><p>A useful deployment starts with the coordinator’s workflow and finance’s acceptance rule. Who can approve a price change? Which record is authoritative? How should staff proceed if the confirmation never arrives? Timbre makes those questions visible in the product.</p></section>
<section id="workflow" class="case-section"><h2>Operate a shift</h2><ol><li>Create and review a request with its date, group size, duration and access needs.</li><li>Choose an eligible room and make a priced offer. Record who accepted that exact offer.</li><li>Reserve the room. If the response is interrupted, recover the same operation and booking.</li><li>Compare the accepted amount with the billing register and invoice. Hold disagreements for review.</li><li>Correct the synthetic billing records, close the case and inspect its history.</li></ol><p>The queue lets an operator move between cases and return to unfinished work. Failure exercises are separate controls, so they can be introduced deliberately while testing recovery.</p></section>
<section id="architecture" class="case-section"><h2>Make the server responsible</h2><p>The Spring edition uses the authenticated staff identity to scope cases. Requests, offers, approval, booking and audit entries are persisted. The server supplies IDs and prices, checks revisions and records the reservation transactionally.</p><p>Booking operations have stable identities. A duplicate request can recover an existing outcome. A changed quote needs a new approval, and a stale browser cannot overwrite the latest case.</p><p>The public GitHub workspace uses an explicit guest adapter with browser storage. It shares the interface and allows visitors to inspect the workflow without installing the Spring edition.</p><p>React and Angular remain independently built booking and finance views of read-only snapshots. Both are included locally in the Spring edition and support every room, date and duration in the workflow. Python provides an independent acceptance checker. The Kotlin reviewer counts distinct results through retries. SQL, concurrency and validation examples remain linked to their specific responsibilities.</p></section>
<section id="ai" class="case-section"><h2>Interpret the request, then review</h2><p>Spring AI 2.1 on Spring Boot 4.2, with Ollama, turns an English or Norwegian message into proposed fields. Application checks seek supporting phrases in the original message. Staff review the result before it enters the workflow. The model has no authority to set a price, approve an offer or reserve a room.</p><p>The recorded comparison used eleven authored requests. The larger model produced acceptable drafts for five of six clear requests. Both tested configurations withheld the five unsuitable requests. These are small synthetic regression results, with the application checks included.</p><div class="actions"><a class="button secondary" href="../desk/#ai">Inspect every recorded case</a><a class="text-link" href="../desk/staff/">Watch the earlier Spring intake flow</a></div></section>
<section id="evidence" class="case-section"><h2>Inspect the result</h2><p>A consistent pair of records can still be wrong. In the sample case, both billing records show NOK 330 after the group approved Cedar at NOK 540. Acceptance uses the last approved quote as an independent reference.</p><p>The repository contains the workflow tests and instructions to reproduce the service. A separate Python checker reads exported cases and calculates the expected price from its own tariff before checking the agreement, booking, finance and closing history. Use a different browser session to check identity separation, retry the same booking operation and restart the process to check persistence.</p><p>This is an independent product with fictional studio records. There is no connected commercial calendar, payment provider or live customer approval channel. Customer adoption and operational savings remain to be measured in a real pilot.</p><div class="actions"><a class="button" href="https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake">Inspect source &amp; tests</a><a class="text-link" href="../engineering/#timbre">Earlier engineering studies</a></div></section>
</article></div>'''
write("timbre/index.html",shell("Timbre engineering","The studio workflow from reviewed request to approved quote, recoverable booking and checked invoice. Inspect the architecture and evidence.",body,depth=1,path="timbre/"))
print("Built portfolio, CV, Timbre brief and",len(eng),"engagement pages.")

