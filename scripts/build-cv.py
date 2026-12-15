#!/usr/bin/env python3
"""Build the two-page print CV, leaving the published file untouched.

Run python3 scripts/build-cv.py from a checkout with ReportLab installed.
CV_FONT_DIR can point to a directory containing the two Inter fonts below.
The print copy is intentionally shorter than the web CV in content/cv.md.
Check the rendered draft and the links before updating the public PDF.
"""
import os
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab import rl_config
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "build" / "Harbans-Grewal-CV-draft.pdf"
FONTS = Path(os.getenv("CV_FONT_DIR", "/usr/share/fonts/truetype/artifacts/inter"))
PORTFOLIO = "https://simplyharbans.github.io/"
GITHUB = "https://github.com/SimplyHarbans"
LINKEDIN = "https://www.linkedin.com/in/harbans-singh-grewal-19081991/"
EMAIL = "harbans_grewal@hotmail.com"
NAME = "Harbans Singh Grewal"

WIDTH, HEIGHT = A4
LEFT = 38
RIGHT = WIDTH - LEFT
INK = HexColor("#102748")
TEXT = HexColor("#20354A")
BLUE = HexColor("#17479B")
MUTED = HexColor("#425C74")
LINE = HexColor("#B3C7E5")


def link(title, route):
    return f'<a href="{PORTFOLIO}{route}" color="#17479B"><b>{escape(title)}</b></a>'


class CV:
    def __init__(self):
        rl_config.useA85 = False
        pdfmetrics.registerFont(TTFont("Inter", str(FONTS / "Inter_400Regular.ttf")))
        pdfmetrics.registerFont(TTFont("Inter-Bold", str(FONTS / "Inter_700Bold.ttf")))
        pdfmetrics.registerFontFamily("Inter", normal="Inter", bold="Inter-Bold")
        OUT.parent.mkdir(exist_ok=True)
        self.pdf = Canvas(str(OUT), pagesize=A4, invariant=1, pageCompression=1)
        self.pdf.setTitle(f"{NAME} | Technical Lead & Solutions Architect")
        self.pdf.setAuthor(NAME)
        self.pdf.setSubject("Forward deployed engineering, applied AI and enterprise delivery")
        self.y = HEIGHT - 32

    def line(self, y):
        self.pdf.setLineWidth(0.55)
        self.pdf.setStrokeColor(LINE)
        self.pdf.line(LEFT, y, RIGHT, y)

    def label(self, x, y, text, size, color=INK, bold=False, href=None, right=False):
        face = "Inter-Bold" if bold else "Inter"
        width = pdfmetrics.stringWidth(text, face, size)
        if right:
            x -= width
        if x < LEFT or x + width > RIGHT + 0.01:
            raise ValueError(f"Line too wide: {text}")
        self.pdf.setFont(face, size)
        self.pdf.setFillColor(color)
        self.pdf.drawString(x, y, text)
        if href:
            self.pdf.linkURL(href, (x, y - 2, x + width, y + size))
            self.pdf.setLineWidth(0.45)
            self.pdf.setStrokeColor(LINE)
            self.pdf.line(x, y - 2.4, x + width, y - 2.4)
        return x + width

    def header(self):
        size = 74
        cx, cy = LEFT + size / 2, self.y - size / 2
        self.pdf.saveState()
        clip = self.pdf.beginPath()
        clip.circle(cx, cy, size / 2)
        self.pdf.clipPath(clip, stroke=0)
        # ImageReader keys the PDF image by content, so checkout paths do not alter the PDF.
        portrait = ImageReader(str(ROOT / "assets/branding/harbans-grewal.jpg"))
        self.pdf.drawImage(portrait, LEFT, self.y - size, size, size)
        self.pdf.restoreState()
        self.pdf.setLineWidth(1.4)
        self.pdf.setStrokeColor(LINE)
        self.pdf.circle(cx, cy, size / 2)
        x = LEFT + size + 15
        self.label(x, self.y - 19, NAME, 21, INK, True)
        self.label(x, self.y - 37, "Technical Lead & Solutions Architect", 11.5, BLUE, True)
        self.label(x, self.y - 52, "Forward deployed engineering  ·  Applied AI  ·  Product delivery", 9.2, MUTED)
        end = self.label(x, self.y - 69, EMAIL, 9.15, TEXT, href="mailto:" + EMAIL)
        self.label(end + 6, self.y - 69, "·  +47 462 65 100  ·  Oslo, Norway", 9.15, TEXT)
        for n, (title, url) in enumerate([
            ("Portfolio", PORTFOLIO), ("AI case study", PORTFOLIO + "ai-engineering/"),
            ("GitHub", GITHUB), ("LinkedIn", LINKEDIN),
        ]):
            self.label(RIGHT, self.y - 14 - 18*n, title, 9.2, BLUE, True, url, right=True)
        self.y -= size + 15

    def section(self, heading, aside=""):
        self.y -= 9
        self.label(LEFT, self.y, heading.upper(), 9.1, BLUE, True)
        if aside:
            self.label(RIGHT, self.y, aside, 8.9, MUTED, right=True)
        self.line(self.y - 5)
        self.y -= 12

    def paragraph(self, markup, *, size=9.45, leading=13.2, gap=4, color=TEXT, indent=0):
        style = ParagraphStyle("cv", fontName="Inter", fontSize=size, leading=leading,
                               textColor=color, splitLongWords=False)
        block = Paragraph(markup, style)
        _, height = block.wrap(RIGHT - LEFT - indent, HEIGHT)
        self.y -= height
        block.drawOn(self.pdf, LEFT + indent, self.y)
        self.y -= gap

    def project(self, client, slug, role):
        self.paragraph(link(client, f"work/{slug}/") + "  ·  " + escape(role),
                       size=11.1, leading=14.4, color=INK, gap=5)

    def point(self, markup):
        self.pdf.setFillColor(BLUE)
        self.pdf.circle(LEFT + 3.2, self.y - 6.4, 1.35, fill=1, stroke=0)
        self.paragraph(markup, indent=11.5)

    def finish(self, number):
        margin = self.y - 40
        if margin < 0:
            raise ValueError(f"Page {number} is too long by {-margin:.1f} points")
        print(f"Page {number}: {margin:.1f} points above the footer")
        self.line(33)
        self.label(LEFT, 19, NAME + "   /   Curriculum vitae", 7.8, MUTED)
        self.label(RIGHT, 19, f"Page {number} of 2", 7.8, MUTED, right=True)
        self.pdf.showPage()
        self.y = HEIGHT - 32


