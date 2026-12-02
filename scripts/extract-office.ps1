Add-Type -AssemblyName System.IO.Compression.FileSystem

$srcRoot = "c:\Users\User\Documents\подготовка к экзаменам\материалы"
$outRoot = "c:\Users\User\Documents\подготовка к экзаменам\extracted"

function Extract-Pptx($filePath) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($filePath)
  try {
    $slides = $zip.Entries | Where-Object { $_.FullName -match '^ppt/slides/slide(\d+)\.xml$' } |
      Sort-Object { [int]([regex]::Match($_.FullName, 'slide(\d+)\.xml$').Groups[1].Value) }
    $sb = New-Object System.Text.StringBuilder
    foreach ($s in $slides) {
      $num = [regex]::Match($s.FullName, 'slide(\d+)\.xml$').Groups[1].Value
      $sr = New-Object System.IO.StreamReader($s.Open(), [System.Text.Encoding]::UTF8)
      $xmlText = $sr.ReadToEnd()
      $sr.Close()
      [xml]$xml = $xmlText
      $ns = New-Object System.Xml.XmlNamespaceManager($xml.NameTable)
      $ns.AddNamespace("a", "http://schemas.openxmlformats.org/drawingml/2006/main")
      $paras = $xml.SelectNodes("//a:p", $ns)
      $lines = @()
      foreach ($p in $paras) {
        $texts = $p.SelectNodes(".//a:t", $ns) | ForEach-Object { $_.InnerText }
        $line = ($texts -join "").Trim()
        if ($line) { $lines += $line }
      }
      if ($lines.Count -gt 0) {
        [void]$sb.AppendLine("## Slide $num")
        foreach ($l in $lines) { [void]$sb.AppendLine($l) }
        [void]$sb.AppendLine("")
      }
    }
    return $sb.ToString()
  } finally {
    $zip.Dispose()
  }
}

function Extract-Docx($filePath) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($filePath)
  try {
    $entry = $zip.Entries | Where-Object { $_.FullName -eq 'word/document.xml' } | Select-Object -First 1
    if (-not $entry) { return "" }
    $sr = New-Object System.IO.StreamReader($entry.Open(), [System.Text.Encoding]::UTF8)
    $xmlText = $sr.ReadToEnd()
    $sr.Close()
    [xml]$xml = $xmlText
    $ns = New-Object System.Xml.XmlNamespaceManager($xml.NameTable)
    $ns.AddNamespace("w", "http://schemas.openxmlformats.org/wordprocessingml/2006/main")
    $paras = $xml.SelectNodes("//w:p", $ns)
    $sb = New-Object System.Text.StringBuilder
    foreach ($p in $paras) {
      $texts = $p.SelectNodes(".//w:t", $ns) | ForEach-Object { $_.InnerText }
      $line = ($texts -join "").Trim()
      if ($line) { [void]$sb.AppendLine($line) }
    }
    return $sb.ToString()
  } finally {
    $zip.Dispose()
  }
}

function Extract-Xlsx($filePath) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($filePath)
  try {
    $sharedStrings = @()
    $ssEntry = $zip.Entries | Where-Object { $_.FullName -eq 'xl/sharedStrings.xml' } | Select-Object -First 1
    if ($ssEntry) {
      $sr = New-Object System.IO.StreamReader($ssEntry.Open(), [System.Text.Encoding]::UTF8)
      [xml]$ssXml = $sr.ReadToEnd()
      $sr.Close()
      $ns = New-Object System.Xml.XmlNamespaceManager($ssXml.NameTable)
      $ns.AddNamespace("x", "http://schemas.openxmlformats.org/spreadsheetml/2006/main")
      foreach ($si in $ssXml.SelectNodes("//x:si", $ns)) {
        $t = ($si.SelectNodes(".//x:t", $ns) | ForEach-Object { $_.InnerText }) -join ""
        $sharedStrings += $t
      }
    }
    $sheets = $zip.Entries | Where-Object { $_.FullName -match '^xl/worksheets/sheet(\d+)\.xml$' } |
      Sort-Object { [int]([regex]::Match($_.FullName, 'sheet(\d+)\.xml$').Groups[1].Value) }
    $sb = New-Object System.Text.StringBuilder
    foreach ($sh in $sheets) {
      [void]$sb.AppendLine("## $($sh.Name)")
      $sr = New-Object System.IO.StreamReader($sh.Open(), [System.Text.Encoding]::UTF8)
      [xml]$shXml = $sr.ReadToEnd()
      $sr.Close()
      $ns = New-Object System.Xml.XmlNamespaceManager($shXml.NameTable)
      $ns.AddNamespace("x", "http://schemas.openxmlformats.org/spreadsheetml/2006/main")
      foreach ($row in $shXml.SelectNodes("//x:row", $ns)) {
        $cells = @()
        foreach ($c in $row.SelectNodes("./x:c", $ns)) {
          $type = $c.GetAttribute("t")
          $vNode = $c.SelectSingleNode("./x:v", $ns)
          if ($vNode) {
            if ($type -eq "s") {
              $idx = [int]$vNode.InnerText
              if ($idx -ge 0 -and $idx -lt $sharedStrings.Count) { $cells += $sharedStrings[$idx] }
            } else {
              $cells += $vNode.InnerText
            }
          }
        }
        $rowLine = ($cells | Where-Object { $_ -ne "" }) -join " | "
        if ($rowLine) { [void]$sb.AppendLine($rowLine) }
      }
      [void]$sb.AppendLine("")
    }
    return $sb.ToString()
  } finally {
    $zip.Dispose()
  }
}

$stats = @{ extracted = 0; skipped = 0; errors = 0 }
foreach ($subj in @("private-law", "accounting", "economics")) {
  $subjSrc = Join-Path $srcRoot $subj
  $subjOut = Join-Path $outRoot $subj
  New-Item -ItemType Directory -Force -Path $subjOut | Out-Null

  $files = Get-ChildItem -Recurse -File -Path $subjSrc
  foreach ($f in $files) {
    $ext = $f.Extension.ToLower()
    $extTag = $ext.TrimStart('.')
    $outName = ($f.Directory.Name + "__" + [System.IO.Path]::GetFileNameWithoutExtension($f.Name) + "_" + $extTag + ".md")
    $outPath = Join-Path $subjOut $outName
    try {
      $text = $null
      if ($ext -eq ".pptx") { $text = Extract-Pptx $f.FullName }
      elseif ($ext -eq ".docx") { $text = Extract-Docx $f.FullName }
      elseif ($ext -eq ".xlsx") { $text = Extract-Xlsx $f.FullName }
      else { $stats.skipped++; continue }

      if ($text) {
        $header = "# Source: $($f.Directory.Name)/$($f.Name)`r`n`r`n"
        [System.IO.File]::WriteAllText($outPath, $header + $text, [System.Text.Encoding]::UTF8)
        $stats.extracted++
      }
    } catch {
      Write-Output "ERROR on $($f.Name): $($_.Exception.Message)"
      $stats.errors++
    }
  }
}

Write-Output "Extraction complete: extracted=$($stats.extracted), skipped(pdf/legacy/md)=$($stats.skipped), errors=$($stats.errors)"
foreach ($subj in @("private-law", "accounting", "economics")) {
  $cnt = (Get-ChildItem -File -Path (Join-Path $outRoot $subj) | Measure-Object).Count
  Write-Output "  extracted/$subj : $cnt markdown files"
}
