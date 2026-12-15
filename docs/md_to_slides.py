"""Build a Google Slides-ready PowerPoint from the thesis."""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import nsmap
from pptx.util import Emu, Inches, Pt
from lxml import etree


OUT = Path(__file__).with_name("Punim_Diplome_Gentiana_Mejzini.pptx")

# Widescreen 16:9 — native Google Slides size
W, H = Inches(13.333), Inches(7.5)

NAVY = RGBColor(0x0B, 0x10, 0x20)
SURFACE = RGBColor(0x12, 0x1A, 0x2E)
RAISED = RGBColor(0x18, 0x23, 0x39)
ACCENT = RGBColor(0x60, 0xA5, 0xFA)
ACCENT2 = RGBColor(0xA7, 0x8B, 0xFA)
SUCCESS = RGBColor(0x4A, 0xDE, 0x80)
WARNING = RGBColor(0xFB, 0xBF, 0x24)
DANGER = RGBColor(0xF8, 0x71, 0x71)
TEXT = RGBColor(0xE8, 0xEE, 0xFC)
MUTED = RGBColor(0x9A, 0xAB, 0xC8)
FAINT = RGBColor(0x6B, 0x7C, 0x9C)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
DARK = RGBColor(0x08, 0x11, 0x1F)


def _set_run(run, size=18, bold=False, color=TEXT, italic=False, font="Calibri"):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    run.font.name = font


def add_bg(slide, color=NAVY):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, W, H)
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    spTree = slide.shapes._spTree
    sp = shape._element
    spTree.remove(sp)
    spTree.insert(2, sp)
    return shape


def add_rect(slide, l, t, w, h, fill, line=None):
    s = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, l, t, w, h)
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    if line is None:
        s.line.fill.background()
    else:
        s.line.color.rgb = line
        s.line.width = Pt(1.25)
    # slightly round
    s.adjustments[0] = 0.08
    return s


def add_bar(slide, l, t, w, h, fill):
    s = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, l, t, w, h)
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    s.line.fill.background()
    return s


def textbox(slide, l, t, w, h, text, *, size=18, bold=False, color=TEXT, align=PP_ALIGN.LEFT, italic=False, font="Calibri"):
    box = slide.shapes.add_textbox(l, t, w, h)
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    _set_run(run, size=size, bold=bold, color=color, italic=italic, font=font)
    return box


def bullets(slide, l, t, w, h, items, *, size=18, color=TEXT, level_size=None):
    box = slide.shapes.add_textbox(l, t, w, h)
    tf = box.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.LEFT
        p.space_after = Pt(10)
        p.level = 0
        run = p.add_run()
        run.text = "•  " + item
        _set_run(run, size=size, color=color)
    return box


def footer(slide, page, total=28):
    add_bar(slide, 0, Inches(7.28), W, Inches(0.22), SURFACE)
    textbox(slide, Inches(0.5), Inches(7.22), Inches(9), Inches(0.28),
            "Gentiana Mejzini  ·  Robot Collisions  ·  Punim diplome",
            size=11, color=FAINT)
    textbox(slide, Inches(11.4), Inches(7.22), Inches(1.5), Inches(0.28),
            f"{page}  /  {total}", size=11, color=FAINT, align=PP_ALIGN.RIGHT)


def section_header(slide, kicker, title, subtitle=None):
    add_bar(slide, 0, 0, Inches(0.14), H, ACCENT)
    textbox(slide, Inches(0.55), Inches(0.28), Inches(12), Inches(0.32),
            kicker.upper(), size=12, bold=True, color=ACCENT)
    textbox(slide, Inches(0.55), Inches(0.52), Inches(12.2), Inches(0.7),
            title, size=28, bold=True, color=WHITE)
    if subtitle:
        textbox(slide, Inches(0.55), Inches(1.15), Inches(12.2), Inches(0.4),
                subtitle, size=14, color=MUTED)


def card(slide, l, t, w, h, title, body, accent=ACCENT):
    add_rect(slide, l, t, w, h, SURFACE, RGBColor(0x24, 0x30, 0x4A))
    add_bar(slide, l, t, Inches(0.1), h, accent)
    textbox(slide, l + Inches(0.28), t + Inches(0.16), w - Inches(0.4), Inches(0.4),
            title, size=15, bold=True, color=accent)
    if isinstance(body, list):
        bullets(slide, l + Inches(0.22), t + Inches(0.52), w - Inches(0.4), h - Inches(0.65),
                body, size=14, color=TEXT)
    else:
        textbox(slide, l + Inches(0.28), t + Inches(0.55), w - Inches(0.45), h - Inches(0.7),
                body, size=14, color=MUTED)