def leadership(cv):
    cv.header()
    cv.section("Profile", "12+ years in logistics, aviation, insurance and banking")
    cv.paragraph(
        "I architected and built <b>Software Delivery Intelligence</b>. Its AI agents proactively detected, "
        "diagnosed and resolved <b>multiple integration failures</b> while all service health checks stayed green. "
        "Across <b>13 integration paths</b>, they exposed rejected bookings, incomplete schedules and missed tracking updates.",
        size=10.3, leading=14.2, gap=7, color=INK)
    cv.paragraph(
        "I lead engineering teams from customer discovery through production release and recovery.<br/>"
        "Based in Oslo, Norway. Available for EU/UK client visits and business trips. No relocation.", gap=8)
    cv.section("Cognizant Norge", "Senior Software Engineer  ·  2021 to present")
    cv.project("Wallenius Wilhelmsen", "wallenius-wilhelmsen", "Equipment Management System")
    cv.paragraph(
        "<b>Technical Lead &amp; Solutions Architect</b>  ·  Product Owner and Scrum Master responsibilities",
        gap=3)
    cv.paragraph(
        "I lead architecture and delivery across equipment planning, maintenance, bookings and voyage schedules. I work with "
        "planners to define when they can promise equipment at a port. I turn their workbook examples into "
        "API contracts and acceptance tests, prioritise the backlog and lead sprint planning and reviews.", gap=4)
    cv.paragraph("Java 17  ·  Spring Boot 3  ·  Angular 17  ·  Azure Container Apps  ·  Azure SQL  ·  Key Vault  ·  Azure DevOps",
                 size=9.0, leading=12.2, gap=9, color=MUTED)
    cv.paragraph(link("Software Delivery Intelligence", "ai-engineering/") + "  /  Architecture and delivery",
                 size=10.7, leading=14.4, gap=5)
    cv.point(
        "I designed a coordinator for <b>parallel investigations</b>. Stored project decisions, "
        "task checkpoints and a code dependency graph let agents resume across sessions. An independent reviewer derives the "
        "expected result from the customer’s rule and tests the implementation against it.")
    cv.point(
        "I connected <b>Azure DevOps, Git, pipelines, SQL and browser checks</b> through MCP and structured tools. I "
        "set agent permissions and used the system from investigation through review and deployment to Test.")
    cv.point(
        "The agents compared <b>sent and stored records</b> and found missing bookings before a customer raised a "
        "ticket. Amendments to older bookings made the dashboard look healthy. I coordinated the correction with "
        "partner teams and verified that new bookings matched the right voyages.")
    cv.point(
        "My agents traced a stale arrival time to a <b>pending JPA write</b> and corrected the "
        "execution order. I checked the first update in SQL Server and reviewed the regression test. QA confirmed the fix.")
    cv.point(
        "Two queries passed isolated tests but failed in the application. Our <b>new review check flagged both on "
        "replay</b>. Engineers now show the application run or disclose the remaining risk.")
    cv.point(
        "After <b>4,857 checks passed</b>, an " + link("independent AI reviewer", "ai-engineering/#independent-review") +
        " caught a stale browser response and a retry accepted after its deadline. "
        "I held the release until a fresh review confirmed both fixes.")
    cv.y -= 3
    cv.paragraph("<b>Delivery outcomes and production decisions</b>", size=10.7, leading=14.4, gap=5, color=BLUE)
    cv.point(
        "We removed repeated database reads and cut the time for a regional forecast API request "
        "from about two minutes to <b>2.9 seconds on Test data</b>. All <b>69,888 weekly values</b> matched the "
        "baseline. Independent SQL queries confirmed both new totals.")
    cv.point(
        "I led <b>two production hotfixes</b> and authorised four production changes. One fix corrected double counting "
        "on the planning screen. The other preserved both voyage links at a shared stop. A database test "
        "stopped the first build before staging. I verified both links on fresh schedule updates after release.")
    cv.point(
        "I check the running build against the one I authorised. QA owns test "
        "sign-off. A rollback could erase a voyage link, so I chose to <b>fix forward</b>. I also assessed security across "
        "applications and Azure and documented recovery time and data loss risks for disaster recovery planning.")
    cv.y -= 5
    cv.section("Engineering")
    cv.paragraph("<b>Application and AI</b>  ·  Java 8 to 21, Kotlin, Spring Boot, Spring AI, Angular, React, TypeScript, SQL, Python",
                 size=9.1, leading=12, gap=3)
    cv.paragraph("<b>Cloud and delivery</b>  ·  Azure, AWS, Docker, Kubernetes, Terraform, Kafka, Jenkins, GitHub Actions, Playwright",
                 size=9.1, leading=12, gap=0)
    cv.finish(1)


