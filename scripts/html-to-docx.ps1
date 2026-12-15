# Converts the generated HTML into a real .docx using Word automation.
# Word maps the h1..h5 tags onto native Heading styles, which lets us replace
# the hand written contents table with a live table-of-contents field.

param(
  [Parameter(Mandatory = $true)][string]$HtmlPath,
  [Parameter(Mandatory = $true)][string]$DocxPath
)

$ErrorActionPreference = 'Stop'

$html = (Resolve-Path $HtmlPath).Path
$docx = [System.IO.Path]::GetFullPath($DocxPath)

if (Test-Path $docx) { Remove-Item $docx -Force }

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0

try {
  $doc = $word.Documents.Open($html, $false, $false)

  # --- Replace the manual contents table with a real TOC field ---------------
  $tocInserted = $false
  foreach ($para in $doc.Paragraphs) {
    $text = $para.Range.Text.Trim()
    if ($text -like 'Përmbajtja*') {
      # The hand written table sits immediately after this heading.
      if ($doc.Tables.Count -gt 0) {
        foreach ($table in $doc.Tables) {
          if ($table.Range.Start -gt $para.Range.End) {
            $tocRange = $table.Range
            $table.Delete()
            $doc.TablesOfContents.Add($tocRange, $true, 1, 3, $true, [System.Reflection.Missing]::Value, $true, $true) | Out-Null
            $tocInserted = $true
            break
          }
        }
      }
      break
    }
  }
  Write-Output "TOC field inserted: $tocInserted"

  # --- Page numbers in the footer -------------------------------------------
  foreach ($section in $doc.Sections) {
    $footer = $section.Footers.Item(1)   # wdHeaderFooterPrimary
    $footer.Range.Text = ''
    $footer.Range.Fields.Add($footer.Range, -1, 'PAGE', $true) | Out-Null
    $footer.Range.ParagraphFormat.Alignment = 1   # centered
  }

  # --- Keep code blocks readable --------------------------------------------
  # Word imports <pre> as the HTML Preformatted style; widen it slightly.
  try {
    $preStyle = $doc.Styles.Item('HTML Preformatted')
    $preStyle.Font.Name = 'Consolas'
    $preStyle.Font.Size = 9.5
  } catch {
    Write-Output "HTML Preformatted style not present, skipped."
  }

  $doc.TablesOfContents | ForEach-Object { $_.Update() | Out-Null }
  $doc.Repaginate()

  # wdFormatDocumentDefault = 16 -> .docx
  $doc.SaveAs([ref]$docx, [ref]16)

  Write-Output "Pages: $($doc.ComputeStatistics(2))"
  Write-Output "Words: $($doc.ComputeStatistics(0))"
  Write-Output "Tables: $($doc.Tables.Count)"

  $doc.Close($false)
}
finally {
  $word.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}

Write-Output "DOCX written: $docx"
