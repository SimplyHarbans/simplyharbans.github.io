#!/usr/bin/env python3
"""Typeset the reviewed Markdown CV. Requires ReportLab and an Inter font family.

Set CV_FONT_DIR to a folder containing Inter_400Regular.ttf and Inter_700Bold.ttf,
or install the matching fonts in /usr/share/fonts/truetype/artifacts/inter.
The public web CV is generated from the same content/cv.md by build-profile.py.
"""
from pathlib import Path
from html import escape
import os
import re
from reportlab import rl_config
from reportlab.pdfgen import canvas
from reportlab.platypus import SimpleDocTemplate, Paragraph, PageBreak, Spacer
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from PIL import Image
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT/'assets/branding/mandala.png'
rl_config.useA85 = False
FONT = Path(os.environ.get('CV_FONT_DIR', '/usr/share/fonts/truetype/artifacts/inter'))
pdfmetrics.registerFont(TTFont('Inter', str(FONT/'Inter_400Regular.ttf')))
pdfmetrics.registerFont(TTFont('Inter-Bold', str(FONT/'Inter_700Bold.ttf')))
pdfmetrics.registerFontFamily('Inter', normal='Inter', bold='Inter-Bold', italic='Inter', boldItalic='Inter-Bold')
INK = HexColor('#101d2d')
TEXT = HexColor('#1d2936')
MUTED = HexColor('#48596d')
LINE = HexColor('#4875c5')
styles = {
    'title': ParagraphStyle('title',fontName='Inter-Bold',fontSize=25,leading=30,textColor=INK,spaceAfter=6),
    'body': ParagraphStyle('body',fontName='Inter',fontSize=9.1,leading=11.2,textColor=TEXT,spaceAfter=2),
    'headline': ParagraphStyle('headline',fontName='Inter-Bold',fontSize=11.2,leading=14,textColor=INK,spaceAfter=5),
    'h2': ParagraphStyle('h2',fontName='Inter-Bold',fontSize=12,leading=14.5,textColor=INK,spaceBefore=4,spaceAfter=2,keepWithNext=True),
    'h3': ParagraphStyle('h3',fontName='Inter-Bold',fontSize=11.6,leading=14.5,textColor=HexColor('#214da9'),spaceBefore=4,spaceAfter=2,keepWithNext=True),
    'h4': ParagraphStyle('h4',fontName='Inter-Bold',fontSize=10.5,leading=13.8,textColor=INK,spaceBefore=4,spaceAfter=2,keepWithNext=True),
    'bullet': ParagraphStyle('bullet',fontName='Inter',fontSize=9.1,leading=11.2,textColor=TEXT,leftIndent=8,firstLineIndent=-8,spaceAfter=2),
    'contact': ParagraphStyle('contact',fontName='Inter',fontSize=9,leading=12,textColor=MUTED,spaceAfter=4),
}

def rich(text):
    text=text.replace('\u2013', '-').replace('\u2014', '-').replace('\u2011', '-')
    text=escape(text.replace('](../', '](https://simplyharbans.github.io/'))
    text=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',r'<a href="\2" color="#214da9">\1</a>',text)
    text=re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',text)
    return text

class CVCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        kwargs['invariant'] = 1
        super().__init__(*args,**kwargs)
        self._pages=[]
    def showPage(self):
        self._pages.append(dict(self.__dict__))
        self._startPage()
    def save(self):
        count=len(self._pages)
        for state in self._pages:
            self.__dict__.update(state)
            if self._pageNumber == 1:
                self.draw_mark()
            self.setStrokeColor(LINE)
            self.setLineWidth(1.5)
            self.line(41,A4[1]-24,A4[0]-41,A4[1]-24)
            self.setStrokeColor(LINE)
            self.setLineWidth(.45)
            self.line(41,37,A4[0]-41,37)
            self.setFillColor(MUTED)
            self.setFont('Inter',7.5)
            self.drawString(41,25,'HARBANS SINGH GREWAL  /  Applied AI · Enterprise Delivery')
            self.drawRightString(A4[0]-41,25,f'{self._pageNumber} / {count}')
            super().showPage()
        super().save()

    def draw_mark(self):
        size = 42
        x, y = A4[0] - 41 - size, A4[1] - 36 - size
        self.saveState()
        circle = self.beginPath()
        circle.circle(x + size / 2, y + size / 2, size / 2)
        self.clipPath(circle, stroke=0, fill=0)
        with Image.open(BRAND) as source:
            mark = source.convert('RGBA')
        mark.thumbnail((300, 300), Image.Resampling.LANCZOS)
        self.drawImage(ImageReader(mark), x, y, width=size, height=size, mask='auto')
        self.restoreState()

story=[]
for line in (ROOT/'content/cv.md').read_text().splitlines():
    line=line.strip()
    if not line: continue
    if line in ('## Profile', '## Highlighted Projects', '## Key projects'):
        story.append(Spacer(1, 4))
        continue
    if line.startswith(('### Widerøe / Norwegian','### [Widerøe / Norwegian]')):
        story.append(PageBreak())
    if line.startswith('**Technical Lead | Solutions Architect |'):
        story.append(Paragraph(rich(line),styles['headline']))
    elif line.startswith('# '):
        story.append(Paragraph(rich(line[2:]),styles['title']))
    elif line.startswith('## '):
        story.append(Paragraph(rich(line[3:]),styles['h2']))
    elif line.startswith('### '):
        story.append(Paragraph(rich(line[4:]),styles['h3']))
    elif line.startswith('#### '):
        story.append(Paragraph(rich(line[5:]),styles['h4']))
    elif line.startswith('- '):
        story.append(Paragraph('• '+rich(line[2:]),styles['bullet']))
    elif line.startswith('[') or line.startswith('Oslo,') or line.startswith('Target role'):
        story.append(Paragraph(rich(line),styles['contact']))
    else:
        story.append(Paragraph(rich(line),styles['body']))

dest=ROOT/'build'/'Harbans-Grewal-CV-draft.pdf'
dest.parent.mkdir(exist_ok=True)
doc=SimpleDocTemplate(str(dest),pagesize=A4,rightMargin=41,leftMargin=41,topMargin=34,bottomMargin=48,
    title='Harbans Singh Grewal - Applied AI, Technical Leadership & Solutions Architecture',author='Harbans Singh Grewal',
    subject='AI systems engineering, forward deployed delivery, enterprise architecture and verified outcomes')
doc.build(story,canvasmaker=CVCanvas)
print(dest)