def experience(cv):
    cv.section("Highlighted projects", "Engineering, migrations and production ownership")
    cv.project("Widerøe / Norwegian", "wideroe-norwegian", "Lead Java Architect")
    cv.point(
        "With Norwegian’s team, I migrated Widerøe users and their identity mappings to <b>Norwegian’s sign-in "
        "platform</b> using SAP Customer Data Cloud. I led the modernisation of Widerøe’s middleware to meet "
        "Norwegian group infrastructure and compliance standards.")
    cv.point(
        "I led the upgrade from <b>Java 8 to 21 and Spring Boot 2 to 3</b> across booking, profile and payment "
        "services. I reorganised shared Maven modules, migrated APIs to Jakarta EE and moved routing from "
        "Zuul to Spring Cloud Gateway. I adapted Spring Security for WebFlux.")
    cv.point(
        "I led the move from MySQL on EC2 to <b>Aurora Serverless v2</b>, introduced Terraform and replaced "
        "static AWS credentials with IAM roles. I diagnosed a slow lookup and added an index, avoiding a read "
        "replica. I also tuned the HikariCP connection pool.")
    cv.point(
        "I built reusable Jenkins pipelines with SonarQube, Flyway and CodeDeploy. I linked Playwright test "
        "requests to OpenTelemetry traces and Elastic logs so teams could trace a failed booking across services.")
    cv.point(
        "I built Kotlin tooling, set review standards and created a team knowledge base of architecture diagrams, "
        "integration patterns and deployment runbooks. I mentored developers, QA and DevOps engineers.")
    cv.y -= 8
    cv.project("Storebrand / SPP Technology", "storebrand-spp", "Backend Java Lead")
    cv.point(
        "I designed and led an insurance data migration from IBM Integration Bus and MQ to <b>Azure Data "
        "Factory</b>. I worked back from the receiving application’s requirements and tested the output in production.")
    cv.point(
        "I built a separate <b>Java relay from IBM MQ to Azure Service Bus</b>, its GitHub Actions pipeline and "
        "Java libraries for Key Vault. I automated TLS certificate management.")
    cv.point(
        "I wrote a Python tool to migrate Maven packages to GitHub Packages in dependency order, upload "
        "independent packages in parallel and retry failed uploads.")
    cv.y -= 8
    cv.project("JPMorgan Chase", "jpmorgan-chase", "Senior Full-Stack Engineer")
    cv.point(
        "I secured approval from architecture, operations and finance for an infrastructure upgrade spanning "
        "three servers. I coordinated the migration across six teams with more than 300 developers in total. "
        "<b>Deployment time fell from 45 to 10 minutes.</b>")
    cv.point(
        "I made settlement instructions configurable by product. <b>Product setup fell from three months to two "
        "weeks.</b> In a separate Java service, parallel processing cut a 10,000-record job <b>from eight hours to two.</b>")
    cv.point(
        "I moved collateral account services out of a monolith into microservices. I worked with end users and "
        "product owners, served as Scrum Master, mentored engineers and handled critical incidents.")
    cv.y -= 5
    cv.paragraph(link("Earlier client work", "work/products-and-earlier-work/") +
                 "  ·  I built Angular and Spring cargo booking workflows for SAS Cargo, Java order services for "
                 "TUI UK and software for tracking Cisco devices.")
    cv.paragraph(link("Freelance products", "work/freelance-products/") +
                 "  ·  I delivered React and Spring Boot applications on AWS for Characterdaily "
                 "(lesson planning and notifications) and Vowels (orders, inventory and PayPal payments).", gap=8)
    cv.y -= 4
    cv.section("Independent engineering", "Public demonstrations with fictional data")
    cv.paragraph(link("Timbre Studio", "studio-ai/#language-results") +
                 "  ·  I built a Java 21 booking service with Spring Security, Spring AI and local inference. "
                 "On 16 tuning examples, revising the review prompt improved correct drafts from 4/8 to 6/8. "
                 "Both runs withheld all eight unsuitable requests.")
    cv.paragraph(link("Cargo Planner", "port-call/") + "  ·  I built a cargo optimiser and checked each plan against all 729 possible "
                 "assignments per scenario. The planner shows which shipments lose space when priorities change.")
    cv.paragraph(link("Clearing Desk", "banking/") + "  ·  I built a reconciliation app that catches offsetting errors even when totals "
                 "match. An independent Python checker verifies each entry in the exported decision.", gap=8)
    cv.y -= 4
    cv.section("Certification, education and languages")
    cv.paragraph("<b>ChatGPT Solutions Practitioner</b>  ·  OpenAI  ·  October 2026 to October 2027", gap=1)
    cv.paragraph("<b>B.E., Computer Science and Engineering</b>  ·  Visvesvaraya Technological University  ·  2013", gap=1)
    cv.paragraph("<b>Languages</b>  ·  Professional English  ·  Norwegian A2, improving", gap=0)
    cv.finish(2)


if __name__ == "__main__":
    cv = CV()
    leadership(cv)
    experience(cv)
    cv.pdf.save()
    print(OUT)