def build():
    prs = Presentation()
    prs.slide_width = W
    prs.slide_height = H
    blank = prs.slide_layouts[6]
    total = 26
    n = 0

    def new():
        nonlocal n
        n += 1
        s = prs.slides.add_slide(blank)
        add_bg(s)
        return s

    # 1 Title
    s = new()
    add_bar(s, 0, 0, W, Inches(0.12), ACCENT)
    add_bar(s, 0, Inches(7.38), W, Inches(0.12), ACCENT2)
    textbox(s, Inches(0.7), Inches(1.15), Inches(12), Inches(0.35),
            "PUNIM DIPLOME  ·  BACHELOR  ·  FIEK", size=14, bold=True, color=ACCENT)
    textbox(s, Inches(0.7), Inches(1.6), Inches(12), Inches(2.1),
            "Vizualizues interaktiv i algoritmit\nRobot Collisions",
            size=36, bold=True, color=WHITE)
    textbox(s, Inches(0.7), Inches(3.85), Inches(12), Inches(0.9),
            "Zhvillimi i një vegle në ueb për zgjidhjen dhe vizualizimin hap pas hapi\n"
            "të përplasjes së robotëve në një hapësirë një-dimensionale",
            size=16, color=MUTED)
    add_rect(s, Inches(0.7), Inches(5.15), Inches(3.6), Inches(1.15), SURFACE, RGBColor(0x24, 0x30, 0x4A))
    textbox(s, Inches(0.9), Inches(5.28), Inches(3.3), Inches(0.35), "Kandidatja", size=12, color=FAINT)
    textbox(s, Inches(0.9), Inches(5.55), Inches(3.3), Inches(0.5), "Gentiana Mejzini", size=18, bold=True, color=WHITE)
    add_rect(s, Inches(4.5), Inches(5.15), Inches(3.6), Inches(1.15), SURFACE, RGBColor(0x24, 0x30, 0x4A))
    textbox(s, Inches(4.7), Inches(5.28), Inches(3.3), Inches(0.35), "Institucioni", size=12, color=FAINT)
    textbox(s, Inches(4.7), Inches(5.55), Inches(3.3), Inches(0.5), "Prishtinë, 2026", size=18, bold=True, color=WHITE)
    add_rect(s, Inches(8.3), Inches(5.15), Inches(4.2), Inches(1.15), SURFACE, RGBColor(0x24, 0x30, 0x4A))
    textbox(s, Inches(8.5), Inches(5.28), Inches(3.9), Inches(0.35), "LeetCode 2751", size=12, color=FAINT)
    textbox(s, Inches(8.5), Inches(5.55), Inches(3.9), Inches(0.5), "Sort + Stack  ·  O(n log n)", size=16, bold=True, color=ACCENT)

    # 2 Agenda
    s = new()
    section_header(s, "Përmbajtja", "Struktura e prezantimit")
    items = [
        ("01", "Problemi", "Robotët, rregullat e përplasjes, rezultati"),
        ("02", "Teoria", "Algoritmi, steku LIFO, kompleksiteti"),
        ("03", "Arkitektura", "Algoritmi gjeneron gjendjet, React i vizaton"),
        ("04", "Implementimi", "Kodi, hapat e simulimit, ndërfaqja"),
        ("05", "Testimi", "28 teste, gjurmimi i shembullit, përfundime"),
    ]
    for i, (num, title, desc) in enumerate(items):
        x = Inches(0.55) + (i % 5) * Inches(2.5)
        y = Inches(2.0)
        add_rect(s, x, y, Inches(2.32), Inches(3.6), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        textbox(s, x + Inches(0.18), y + Inches(0.3), Inches(2), Inches(0.55), num, size=28, bold=True, color=ACCENT)
        textbox(s, x + Inches(0.18), y + Inches(1.15), Inches(2), Inches(0.8), title, size=18, bold=True, color=WHITE)
        textbox(s, x + Inches(0.18), y + Inches(2.0), Inches(2), Inches(1.3), desc, size=13, color=MUTED)
    footer(s, n, total)

    # 3 Motivation
    s = new()
    section_header(s, "1. Hyrje", "Pse ky problem?",
                   "Vështirësia nuk është sintaksa, por gjendja e brendshme e algoritmit.")
    questions = [
        "Pse pikërisht stek dhe jo listë apo radhë?",
        "Pse robotët renditen paraprakisht sipas pozicionit?",
        "Pse një robot L mund të shkatërrojë disa me radhë?",
        "Pse cikli while nuk e bën algoritmin O(n²)?",
    ]
    for i, q in enumerate(questions):
        y = Inches(1.85) + i * Inches(1.15)
        add_rect(s, Inches(0.55), y, Inches(12.2), Inches(1.0), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        add_bar(s, Inches(0.55), y, Inches(0.12), Inches(1.0), ACCENT2 if i % 2 else ACCENT)
        textbox(s, Inches(0.95), y + Inches(0.28), Inches(11.4), Inches(0.5), q, size=20, color=WHITE)
    footer(s, n, total)

    # 4 Problem
    s = new()
    section_header(s, "1.3  Problemi", "Robot Collisions  ·  LeetCode 2751")
    card(s, Inches(0.55), Inches(1.8), Inches(4.0), Inches(4.6), "Hyrja",
         ["positions[i] — pozicioni në vijë",
          "healths[i] — pika e shëndetit",
          "directions[i] — L ose R",
          "n robotë, gjatësi e njëjtë",
          "lëvizin njëkohësisht, me shpejtësi të barabartë"])
    card(s, Inches(4.75), Inches(1.8), Inches(4.0), Inches(4.6), "Dalja",
         ["Shëndetet e mbijetuesve",
          "Sipas renditjes ORIGJINALE të hyrjes",
          "Jo sipas pozicionit në vijë",
          "Nëse asnjë nuk mbijeton → []"])
    card(s, Inches(8.95), Inches(1.8), Inches(3.8), Inches(4.6), "Vëzhgimi kyç",
         ["E njëjta drejtim → nuk takohen",
          "L pastaj R → largohen",
          "Përplasje VETËM kur:",
          "R →     ← L"],
         accent=WARNING)
    footer(s, n, total)

    # 5 Collision rules
    s = new()
    section_header(s, "Tabela 1", "Tri rastet e përplasjes")
    rows = [
        ("Rasti 1", "A.health == B.health", "Të dy shkatërrohen", DANGER),
        ("Rasti 2", "A.health > B.health", "B shkatërrohet, A humb 1", SUCCESS),
        ("Rasti 3", "A.health < B.health", "A shkatërrohet, B humb 1", ACCENT),
    ]
    for i, (title, cond, result, col) in enumerate(rows):
        x = Inches(0.55) + i * Inches(4.2)
        add_rect(s, x, Inches(1.9), Inches(3.95), Inches(4.4), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        add_bar(s, x, Inches(1.9), Inches(3.95), Inches(0.12), col)
        textbox(s, x + Inches(0.3), Inches(2.25), Inches(3.4), Inches(0.5), title, size=16, bold=True, color=col)
        textbox(s, x + Inches(0.3), Inches(3.05), Inches(3.4), Inches(1.1), cond, size=18, bold=True, color=WHITE, font="Consolas")
        textbox(s, x + Inches(0.3), Inches(4.4), Inches(3.4), Inches(1.3), result, size=18, color=MUTED)
    footer(s, n, total)

    # 6 Algorithm steps
    s = new()
    section_header(s, "Algoritmi", "Shtatë hapat e zgjidhjes")
    steps = [
        ("1", "Ndërto objektet", "Ruaj originalIndex"),
        ("2", "Rendit sipas pozicionit", "Nga e majta në të djathtë"),
        ("3", "Përshko vijën", "Robot pas roboti"),
        ("4", "R → push në stek", "Nuk goditet nga pas"),
        ("5", "L → përplase me majën", "Krahaso shëndetet"),
        ("6", "Nëse L fiton, vazhdo", "Zinxhir përplasjesh"),
        ("7", "Mblidh mbijetuesit", "Rendit sipas indeksit"),
    ]
    for i, (num, title, desc) in enumerate(steps):
        y = Inches(1.75) + i * Inches(0.72)
        add_rect(s, Inches(0.55), y, Inches(12.2), Inches(0.64), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        add_rect(s, Inches(0.7), y + Inches(0.1), Inches(0.44), Inches(0.44), ACCENT)
        textbox(s, Inches(0.7), y + Inches(0.14), Inches(0.44), Inches(0.4), num, size=16, bold=True, color=DARK, align=PP_ALIGN.CENTER)
        textbox(s, Inches(1.4), y + Inches(0.12), Inches(5.5), Inches(0.42), title, size=18, bold=True, color=WHITE)
        textbox(s, Inches(7.2), y + Inches(0.12), Inches(5.2), Inches(0.42), desc, size=16, color=MUTED)
    footer(s, n, total)

    # 7 Stack
    s = new()
    section_header(s, "2.4  Steku", "Pse LIFO është struktura e duhur")
    card(s, Inches(0.55), Inches(1.8), Inches(6.0), Inches(4.7), "Intuita",
         ["Robotët procesohen nga e majta në të djathtë.",
          "Çdo R është një përplasje e paverifikuar.",
          "Një L godet detyrimisht R-në MË TË AFËRT majtas.",
          "Ai është pikërisht elementi i fundit i futur.",
          "Kjo është semantika LIFO: Last In, First Out.",
          "FIFO do të nxirte robotin më të largët — gabim."])
    card(s, Inches(6.8), Inches(1.8), Inches(5.95), Inches(4.7), "Operacionet",
         ["push  —  O(1)  fut në majë",
          "pop   —  O(1)  hiq nga maja",
          "peek  —  O(1)  lexo majën",
          "Çdo robot futet max 1 herë",
          "Çdo robot nxirret max 1 herë",
          "Prandaj faza e përplasjeve është O(n)"],
         accent=ACCENT2)
    footer(s, n, total)

    # 8 Complexity
    s = new()
    section_header(s, "4.5  Analiza", "Kompleksiteti  ·  O(n log n) kohë, O(n) hapësirë")
    rows = [
        ("Ndërtimi", "O(n)", "Një kalim mbi hyrjet"),
        ("Renditja", "O(n log n)", "Dominon totalin"),
        ("Përplasjet", "O(n)", "Amortizim: push/pop ≤ n"),
        ("Rindërtimi", "O(n log n)", "Renditje sipas indeksit"),
        ("Totali", "O(n log n)", "Renditja është kufiri"),
    ]
    add_rect(s, Inches(0.55), Inches(1.75), Inches(12.2), Inches(0.55), RAISED)
    for i, h in enumerate(["Faza", "Kompleksiteti", "Arsyetimi"]):
        textbox(s, Inches(0.75) + i * Inches(4.0), Inches(1.82), Inches(3.8), Inches(0.4),
                h, size=14, bold=True, color=ACCENT)
    for i, (a, b, c) in enumerate(rows):
        y = Inches(2.4) + i * Inches(0.78)
        fill = SURFACE if i % 2 == 0 else RAISED
        add_rect(s, Inches(0.55), y, Inches(12.2), Inches(0.7), fill, RGBColor(0x24, 0x30, 0x4A))
        col = WARNING if a == "Totali" else WHITE
        textbox(s, Inches(0.75), y + Inches(0.15), Inches(3.8), Inches(0.42), a, size=16, bold=True, color=col)
        textbox(s, Inches(4.75), y + Inches(0.15), Inches(3.8), Inches(0.42), b, size=16, bold=True, color=ACCENT, font="Consolas")
        textbox(s, Inches(8.75), y + Inches(0.15), Inches(3.8), Inches(0.42), c, size=15, color=MUTED)
    footer(s, n, total)

    # 9 Amortization
    s = new()
    section_header(s, "Arsyetimi amortizues", "Pse while nuk është O(n²)")
    bullets(s, Inches(0.55), Inches(1.8), Inches(12.2), Inches(4.8), [
        "Në pamje të parë: for + while  →  O(n²).",
        "Por çdo iteracion i while përfundon me pop OSE me vdekjen e robotit aktual.",
        "Çdo robot futet në stek maksimalisht një herë.",
        "Çdo robot nxirret nga steku maksimalisht një herë.",
        "Numri total i iteracioneve  ≤  n + n  =  2n  =  O(n).",
        "Prandaj faza e përplasjeve është lineare e amortizuar.",
        "Kompleksiteti total mbetet O(n log n) sepse dominon renditja.",
    ], size=18)
    footer(s, n, total)

    # 10 Architecture principle
    s = new()
    section_header(s, "Arkitektura", "Parimi themelor")
    add_rect(s, Inches(0.55), Inches(1.9), Inches(12.2), Inches(1.5), SURFACE, ACCENT)
    textbox(s, Inches(0.9), Inches(2.2), Inches(11.5), Inches(1.0),
            "Algoritmi gjeneron gjendjet.\nReact vetëm i vizaton ato.",
            size=28, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    flow = [
        ("Hyrja", "pozicione,\nshëndete, drejtime"),
        ("Validimi", "6 rregulla,\nmesazhe të plota"),
        ("generate\nSimulationSteps", "fotografi\nimmutable"),
        ("stepIndex", "riprodhim,\npause, scrub"),
        ("UI", "vija, shpjegimi,\nrezultati"),
    ]
    for i, (t, d) in enumerate(flow):
        x = Inches(0.45) + i * Inches(2.55)
        add_rect(s, x, Inches(3.75), Inches(2.35), Inches(2.45), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        textbox(s, x + Inches(0.1), Inches(3.95), Inches(2.15), Inches(0.9), t, size=15, bold=True, color=ACCENT, align=PP_ALIGN.CENTER)
        textbox(s, x + Inches(0.1), Inches(4.9), Inches(2.15), Inches(1.0), d, size=13, color=MUTED, align=PP_ALIGN.CENTER)
    footer(s, n, total)

    # 11 Tech
    s = new()
    section_header(s, "3. Teknologjitë", "Steku teknik  ·  pa backend")
    techs = [
        ("React 18.3", "Ndërfaqja deklarative.\nPamja = f(stepIndex)."),
        ("Vite 5.4", "HMR i shpejtë.\nNode 18 compatible."),
        ("Vitest 2.1", "28 teste.\nRipërdor konfigurimin e Vite."),
        ("CSS me dorë", "Pa Tailwind/Bootstrap.\nVariabla CSS për temën."),
        ("JavaScript", "ES2022.\nModuli i algoritmit pa React."),
        ("Shfletuesi", "I gjithë procesimi lokal.\nDy varësi ekzekutimi."),
    ]
    for i, (t, d) in enumerate(techs):
        x = Inches(0.55) + (i % 3) * Inches(4.2)
        y = Inches(1.8) + (i // 3) * Inches(2.45)
        add_rect(s, x, y, Inches(3.95), Inches(2.25), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        textbox(s, x + Inches(0.25), y + Inches(0.3), Inches(3.45), Inches(0.5), t, size=18, bold=True, color=WHITE)
        textbox(s, x + Inches(0.25), y + Inches(0.95), Inches(3.45), Inches(1.0), d, size=14, color=MUTED)
    footer(s, n, total)

    # 12 Data model
    s = new()
    section_header(s, "Kodi 1", "Objekti i robotit")
    add_rect(s, Inches(0.55), Inches(1.75), Inches(7.3), Inches(5.0), SURFACE, RGBColor(0x24, 0x30, 0x4A))
    code = (
        "{\n"
        "  id: 0,             // identifikues unik\n"
        "  originalIndex: 0,  // për rezultatin në rendin e hyrjes\n"
        "  position: 5,       // pozicioni fillestar, NUK ndryshon\n"
        "  health: 10,        // shëndeti aktual\n"
        "  direction: 'R',    // 'L' ose 'R'\n"
        "  alive: true,       // a është ende në lojë\n"
        "  renderPosition: 5  // ku vizatohet (për animimin)\n"
        "}"
    )
    textbox(s, Inches(0.85), Inches(2.0), Inches(6.8), Inches(4.5), code, size=16, color=TEXT, font="Consolas")
    card(s, Inches(8.1), Inches(1.75), Inches(4.65), Inches(5.0), "Dy fusha kyçe",
         ["originalIndex — dalja në rendin e hyrjes, jo të vijës.",
          "renderPosition — ndahet nga position.",
          "Animimi lëviz vetëm renderPosition.",
          "position mbetet konstant (etiketa start N)."],
         accent=ACCENT2)
    footer(s, n, total)

    # 13 Collision code
    s = new()
    section_header(s, "Kodi 3", "Zemra e algoritmit")
    add_rect(s, Inches(0.55), Inches(1.7), Inches(12.2), Inches(5.15), SURFACE, RGBColor(0x24, 0x30, 0x4A))
    code = (
        "if (current.direction === 'R') { stack.push(current); continue; }\n"
        "\n"
        "while (stack.length > 0 && current.alive) {\n"
        "  const top = stack[stack.length - 1];\n"
        "  if (top.health === current.health) {        // rasti 1\n"
        "    top.alive = current.alive = false; stack.pop();\n"
        "  } else if (top.health > current.health) {   // rasti 2\n"
        "    top.health -= 1; current.alive = false;   // maja MBETET në stek\n"
        "  } else {                                    // rasti 3\n"
        "    current.health -= 1; top.alive = false; stack.pop();\n"
        "  }\n"
        "}"
    )
    textbox(s, Inches(0.85), Inches(1.95), Inches(11.7), Inches(4.7), code, size=16, color=TEXT, font="Consolas")
    footer(s, n, total)

    # 14 Simulation steps
    s = new()
    section_header(s, "Tabela 2", "Dhjetë llojet e hapave të simulimit")
    types = [
        ("initialize", "Ndërtimi nga hyrja"),
        ("sort", "Renditja sipas pozicionit"),
        ("process", "Fillimi i një roboti"),
        ("push", "Futja në stek"),
        ("approach", "Afrimi drejt takimit"),
        ("collision", "Krahasimi i shëndeteve"),
        ("robotDestroyed", "Shkatërrimi"),
        ("healthReduced", "Fituesi humb 1"),
        ("survivor", "Mbledhja e mbijetuesve"),
        ("complete", "Rezultati përfundimtar"),
    ]
    for i, (t, d) in enumerate(types):
        x = Inches(0.5) + (i % 5) * Inches(2.52)
        y = Inches(1.85) + (i // 5) * Inches(2.4)
        add_rect(s, x, y, Inches(2.38), Inches(2.2), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        textbox(s, x + Inches(0.12), y + Inches(0.35), Inches(2.14), Inches(0.7), t, size=13, bold=True, color=ACCENT, font="Consolas", align=PP_ALIGN.CENTER)
        textbox(s, x + Inches(0.12), y + Inches(1.15), Inches(2.14), Inches(0.7), d, size=13, color=MUTED, align=PP_ALIGN.CENTER)
    footer(s, n, total)

    # 15 Animation
    s = new()
    section_header(s, "4.3.3", "Animimi pa shpikur fizikë")
    bullets(s, Inches(0.55), Inches(1.75), Inches(7.3), Inches(4.8), [
        "Algoritmi është logjik, jo kohor — nuk simulon korniza fizike.",
        "position mbetet konstant; ndryshon vetëm renderPosition.",
        "Pika e takimit = mesi, sepse shpejtësitë janë të barabarta.",
        "Korniza approach: 78% e rrugës drejt mesit.",
        "Korniza collision: të dy në midpoint.",
        "Fituesi e ruan koordinatën e re — lëvizja nuk kthehet prapa.",
        "Në zinxhir, L-ja shihet duke ecur majtas pas çdo fitoreje.",
    ], size=16)
    card(s, Inches(8.1), Inches(1.75), Inches(4.65), Inches(4.9), "APPROACH_RATIO = 0.78",
         ["Mjaft afër që të lexohet si lëvizje.",
          "Mjaft larg që kartat të mos mbivendosen para 💥.",
          "Çdo kornizë është fotografi reale e algoritmit.",
          "Testi i përputhshmërisë e garanton këtë."],
         accent=WARNING)
    footer(s, n, total)

    # 16 UI
    s = new()
    section_header(s, "4.4  Ndërfaqja", "Çfarë sheh përdoruesi")
    ui = [
        ("Input", "Tri fusha, validim, 3 shembuj"),
        ("Simulation", "Vija, robotët, përplasja"),
        ("Controls", "Run, Pause, Step, Reset, shpejtësia"),
        ("Current Step", "Shpjegim i gjeneruar nga gjendja"),
        ("Output", "Rezultati, statistikat, rendi origjinal"),
        ("How it works", "Dialog me 5 diagrame"),
    ]
    for i, (t, d) in enumerate(ui):
        x = Inches(0.55) + (i % 3) * Inches(4.2)
        y = Inches(1.8) + (i // 3) * Inches(2.45)
        add_rect(s, x, y, Inches(3.95), Inches(2.25), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        textbox(s, x + Inches(0.28), y + Inches(0.45), Inches(3.4), Inches(0.55), t, size=20, bold=True, color=WHITE)
        textbox(s, x + Inches(0.28), y + Inches(1.15), Inches(3.4), Inches(0.7), d, size=15, color=MUTED)
    footer(s, n, total)

    # 17 Visual states
    s = new()
    section_header(s, "Kodimi vizual", "Shtatë gjendjet e robotit")
    states = [
        ("Djathtas →", "Kufi i kaltër", ACCENT),
        ("Majtas ←", "Kufi portokalli", RGBColor(0xFB, 0x92, 0x3C)),
        ("Aktual", "Unazë theksuese", ACCENT2),
        ("Në stek", "Sfond vjollcë", ACCENT2),
        ("Përplasje", "Dridhje + 💥", WARNING),
        ("Mbijetues", "Kufi i gjelbër", SUCCESS),
        ("I shkatërruar", "I ndërprerë, 💀", DANGER),
    ]
    for i, (t, d, c) in enumerate(states):
        y = Inches(1.7) + i * Inches(0.7)
        add_rect(s, Inches(0.55), y, Inches(12.2), Inches(0.62), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        add_bar(s, Inches(0.55), y, Inches(0.16), Inches(0.62), c)
        textbox(s, Inches(1.0), y + Inches(0.12), Inches(5), Inches(0.4), t, size=18, bold=True, color=WHITE)
        textbox(s, Inches(6.5), y + Inches(0.12), Inches(5.8), Inches(0.4), d, size=16, color=MUTED)
    footer(s, n, total)

    # 18 Tests table
    s = new()
    section_header(s, "Tabela 5", "Testet e algoritmit  ·  23 + 5 = 28")
    cases = [
        ("Të gjithë djathtas", "RRRRR", "[2,17,9,15,10]"),
        ("Të gjithë majtas", "LLLL", "[4,3,2,1]"),
        ("LeetCode shembulli 2", "RLRL", "[14]"),
        ("Dy përplasje", "RLRL", "[4,3]"),
        ("Një robot", "L", "[3]"),
        ("Fiton R", "RL", "[4]"),
        ("Fiton L", "RL", "[4]"),
        ("Shëndet i barabartë", "RL", "[]"),
        ("Të gjithë shkatërrohen", "RLRL", "[]"),
        ("Zinxhir 3 përplasjesh", "RRRL", "[7]"),
        ("Renditje arbitrare", "LRLR", "[8]"),
    ]
    add_rect(s, Inches(0.55), Inches(1.7), Inches(12.2), Inches(0.42), RAISED)
    for i, h in enumerate(["Rasti", "Drejtimet", "Rezultati"]):
        textbox(s, Inches(0.7) + i * Inches(4.0), Inches(1.75), Inches(3.8), Inches(0.32),
                h, size=12, bold=True, color=ACCENT)
    for i, (a, b, c) in enumerate(cases):
        y = Inches(2.16) + i * Inches(0.42)
        if i % 2 == 0:
            add_rect(s, Inches(0.55), y, Inches(12.2), Inches(0.42), SURFACE)
        textbox(s, Inches(0.7), y + Inches(0.04), Inches(3.8), Inches(0.34), a, size=13, color=WHITE)
        textbox(s, Inches(4.7), y + Inches(0.04), Inches(3.8), Inches(0.34), b, size=13, color=MUTED, font="Consolas")
        textbox(s, Inches(8.7), y + Inches(0.04), Inches(3.8), Inches(0.34), c, size=13, color=SUCCESS, font="Consolas")
    footer(s, n, total)

    # 19 Walkthrough
    s = new()
    section_header(s, "Tabela 6", "Gjurmimi: [3,5,2,6] / [10,10,15,12] / RLRL  →  [14]")
    bullets(s, Inches(0.55), Inches(1.7), Inches(12.2), Inches(5.1), [
        "Renditja sipas pozicionit:  #3(2) → #1(3) → #2(5) → #4(6).",
        "Hapat 3–6: #3 dhe #1 lëvizin djathtas, futen në stek.  Steku = [#3, #1].",
        "Hapat 7–10: #2 lëviz majtas, përplaset me #1.  Shëndet 10 = 10.  Të dy zhduken.",
        "Hapat 11–15: #4 lëviz majtas, përplaset me #3.  15 > 12.  #4 vdes, #3 mbetet me 14.",
        "Hapat 16–17: një mbijetues, roboti #3.  Rezultati [14] sipas indeksit origjinal.",
        "17 hapa gjithsej.  Përputhet me përgjigjen zyrtare të LeetCode.",
    ], size=17)
    footer(s, n, total)

    # 20 Consistency
    s = new()
    section_header(s, "Garancia", "Testi i përputhshmërisë")
    add_rect(s, Inches(0.55), Inches(1.9), Inches(12.2), Inches(2.2), SURFACE, ACCENT)
    textbox(s, Inches(0.9), Inches(2.25), Inches(11.5), Inches(1.5),
            "Për çdo rast testimi:\ncomplete.result  ==  robotCollisions(...)",
            size=26, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    bullets(s, Inches(0.7), Inches(4.4), Inches(12), Inches(2.4), [
        "Nëse vizualizimi do të ishte i rremë, ky test do të dështonte.",
        "28/28 teste kalojnë.  Asnjë gabim në konsolën e shfletuesit.",
        "Fotografitë janë kopje të reja — scrub-i para/prapa nuk e prish gjendjen.",
    ], size=17)
    footer(s, n, total)

    # 21 Metrics
    s = new()
    section_header(s, "Tabela 7", "Metrikat e ndërtimit")
    metrics = [
        ("175 kB", "JavaScript\n(55 kB gzip)"),
        ("26 kB", "CSS\n(5.4 kB gzip)"),
        ("54", "Module"),
        ("2.5 s", "Ndërtimi"),
        ("2", "Varësi runtime"),
        ("28", "Teste"),
    ]
    for i, (v, l) in enumerate(metrics):
        x = Inches(0.55) + (i % 3) * Inches(4.2)
        y = Inches(1.85) + (i // 3) * Inches(2.4)
        add_rect(s, x, y, Inches(3.95), Inches(2.2), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        textbox(s, x + Inches(0.2), y + Inches(0.4), Inches(3.55), Inches(0.7), v, size=32, bold=True, color=ACCENT, align=PP_ALIGN.CENTER)
        textbox(s, x + Inches(0.2), y + Inches(1.2), Inches(3.55), Inches(0.7), l, size=14, color=MUTED, align=PP_ALIGN.CENTER)
    footer(s, n, total)

    # 22 Results / objectives
    s = new()
    section_header(s, "5.7", "Objektivat  ·  të tetë të arritura")
    objs = [
        ("O1", "Implementim i saktë", "23 teste algoritmi"),
        ("O2", "Ndarje algoritëm / UI", "Moduli nuk importon React"),
        ("O3", "Hapat nga algoritmi", "Testi i përputhshmërisë"),
        ("O4", "Kontrolle riprodhimi", "Run, pause, step, scrub"),
        ("O5", "Validim i hyrjeve", "6 rregulla, të gjitha gabimet"),
        ("O6", "Rastet kufitare", "Të 11 rastet e tabelës 5"),
        ("O7", "Dizajn responsiv", "1440 px dhe 390 px"),
        ("O8", "Teste automatike", "28/28 kalojnë"),
    ]
    for i, (o, t, d) in enumerate(objs):
        x = Inches(0.5) + (i % 4) * Inches(3.18)
        y = Inches(1.8) + (i // 4) * Inches(2.45)
        add_rect(s, x, y, Inches(3.02), Inches(2.25), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        textbox(s, x + Inches(0.18), y + Inches(0.22), Inches(2.66), Inches(0.35), o, size=13, bold=True, color=SUCCESS)
        textbox(s, x + Inches(0.18), y + Inches(0.6), Inches(2.66), Inches(0.7), t, size=16, bold=True, color=WHITE)
        textbox(s, x + Inches(0.18), y + Inches(1.4), Inches(2.66), Inches(0.55), d, size=13, color=MUTED)
    footer(s, n, total)

    # 23 Conclusions
    s = new()
    section_header(s, "6. Përfundimet", "Çfarë u arrit")
    bullets(s, Inches(0.55), Inches(1.75), Inches(12.2), Inches(5.1), [
        "Vegël ueb që e mëson algoritmin përmes gjendjes së tij reale, jo përmes një animacioni të rremë.",
        "Ndarja position / renderPosition mundëson lëvizje të besueshme pa shpikur fizikë.",
        "Testi complete.result == robotCollisions(...) e kthen parimin arkitekturor në garanci.",
        "Algoritmi u testua i plotë para se të shkruhej qoftë edhe një komponent React.",
        "Kompleksiteti O(n log n) / O(n) u argumentua me amortizim, jo vetëm u citua.",
        "28 teste, ndërfaqe responsive, pa backend, dy varësi ekzekutimi.",
    ], size=17)
    footer(s, n, total)

    # 24 Future work
    s = new()
    section_header(s, "Punë e ardhshme", "Ku mund të shkojë vegla")
    future = [
        ("Familja e stekut", "Daily Temperatures, Next Greater Element, Largest Rectangle in Histogram — e njëjta arkitekturë hapash."),
        ("Krahasimi", "Forcë brutale O(n²) krah stekut, me numërues operacionesh."),
        ("Kuiz", "Përdoruesi parashikon rezultatin e përplasjes para se të zbulohet."),
        ("Ndarja", "Lidhje URL me parametrat e simulimit.  Përkthimi i ndërfaqes në shqip."),
    ]
    for i, (t, d) in enumerate(future):
        y = Inches(1.8) + i * Inches(1.2)
        add_rect(s, Inches(0.55), y, Inches(12.2), Inches(1.08), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        add_bar(s, Inches(0.55), y, Inches(0.12), Inches(1.08), ACCENT2)
        textbox(s, Inches(0.95), y + Inches(0.12), Inches(11.4), Inches(0.35), t, size=16, bold=True, color=ACCENT)
        textbox(s, Inches(0.95), y + Inches(0.5), Inches(11.4), Inches(0.45), d, size=15, color=MUTED)
    footer(s, n, total)

    # 25 Demo prompt
    s = new()
    section_header(s, "Demonstrim", "Çfarë të tregohet live")
    demo = [
        ("1", "Shembulli 2", "RLRL  →  [14]  ·  17 hapa, dy përplasje"),
        ("2", "Shëndet i barabartë", "Të dy zhduken, output []"),
        ("3", "Zinxhiri", "RRRL  ·  një L shkatërron tre R, shëndeti 10→7"),
        ("4", "Validimi", "Pozicione të përsëritura, shëndet 0, drejtim X"),
        ("5", "How it works", "Dialogu me diagrame, pa kod të ngurtësuar"),
    ]
    for i, (num, t, d) in enumerate(demo):
        y = Inches(1.7) + i * Inches(0.95)
        add_rect(s, Inches(0.55), y, Inches(12.2), Inches(0.85), SURFACE, RGBColor(0x24, 0x30, 0x4A))
        add_rect(s, Inches(0.75), y + Inches(0.18), Inches(0.5), Inches(0.5), ACCENT)
        textbox(s, Inches(0.75), y + Inches(0.22), Inches(0.5), Inches(0.42), num, size=16, bold=True, color=DARK, align=PP_ALIGN.CENTER)
        textbox(s, Inches(1.5), y + Inches(0.12), Inches(4.5), Inches(0.6), t, size=18, bold=True, color=WHITE)
        textbox(s, Inches(6.2), y + Inches(0.18), Inches(6.2), Inches(0.55), d, size=15, color=MUTED)
    footer(s, n, total)

    # 26 Close
    s = new()
    add_bar(s, 0, 0, W, Inches(0.12), ACCENT)
    add_bar(s, 0, Inches(7.38), W, Inches(0.12), ACCENT2)
    textbox(s, Inches(0.7), Inches(2.0), Inches(12), Inches(0.5),
            "Faleminderit", size=40, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    textbox(s, Inches(1.5), Inches(2.8), Inches(10.3), Inches(1.0),
            "Pyetje?", size=24, color=ACCENT, align=PP_ALIGN.CENTER)
    textbox(s, Inches(1.5), Inches(4.1), Inches(10.3), Inches(1.2),
            "Gentiana Mejzini\nRobot Collisions  ·  Sort + Stack  ·  O(n log n)",
            size=16, color=MUTED, align=PP_ALIGN.CENTER)

    prs.save(OUT)
    print(f"Wrote {OUT} ({OUT.stat().st_size} bytes), {n} slides")


if __name__ == "__main__":
    build()
