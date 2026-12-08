# Оптимизация изображений в public/screens.
#
# Запуск:  powershell -ExecutionPolicy Bypass -File scripts/optimize-images.ps1
#
# Зачем: скриншоты с сайта заказчика весят по 300–500 КБ при ширине 1900 px.
# Для веба это избыточно: на странице они показываются максимум в 620 px.
# Скрипт приводит всё к ширине 1280 px и пересохраняет в JPEG качества 82 —
# суммарный вес падает примерно втрое, а на экране разницы не видно.
#
# Скрипт идемпотентный: уже маленькие файлы пропускает.
# Требует только .NET (System.Drawing), который есть в Windows по умолчанию.

param(
    [int]$MaxWidth = 1280,
    [int]$Quality = 82
)

Add-Type -AssemblyName System.Drawing

$screensDir = Join-Path $PSScriptRoot '..\public\screens' | Resolve-Path -ErrorAction SilentlyContinue
if (-not $screensDir) {
    Write-Host "Папка public/screens не найдена. Сначала выполните: node scripts/fetch-assets.mjs"
    exit 1
}

# Кодек JPEG для управления качеством сжатия.
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq 'image/jpeg' }

$encoderParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encoderParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
    [System.Drawing.Imaging.Encoder]::Quality, [long]$Quality)

$before = 0
$after = 0
$processed = 0

Get-ChildItem $screensDir -File | Where-Object { $_.Extension -match '^\.(jpg|jpeg|png)$' } | ForEach-Object {
    $file = $_
    $before += $file.Length

    try {
        $source = [System.Drawing.Image]::FromFile($file.FullName)
    } catch {
        Write-Host ("  ! {0}: не удалось открыть" -f $file.Name)
        $after += $file.Length
        return
    }

    # Уже компактный файл трогать не нужно.
    if ($source.Width -le $MaxWidth -and $file.Length -lt 120KB) {
        Write-Host ("  · {0}: уже оптимизирован ({1}x{2}, {3:N0} КБ)" -f $file.Name, $source.Width, $source.Height, ($file.Length / 1KB))
        $after += $file.Length
        $source.Dispose()
        return
    }

    $scale = [Math]::Min(1.0, $MaxWidth / $source.Width)
    $newWidth = [int][Math]::Round($source.Width * $scale)
    $newHeight = [int][Math]::Round($source.Height * $scale)

    $bitmap = New-Object System.Drawing.Bitmap($newWidth, $newHeight)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.DrawImage($source, 0, 0, $newWidth, $newHeight)
    $graphics.Dispose()
    $source.Dispose()

    # Всегда сохраняем в JPEG: скриншоты интерфейса от этого только выигрывают в весе.
    $target = [System.IO.Path]::ChangeExtension($file.FullName, '.jpg')
    if ($target -ne $file.FullName -and (Test-Path $target)) {
        Remove-Item $target -Force
    }
    $bitmap.Save($target, $jpegCodec, $encoderParams)
    $bitmap.Dispose()

    # Если исходник был PNG и имя изменилось — убираем оригинал.
    if ($target -ne $file.FullName) {
        Remove-Item $file.FullName -Force
    }

    $newSize = (Get-Item $target).Length
    $after += $newSize
    $processed++
    Write-Host ("  ✓ {0} → {1}x{2}, {3:N0} КБ → {4:N0} КБ" -f $file.Name, $newWidth, $newHeight, ($file.Length / 1KB), ($newSize / 1KB))
}

Write-Host ''
Write-Host ("Обработано файлов: {0}" -f $processed)
Write-Host ("Было:  {0:N0} КБ" -f ($before / 1KB))
Write-Host ("Стало: {0:N0} КБ" -f ($after / 1KB))
if ($before -gt 0) {
    Write-Host ("Экономия: {0:N0}%" -f (100 - ($after / $before * 100)))
}
