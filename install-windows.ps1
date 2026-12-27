$ErrorActionPreference = 'Stop'
$base = Join-Path $env:APPDATA 'Adobe\CEP'
$extensions = Join-Path $base 'extensions'
$target = Join-Path $extensions 'settle-classroom'
$pkg = Join-Path $PSScriptRoot 'Settle-Classroom.zxp'
$expected = 'bc06a1780083ce5b5aea29f6652fcc355b5c85d7c53b94b4b135cb26b5c7231c'
function Get-SettleBundleId([string]$folder) {
    try {
        $csxs = Join-Path $folder 'CSXS'
        $manifest = Join-Path $csxs 'manifest.xml'
        foreach ($path in @($folder, $csxs, $manifest)) {
            if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { return '' }
        }
        $doc = New-Object System.Xml.XmlDocument
        $doc.XmlResolver = $null
        $doc.Load($manifest)
        return $doc.DocumentElement.GetAttribute('ExtensionBundleId')
    } catch { return '' }
}
if ((Get-FileHash -LiteralPath $pkg -Algorithm SHA256).Hash -ne $expected) { throw 'Damaged package. Extract the full ZIP again.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[void][IO.Directory]::CreateDirectory($extensions)
$stage = Join-Path $base ('settle-install.' + [guid]::NewGuid())
[IO.Compression.ZipFile]::ExtractToDirectory($pkg,$stage)
if ((Get-SettleBundleId $stage) -cne 'com.critstudio.settle.classroom') { throw 'Invalid package.' }
$old = @(Get-ChildItem -LiteralPath $extensions -Directory -Force | Where-Object {
    (Get-SettleBundleId $_.FullName) -cin @('com.critstudio.settle','com.critstudio.settle.classroom')
})
if ((Test-Path -LiteralPath $target) -and (Get-SettleBundleId $target) -cne 'com.critstudio.settle.classroom') {
    throw 'Unrecognized destination. Existing extensions left untouched.'
}
$backup = Join-Path $base ('settle-backup.' + [guid]::NewGuid())
try {
    if ($old.Count) {
        [void][IO.Directory]::CreateDirectory($backup)
        foreach ($dir in $old) {
            [IO.Directory]::Move($dir.FullName, (Join-Path $backup $dir.Name))
        }
        Write-Host "Previous Settle panels removed from CEP and backed up at $backup"
    }
    [IO.Directory]::Move($stage, $target)
} catch {
    if (Test-Path -LiteralPath $backup) {
        foreach ($saved in Get-ChildItem -LiteralPath $backup -Directory -Force) {
            try { [IO.Directory]::Move($saved.FullName, (Join-Path $extensions $saved.Name)) }
            catch { Write-Warning "Restore manually from $($saved.FullName)" }
        }
    }
    throw
}
Write-Host 'Settle Classroom 0.6.0 installed. Restart After Effects and open Window > Extensions > Settle Classroom.'
