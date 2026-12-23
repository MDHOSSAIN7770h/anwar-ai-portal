param(
    [string]$BaseDir = $PSScriptRoot
)

$DataDir = Join-Path $BaseDir "data"
$DbFile = Join-Path $DataDir "database.json"
$KnowledgeFile = Join-Path $DataDir "knowledge_cache.json"
$IndexFile = Join-Path $BaseDir "index.html"
$PortFile = Join-Path $DataDir "active_port.txt"
$DocMobileUrl = "https://docs.google.com/document/d/1qyy9kzXapsypAjUpXzkA6nQ3ItUX40P60c9Y5hBB2Ts/mobilebasic"
$DocEditUrl = "https://docs.google.com/document/d/1qyy9kzXapsypAjUpXzkA6nQ3ItUX40P60c9Y5hBB2Ts/edit?tab=t.0"

if (-not (Test-Path $DataDir)) {
    New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
}
if (-not (Test-Path $DbFile)) {
    '{"students":[{"id":"STU-1001","name":"Demo Student","email":"student@massbd.com","mobile":"01700000001","pin":"123456","course":"AI Automation Mastery (90 Days)","fee":12500,"paid":12500,"remuneration":"Active (Eligible)","ebook":"Unlocked","approved":true,"approvalStatus":"Approved","date":"2026-11-30"}],"payments":[],"materials":[],"videoLectures":[],"customFaqs":[],"reminders":[],"aiMemory":{},"notice":"ALL TRAINEES WILL GET MONTHLY REMUNARATION DURING TRAINING PERIOD AND AI EBOOK FREE FOR ALL *** CONDITIONS FULL PAYMENT TO BE MADE DURING ADMISSION ***"}' | Set-Content -Path $DbFile -Encoding UTF8
}

function Get-FileTimeMs([string]$p) {
    if (Test-Path $p) {
        return [int64](([datetimeoffset](Get-Item $p).LastWriteTimeUtc).ToUnixTimeMilliseconds())
    }
    return 0
}

function Scan-KnowledgeCache([bool]$Force = $false) {
    $today = (Get-Date).ToString("yyyy-MM-dd")
    $existing = $null
    if (Test-Path $KnowledgeFile) {
        try { $existing = Get-Content $KnowledgeFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch {}
    }
    if (-not $Force -and $null -ne $existing -and $existing.lastScannedDate -eq $today -and $existing.chunks.Count -gt 0) {
        return ($existing | ConvertTo-Json -Depth 8)
    }

    $chunks = @()
    if ($null -ne $existing -and $null -ne $existing.chunks) { $chunks = @($existing.chunks) }
    $status = "offline_cached"
    $scannedDate = if ($null -ne $existing) { $existing.lastScannedDate } else { "" }
    $lineCount = if ($null -ne $existing) { [int]$existing.lineCount } else { 0 }

    try {
        $resp = Invoke-WebRequest -Uri $DocMobileUrl -TimeoutSec 15 -UseBasicParsing
        $mb = $resp.Content
        $pos = $mb.IndexOf('class="doc-content"')
        $body = if ($pos -ge 0) { $mb.Substring($pos) } else { $mb }
        $body = [regex]::Replace($body, '<style[^>]*>.*?</style>', '', 'Singleline,IgnoreCase')
        $body = [regex]::Replace($body, '<script[^>]*>.*?</script>', '', 'Singleline,IgnoreCase')
        $body = [regex]::Replace($body, '^[^>]*>', '')
        $plain = [System.Net.WebUtility]::HtmlDecode([regex]::Replace($body, '<[^>]+>', "`n"))
        $lines = @($plain -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" })
        if ($lines.Count -gt 0) {
            $newChunks = New-Object System.Collections.ArrayList
            $grp = New-Object System.Collections.ArrayList
            foreach ($ln in $lines) {
                [void]$grp.Add($ln)
                $len = ($grp -join " ").Length
                if ($grp.Count -ge 4 -or $len -ge 260) {
                    $titleStr = if ($grp[0].Length -gt 100) { $grp[0].Substring(0, 100) } else { $grp[0] }
                    [void]$newChunks.Add(@{ title = $titleStr; text = ($grp -join " — "); source = "Google Doc (AI Book)" })
                    $grp.Clear()
                }
            }
            if ($grp.Count -gt 0) {
                $titleStr = if ($grp[0].Length -gt 100) { $grp[0].Substring(0, 100) } else { $grp[0] }
                [void]$newChunks.Add(@{ title = $titleStr; text = ($grp -join " — "); source = "Google Doc (AI Book)" })
            }
            $chunks = @($newChunks)
            $lineCount = $lines.Count
            $scannedDate = $today
            $status = "synced_online"
        }
    } catch {}

    $obj = @{
        docUrl = $DocEditUrl
        lastScannedDate = $scannedDate
        lastScannedIso = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
        status = $status
        docTitle = "AI BOOK FOR PROFESSIONALS: BANKER"
        lineCount = $lineCount
        chunkCount = $chunks.Count
        chunks = $chunks
    }
    $jsonOut = $obj | ConvertTo-Json -Depth 8
    [System.IO.File]::WriteAllText($KnowledgeFile, $jsonOut, [System.Text.Encoding]::UTF8)
    return $jsonOut
}

# Initial daily scan on server start
try { Scan-KnowledgeCache $false | Out-Null } catch {}

$ports = @(8080, 8081, 8888, 9090)
$listener = $null
$chosenPort = $null
$lanMode = $false

foreach ($p in $ports) {
    $l = New-Object System.Net.HttpListener
    $l.Prefixes.Add("http://*:$p/")
    try {
        $l.Start()
        $listener = $l
        $chosenPort = $p
        $lanMode = $true
        break
    } catch {
        $l2 = New-Object System.Net.HttpListener
        $l2.Prefixes.Add("http://localhost:$p/")
        try {
            $l2.Start()
            $listener = $l2
            $chosenPort = $p
            $lanMode = $false
            break
        } catch {
            continue
        }
    }
}

if ($null -eq $listener) {
    Write-Host "ERROR: Could not start server on ports 8080, 8081, 8888, or 9090." -ForegroundColor Red
    exit 1
}

[System.IO.File]::WriteAllText($PortFile, "$chosenPort")

$ips = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {
    $_.IPAddress -notlike "127.*" -and
    $_.IPAddress -notlike "169.254.*" -and
    $_.IPAddress -notlike "192.168.56.*" -and
    $_.IPAddress -notmatch "^172\.(1[6-9]|2[0-9]|3[0-1])\."
} | Select-Object -ExpandProperty IPAddress)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  ANWAR AI PORTAL - POWERSHELL PORTABLE SERVER" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ("  Storage File : " + $DbFile) -ForegroundColor Gray
Write-Host ("  PC URL       : http://localhost:" + $chosenPort + "/") -ForegroundColor Green
if ($lanMode) {
    foreach ($ip in $ips) {
        Write-Host ("  Mobile/Tab   : http://" + $ip + ":" + $chosenPort + "/") -ForegroundColor Yellow
    }
}
Write-Host "==========================================================" -ForegroundColor Cyan

$mime = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".mjs"  = "application/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".webmanifest" = "application/manifest+json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".woff2"= "font/woff2"
    ".ttf"  = "font/ttf"
    ".pdf"  = "application/pdf"
}

