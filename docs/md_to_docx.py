"""Convert the thesis Markdown into a formatted Word document."""

from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.shared import Cm, Inches, Pt, RGBColor


SRC = Path(__file__).with_name("Punim_Diplome_Gentiana_Mejzini.md")
DST = Path(__file__).with_name("Punim_Diplome_Gentiana_Mejzini.docx")

HEADING_MAP = {
    1: "Heading 1",
    2: "Heading 2",
    3: "Heading 3",
    4: "Heading 4",
    5: "Heading 5",
}


def set_run_font(run, name="Times New Roman", size=12, bold=None, italic=None, color=None):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    if color is not None:
        run.font.color.rgb = color


def set_paragraph_format(paragraph, *, align=None, space_after=6, space_before=0, first_line=None, line=1.5):
    fmt = paragraph.paragraph_format
    fmt.space_after = Pt(space_after)
    fmt.space_before = Pt(space_before)
    fmt.line_spacing = line
    if align is not None:
        paragraph.alignment = align
    if first_line is not None:
        fmt.first_line_indent = Cm(first_line)


def add_page_break(document):
    paragraph = document.add_paragraph()
    run = paragraph.add_run()
    br = OxmlElement("w:br")
    br.set(qn("w:type"), "page")
    run._element.append(br)


def shade_cell(cell, hex_color):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), hex_color)
    shd.set(qn("w:val"), "clear")
    tcPr.append(shd)


def set_cell_border(cell):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = OxmlElement("w:tcBorders")
    for edge in ("top", "left", "bottom", "right"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "4")
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), "1F2937")
        tcBorders.append(el)
    tcPr.append(tcBorders)


INLINE_RE = re.compile(
    r"(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|_\[.*?\]_|\[[^\]]+\])"
)


def add_inline(paragraph, text, *, size=12, code=False):
    if not text:
        return
    parts = INLINE_RE.split(text)
    for part in parts:
        if not part:
            continue
        if part.startswith("**") and part.endswith("**") and len(part) >= 4:
            run = paragraph.add_run(part[2:-2])
            set_run_font(run, size=size, bold=True)
        elif part.startswith("`") and part.endswith("`") and len(part) >= 2:
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, name="Consolas", size=max(10, size - 1))
            run.font.color.rgb = RGBColor(0x1D, 0x4E, 0x89)
        elif part.startswith("[") and "](" in part and part.endswith(")"):
            label = part[1 : part.index("]")]
            run = paragraph.add_run(label)
            set_run_font(run, size=size, color=RGBColor(0x1D, 0x4E, 0x89))
            run.underline = True
        elif part.startswith("_[") and part.endswith("]_"):
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, size=size, italic=True, color=RGBColor(0x66, 0x66, 0x66))
        elif re.fullmatch(r"\[\d+\]", part) or re.fullmatch(r"\[Në linjë\]", part):
            run = paragraph.add_run(part)
            set_run_font(run, size=size)
        else:
            run = paragraph.add_run(part)
            if code:
                set_run_font(run, name="Consolas", size=max(10, size - 1))
            else:
                set_run_font(run, size=size)


def add_heading(document, text, level):
    paragraph = document.add_heading(level=min(level, 3))
    paragraph.clear()
    run = paragraph.add_run(text)
    sizes = {1: 16, 2: 14, 3: 13}
    set_run_font(run, size=sizes.get(level, 12), bold=True, color=RGBColor(0x11, 0x18, 0x27))
    set_paragraph_format(paragraph, space_before=14 if level == 1 else 10, space_after=8, line=1.15)
    if level == 1:
        paragraph.paragraph_format.page_break_before = False
    return paragraph


def add_normal(document, text, *, first_line=0.75, align=WD_ALIGN_PARAGRAPH.JUSTIFY):
    paragraph = document.add_paragraph()
    set_paragraph_format(paragraph, align=align, first_line=first_line, space_after=8)
    add_inline(paragraph, text)
    return paragraph


def add_list_item(document, text, ordered=False, number=1):
    paragraph = document.add_paragraph()
    set_paragraph_format(paragraph, first_line=0, space_after=4, line=1.3)
    prefix = f"{number}. " if ordered else "• "
    run = paragraph.add_run(prefix)
    set_run_font(run, bold=True)
    add_inline(paragraph, text)
    return paragraph


def add_code_block(document, lines, language=""):
    table = document.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = table.cell(0, 0)
    shade_cell(cell, "F3F4F6")
    set_cell_border(cell)
    cell.text = ""
    paragraph = cell.paragraphs[0]
    set_paragraph_format(paragraph, first_line=0, space_after=0, space_before=0, line=1.15)
    run = paragraph.add_run("\n".join(lines))
    set_run_font(run, name="Consolas", size=9, color=RGBColor(0x11, 0x18, 0x27))
    spacer = document.add_paragraph()
    set_paragraph_format(spacer, space_after=8, space_before=2, line=1.0)
    return table


def add_caption(document, text):
    paragraph = document.add_paragraph()
    set_paragraph_format(paragraph, align=WD_ALIGN_PARAGRAPH.CENTER, first_line=0, space_after=12, space_before=4, line=1.15)
    run = paragraph.add_run(text)
    set_run_font(run, size=11, italic=True, bold=True)
    return paragraph


def add_placeholder(document, text):
    paragraph = document.add_paragraph()
    set_paragraph_format(paragraph, align=WD_ALIGN_PARAGRAPH.CENTER, first_line=0, space_after=10, space_before=4, line=1.15)
    run = paragraph.add_run(text)
    set_run_font(run, size=10, italic=True, color=RGBColor(0x6B, 0x72, 0x80))
    return paragraph


