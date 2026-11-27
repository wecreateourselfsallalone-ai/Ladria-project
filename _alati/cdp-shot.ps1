param(
  [string]$Url,
  [string]$Out,                 # prefiks izlaznih PNG-ova
  [int]$Width = 1440,
  [int]$Height = 900,
  [switch]$Mobile,
  [string]$Scrolls = "0",       # npr. "0,600,1200" (px) ili "0,0.5vh"
  [int]$WaitLoad = 7,
  [double]$WaitScroll = 2.5,
  [string]$Eval = "",           # JS koji se izvrši prije snimanja (rezultat se ispiše kao EVAL:)
  [switch]$Reduced
)
$ErrorActionPreference = "Stop"
$port = Get-Random -Minimum 9300 -Maximum 9900
$prof = Join-Path $env:TEMP "cdp-prof-$port"
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$args = @("--headless=new", "--remote-debugging-port=$port", "--user-data-dir=$prof", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
  "--hide-scrollbars", "--window-size=$Width,$Height", "about:blank")
if ($Reduced) { $args += "--force-prefers-reduced-motion" }
$proc = Start-Process -FilePath $chrome -ArgumentList $args -PassThru

try {
  $ws = $null
  for ($i = 0; $i -lt 50; $i++) {
    try {
      $targets = Invoke-RestMethod "http://127.0.0.1:$port/json" -TimeoutSec 2
      $page = $targets | Where-Object { $_.type -eq "page" } | Select-Object -First 1
      if ($page) { $ws = $page.webSocketDebuggerUrl; break }
    } catch {}
    Start-Sleep -Milliseconds 200
  }
  if (-not $ws) { throw "Nema DevTools cilja" }

  $sock = New-Object System.Net.WebSockets.ClientWebSocket
  $sock.Options.KeepAliveInterval = [TimeSpan]::FromSeconds(30)
  $sock.ConnectAsync([Uri]$ws, [Threading.CancellationToken]::None).Wait()
  $script:id = 0
  $buf = New-Object byte[] 4194304

  function Receive() {
    $ms = New-Object System.IO.MemoryStream
    do {
      $seg = New-Object System.ArraySegment[byte] -ArgumentList (, $buf)
      $r = $sock.ReceiveAsync($seg, [Threading.CancellationToken]::None).Result
      $ms.Write($buf, 0, $r.Count)
    } while (-not $r.EndOfMessage)
    return [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
  }
  function Log($msg) {
    if ($msg.method -eq "Runtime.exceptionThrown") {
      $d = $msg.params.exceptionDetails
      Write-Output ("EXCEPTION: " + $d.text + " " + $d.exception.description)
    } elseif ($msg.method -eq "Runtime.consoleAPICalled" -and ($msg.params.type -in @("error", "warning", "log"))) {
      $txt = ($msg.params.args | ForEach-Object { if ($_.value) { $_.value } else { $_.description } }) -join " "
      Write-Output ("CONSOLE " + $msg.params.type + ": " + $txt)
    }
  }
  function Send($method, $params = @{}) {
    $script:id++
    $json = @{ id = $script:id; method = $method; params = $params } | ConvertTo-Json -Depth 10 -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($json)
    $seg = New-Object System.ArraySegment[byte] -ArgumentList (, $bytes)
    $sock.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None).Wait()
    while ($true) {
      $msg = Receive
      if ($msg.id -eq $script:id) { return $msg }
      Log $msg
    }
  }
  function Pump($seconds) {
    # Čekaj i usput ispisuj događaje iz konzole
    $sw = [Diagnostics.Stopwatch]::StartNew()
    while ($sw.Elapsed.TotalSeconds -lt $seconds) {
      Send "Runtime.evaluate" @{ expression = "1" } | Out-Null
      Start-Sleep -Milliseconds 250
    }
  }

  Send "Runtime.enable" | Out-Null
  Send "Page.enable" | Out-Null
  Send "Emulation.setDeviceMetricsOverride" @{ width = $Width; height = $Height; deviceScaleFactor = 1; mobile = [bool]$Mobile } | Out-Null
  if ($Mobile) { Send "Emulation.setTouchEmulationEnabled" @{ enabled = $true } | Out-Null }
  Send "Page.navigate" @{ url = $Url } | Out-Null
  Pump $WaitLoad
  if ($Eval) {
    $ev = Send "Runtime.evaluate" @{ expression = $Eval; awaitPromise = $true; returnByValue = $true }
    if ($null -ne $ev.result.result.value) { Write-Output ("EVAL: " + $ev.result.result.value) }
    if ($ev.result.exceptionDetails) { Write-Output ("EVAL ERROR: " + $ev.result.exceptionDetails.exception.description) }
    Pump 1.5
  }

  $n = 0
  foreach ($s in $Scrolls.Split(",")) {
    $s = $s.Trim()
    $expr = if ($s.EndsWith("vh")) { "window.scrollTo(0, innerHeight * " + $s.TrimEnd("vh") + ")" } else { "window.scrollTo(0, $s)" }
    Send "Runtime.evaluate" @{ expression = $expr } | Out-Null
    Pump $WaitScroll
    $shot = Send "Page.captureScreenshot" @{ format = "png" }
    $file = "$Out-$n.png"
    [IO.File]::WriteAllBytes($file, [Convert]::FromBase64String($shot.result.data))
    $info = Send "Runtime.evaluate" @{ expression = "Math.round(scrollY) + ' / ' + document.documentElement.scrollHeight"; returnByValue = $true }
    Write-Output ("SHOT $file scroll=" + $info.result.result.value)
    $n++
  }
} finally {
  try { $sock.Dispose() } catch {}
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  Get-Process chrome -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*$prof*" } | Stop-Process -Force -ErrorAction SilentlyContinue
}
