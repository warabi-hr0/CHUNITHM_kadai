$ErrorActionPreference = "Continue"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$SongsJsonPath = Join-Path $Root "songs.json"
$ThumbDir = Join-Path $Root "sambnail"
$WikiBase = "https://wikiwiki.jp/chunithmwiki/"

if (!(Test-Path $ThumbDir)) {
    New-Item -ItemType Directory -Path $ThumbDir | Out-Null
}

Write-Host "songs.json を読み込み中..." -ForegroundColor Cyan

$songsJson = Get-Content $SongsJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
$success = 0
$failed = 0

foreach ($song in $songsJson.songs) {
    $title = $song.scoreTitle
    $pageTitle = $song.wikiPageTitle
    if ([string]::IsNullOrWhiteSpace($pageTitle)) {
        $pageTitle = $title
    }

    $encodedTitle = [System.Uri]::EscapeDataString($pageTitle)
    $pageUrl = $WikiBase + $encodedTitle
    $outPath = Join-Path $ThumbDir ($song.id + ".webp")

    Write-Host ""
    Write-Host "取得中: $title" -ForegroundColor Yellow
    Write-Host $pageUrl

    try {
        $response = Invoke-WebRequest -Uri $pageUrl -UseBasicParsing -Headers @{
            "User-Agent" = "Mozilla/5.0"
        }

        $html = $response.Content

        $matches = [regex]::Matches($html, 'https://cdn\.wikiwiki\.jp/[^"'']+?\.(webp|png|jpg|jpeg)(\?[^"'']*)?')

        $imageUrl = $null

        foreach ($m in $matches) {
            $candidate = $m.Value -replace '&amp;', '&'

            if (
                $candidate -notmatch 'Header' -and
                $candidate -notmatch 'VERSEHeader' -and
                $candidate -notmatch 'logo' -and
                $candidate -notmatch 'favicon'
            ) {
                $imageUrl = $candidate
                break
            }
        }

        if ([string]::IsNullOrWhiteSpace($imageUrl)) {
            Write-Host "× 画像URLを見つけられませんでした" -ForegroundColor Red
            $failed++
            continue
        }

        Invoke-WebRequest -Uri $imageUrl -OutFile $outPath -UseBasicParsing -Headers @{
            "User-Agent" = "Mozilla/5.0"
        }

        Write-Host "○ 保存完了: sambnail/$($song.id).webp" -ForegroundColor Green
        $success++
    }
    catch {
        Write-Host "× エラー: $($_.Exception.Message)" -ForegroundColor Red
        $failed++
    }

    Start-Sleep -Milliseconds 500
}

Write-Host ""
Write-Host "完了: 成功 $success 件 / 失敗 $failed 件" -ForegroundColor Cyan
Write-Host "何かキーを押すと閉じます..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