def is_table_separator(line):
    return bool(re.match(r"^\|?\s*:?-{3,}", line.strip()))


def parse_table_row(line):
    cells = [c.strip() for c in line.strip().strip("|").split("|")]
    return cells


def add_table(document, rows):
    if not rows:
        return
    cols = max(len(r) for r in rows)
    table = document.add_table(rows=len(rows), cols=cols)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate(rows):
        for j in range(cols):
            cell = table.cell(i, j)
            cell.text = ""
            paragraph = cell.paragraphs[0]
            set_paragraph_format(paragraph, first_line=0, space_after=2, space_before=2, line=1.15)
            value = row[j] if j < len(row) else ""
            if i == 0:
                shade_cell(cell, "1F2937")
                run = paragraph.add_run(re.sub(r"\*\*(.*?)\*\*", r"\1", value))
                set_run_font(run, size=10, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))
            else:
                if i % 2 == 0:
                    shade_cell(cell, "F9FAFB")
                add_inline(paragraph, value, size=10)
    spacer = document.add_paragraph()
    set_paragraph_format(spacer, space_after=8, space_before=2, line=1.0)


def configure_styles(document):
    section = document.sections[0]
    section.top_margin = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin = Cm(2.5)
    section.right_margin = Cm(2.5)
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)

    normal = document.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(12)
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")

    footer = section.footer
    footer.is_linked_to_previous = False
    paragraph = footer.paragraphs[0]
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run()
    fldChar1 = OxmlElement("w:fldChar")
    fldChar1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fldChar2 = OxmlElement("w:fldChar")
    fldChar2.set(qn("w:fldCharType"), "end")
    run._element.append(fldChar1)
    run._element.append(instr)
    run._element.append(fldChar2)
    set_run_font(run, size=10)


def convert():
    lines = SRC.read_text(encoding="utf-8").splitlines()
    document = Document()
    configure_styles(document)

    i = 0
    in_code = False
    code_lines = []
    code_lang = ""
    ordered_index = 0
    title_done = False

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if stripped.startswith("```"):
            if not in_code:
                in_code = True
                code_lang = stripped[3:].strip()
                code_lines = []
            else:
                in_code = False
                if code_lang == "mermaid":
                    add_placeholder(document, "[Diagram mermaid — vendoset si figurë në versionin përfundimtar]")
                else:
                    add_code_block(document, code_lines, code_lang)
                code_lines = []
            i += 1
            continue

        if in_code:
            code_lines.append(line)
            i += 1
            continue

        if stripped == '<div style="page-break-after: always;"></div>':
            add_page_break(document)
            i += 1
            continue

        if stripped in ("&nbsp;",):
            document.add_paragraph()
            i += 1
            continue

        if not stripped:
            ordered_index = 0
            i += 1
            continue

        heading = re.match(r"^(#{1,6})\s+(.*)$", stripped)
        if heading:
            level = len(heading.group(1))
            text = heading.group(2).strip()
            if level == 5 and text.upper() == "PUNIM DIPLOME":
                p = document.add_paragraph()
                set_paragraph_format(p, align=WD_ALIGN_PARAGRAPH.CENTER, first_line=0, space_after=6)
                run = p.add_run(text)
                set_run_font(run, size=14, bold=True)
            elif level == 1 and text.startswith("Tema:"):
                p = document.add_paragraph()
                set_paragraph_format(p, align=WD_ALIGN_PARAGRAPH.CENTER, first_line=0, space_before=18, space_after=18, line=1.3)
                run = p.add_run(text)
                set_run_font(run, size=16, bold=True)
                title_done = True
            else:
                add_heading(document, text, level)
            i += 1
            continue

        if stripped.startswith("|") and i + 1 < len(lines) and is_table_separator(lines[i + 1].strip()):
            rows = [parse_table_row(stripped)]
            i += 2
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(parse_table_row(lines[i].strip()))
                i += 1
            add_table(document, rows)
            continue

        if stripped.startswith("**Figura ") or stripped.startswith("**Tabela ") or stripped.startswith("**Kodi "):
            add_caption(document, stripped.replace("**", ""))
            i += 1
            continue

        if stripped.startswith("_[Vend për"):
            add_placeholder(document, stripped[1:-1] if stripped.endswith("_") else stripped)
            i += 1
            continue

        numbered = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if numbered:
            ordered_index = int(numbered.group(1))
            add_list_item(document, numbered.group(2), ordered=True, number=ordered_index)
            i += 1
            continue

        if stripped.startswith("- "):
            add_list_item(document, stripped[2:])
            i += 1
            continue

        # Cover-page centered short lines
        if stripped in (
            "Niveli i studimeve: Bachelor",
            "Mentor-i/ja:",
            "Kandidat-i/ja:",
            "Gentiana Mejzini",
            "Prishtinë, Shtator 2026",
        ) or stripped.startswith("____"):
            p = document.add_paragraph()
            align = WD_ALIGN_PARAGRAPH.CENTER
            set_paragraph_format(p, align=align, first_line=0, space_after=4)
            run = p.add_run(stripped)
            set_run_font(run, size=12, bold=stripped.startswith("Gentiana") or stripped.startswith("Prishtinë"))
            i += 1
            continue

        # Default body paragraph
        first = 0.75 if not stripped.startswith("**Fjalë") and not stripped.startswith("**Keywords") else 0
        add_normal(document, stripped, first_line=first)
        i += 1

    document.save(DST)
    print(f"Wrote {DST} ({DST.stat().st_size} bytes)")


if __name__ == "__main__":
    convert()
