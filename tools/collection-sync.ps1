# Collection module (loans + entry history) -> apps\collection\patches.json ('function render() {' patch)
# Run after editing tools\collection-loans.js or tools\collection-history.js, then build-app.ps1.
$root = Split-Path -Parent $PSScriptRoot
$p = Join-Path $root 'apps\collection\patches.json'
$utf = New-Object Text.UTF8Encoding $false
$a = [IO.File]::ReadAllText((Join-Path $root 'tools\collection-loans.js'), [Text.Encoding]::UTF8)
$b = [IO.File]::ReadAllText((Join-Path $root 'tools\collection-history.js'), [Text.Encoding]::UTF8)
$code = (($a.TrimEnd() + "`n" + $b.TrimEnd() + "`nfunction render() {") -replace "`r`n", "`n")
$json = ConvertTo-Json -InputObject $code
$t = [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8)
$rx = New-Object Text.RegularExpressions.Regex '("find":\s*"function render\(\) \{",\s*"replace":\s*)"(?:[^"\\]|\\.)*"'
if ($rx.Matches($t).Count -ne 1) { throw 'render patch not found exactly once' }
$t = $rx.Replace($t, [Text.RegularExpressions.MatchEvaluator] { param($m) $m.Groups[1].Value + $json }, 1)
$null = $t | ConvertFrom-Json
[IO.File]::WriteAllText($p, $t, $utf)
"synced: $($code.Length) chars"