while ($listener.IsListening) {
    try {
        $ctx = $listener.GetContext()
        $req = $ctx.Request
        $res = $ctx.Response
        $res.Headers.Add("Access-Control-Allow-Origin", "*")
        $res.Headers.Add("Service-Worker-Allowed", "/")
        $res.Headers.Add("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        $u = $req.Url.LocalPath

        if ($req.HttpMethod -eq "OPTIONS") {
            $res.StatusCode = 200
            $res.Close()
            continue
        }

        if ($req.HttpMethod -eq "POST" -and $u -eq "/save") {
            $sr = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
            $body = $sr.ReadToEnd()
            [System.IO.File]::WriteAllText($DbFile, $body, [System.Text.Encoding]::UTF8)
            $ver = Get-FileTimeMs $DbFile
            $buf = [System.Text.Encoding]::UTF8.GetBytes("{`"status`":`"saved`",`"dbVersion`":$ver}")
            $res.ContentType = "application/json; charset=utf-8"
            $res.OutputStream.Write($buf, 0, $buf.Length)
            $res.Close()
            continue
        }

        if ($u -eq "/get-data") {
            $txt = [System.IO.File]::ReadAllText($DbFile, [System.Text.Encoding]::UTF8)
            try {
                $obj = $txt | ConvertFrom-Json
                $obj | Add-Member -NotePropertyName "_dbVersion" -NotePropertyValue (Get-FileTimeMs $DbFile) -Force
                $obj | Add-Member -NotePropertyName "_htmlVersion" -NotePropertyValue (Get-FileTimeMs $IndexFile) -Force
                $txt = $obj | ConvertTo-Json -Depth 10
            } catch {}
            $buf = [System.Text.Encoding]::UTF8.GetBytes($txt)
            $res.ContentType = "application/json; charset=utf-8"
            $res.OutputStream.Write($buf, 0, $buf.Length)
            $res.Close()
            continue
        }

        if ($u -eq "/get-knowledge") {
            $ktxt = Scan-KnowledgeCache $false
            $buf = [System.Text.Encoding]::UTF8.GetBytes($ktxt)
            $res.ContentType = "application/json; charset=utf-8"
            $res.OutputStream.Write($buf, 0, $buf.Length)
            $res.Close()
            continue
        }

        if ($u -eq "/scan-knowledge") {
            $isForce = $req.Url.Query -match "force=1"
            $ktxt = Scan-KnowledgeCache $isForce
            $buf = [System.Text.Encoding]::UTF8.GetBytes($ktxt)
            $res.ContentType = "application/json; charset=utf-8"
            $res.OutputStream.Write($buf, 0, $buf.Length)
            $res.Close()
            continue
        }

        if ($u -eq "/server-info") {
            $mobList = @()
            if ($lanMode) {
                $mobList = @($ips | ForEach-Object { "http://$_`:$chosenPort/" })
            }
            $obj = @{
                status = "online"
                mode = "powershell-server"
                port = $chosenPort
                htmlVersion = (Get-FileTimeMs $IndexFile)
                dbVersion = (Get-FileTimeMs $DbFile)
                localUrl = "http://localhost:$chosenPort/"
                mobileUrls = $mobList
            } | ConvertTo-Json
            $buf = [System.Text.Encoding]::UTF8.GetBytes($obj)
            $res.ContentType = "application/json; charset=utf-8"
            $res.OutputStream.Write($buf, 0, $buf.Length)
            $res.Close()
            continue
        }

        if ($u -eq "/") { $u = "/index.html" }
        $rel = $u.TrimStart("/").Replace("/", "\")
        $fp = Join-Path $BaseDir $rel
        if ([System.IO.File]::Exists($fp)) {
            $ext = [System.IO.Path]::GetExtension($fp).ToLower()
            if ($mime.ContainsKey($ext)) { $res.ContentType = $mime[$ext] }
            $bytes = [System.IO.File]::ReadAllBytes($fp)
            $res.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $res.StatusCode = 404
        }
        $res.Close()
    } catch { }
}
